from __future__ import annotations

import binascii
import io
import lzma
from pathlib import Path
import struct
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch
import subprocess
import json

sys.path.insert(0, str(Path(__file__).parent))
import op1lab


def diagnostic_ldr() -> bytes:
    def header(code: int, target: int, count: int, argument: int = 0) -> bytes:
        data = bytearray(struct.pack("<IIII", code, target, count, argument))
        checksum = 0
        for value in data:
            checksum ^= value
        data[2] ^= checksum
        return bytes(data)

    payload = b"\x00\x00"
    return (header(op1lab.SIGNATURE | op1lab.FLAG_FIRST, 0x1000, len(payload)) + payload
            + header(op1lab.SIGNATURE | op1lab.FLAG_FINAL, 0x1000, 0))


def synthetic_op1(files: dict[str, bytes]) -> bytes:
    stream = io.BytesIO()
    with tarfile.open(fileobj=stream, mode="w", format=tarfile.GNU_FORMAT) as bundle:
        for name, data in files.items():
            info = tarfile.TarInfo(name)
            info.size = len(data)
            bundle.addfile(info, io.BytesIO(data))
    payload = lzma.compress(stream.getvalue(), format=lzma.FORMAT_ALONE, filters=op1lab.LZMA_FILTERS)
    return struct.pack("<I", binascii.crc32(payload) & 0xFFFFFFFF) + payload


def wrap_tar(raw: bytes) -> bytes:
    payload = lzma.compress(raw, format=lzma.FORMAT_ALONE, filters=op1lab.LZMA_FILTERS)
    return struct.pack("<I", binascii.crc32(payload) & 0xFFFFFFFF) + payload


def tar_members(entries):
    stream = io.BytesIO()
    with tarfile.open(fileobj=stream, mode="w", format=tarfile.GNU_FORMAT) as bundle:
        for name, kind, data in entries:
            member = tarfile.TarInfo(name)
            if kind:
                member.type = kind
            if member.isfile():
                member.size = len(data)
                bundle.addfile(member, io.BytesIO(data))
            else:
                member.linkname = "payload"
                bundle.addfile(member)
    return stream.getvalue()


class Op1LabTests(unittest.TestCase):
    def test_parse_ldr(self) -> None:
        report = op1lab.parse_ldr(diagnostic_ldr())
        self.assertTrue(report["valid"])
        self.assertEqual(report["entry_point"], "0x00001000")
        self.assertEqual(len(report["blocks"]), 2)

    def test_large_inventory_summary_retains_identity(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            source = Path(temporary) / "many.op1"
            source.write_bytes(synthetic_op1({f"content/display/item-{i:04d}.svg": b"x" for i in range(2000)}))
            full = op1lab.inspect_path(source)
            compact = op1lab.inspect_path(source, summary=True)
            self.assertTrue(full["valid"])
            self.assertGreater(len(json.dumps(full, indent=2)), 200000)
            self.assertLess(len(json.dumps(compact)), 2000)
            self.assertNotIn("members", compact)
            for key in ("sha256", "size", "valid", "crc32_valid", "member_count"):
                self.assertEqual(full[key], compact[key])

    def test_rejects_bad_crc(self) -> None:
        raw = bytearray(synthetic_op1({"OP1_vdk.ldr": diagnostic_ldr()}))
        raw[-1] ^= 1
        self.assertFalse(op1lab.parse_op1(bytes(raw))["valid"])

    def test_safe_unpack_and_repack_round_trip(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            original = root / "test.op1"
            original.write_bytes(synthetic_op1({"boot/te-boot.ldr": diagnostic_ldr(), "version.txt": b"test\n"}))
            unpacked = root / "unpacked"
            result = op1lab.unpack_op1(original, unpacked)
            self.assertEqual(result["files"], 2)
            rebuilt = root / "rebuilt.op1"
            op1lab.repack_op1(unpacked, rebuilt)
            report = op1lab.parse_op1(rebuilt.read_bytes())
            self.assertTrue(report["valid"])
            second = root / "second"
            op1lab.unpack_op1(rebuilt, second)
            diff = op1lab.compare_paths(unpacked, second)
            self.assertEqual(diff["added"], [])
            self.assertEqual(diff["removed"], [])
            self.assertEqual(diff["changed"], [])

    def test_rejects_path_traversal(self) -> None:
        raw = synthetic_op1({"../escape": b"no"})
        report = op1lab.parse_op1(raw)
        self.assertFalse(report["valid"])
        self.assertTrue(any("dangereux" in error for error in report["errors"]))


    def test_bad_crc_is_rejected_before_decode(self):
        raw = bytearray(synthetic_op1({"a": b"x"}))
        raw[0] ^= 1
        with patch.object(op1lab, "_bounded_lzma", side_effect=AssertionError("decode called")):
            self.assertFalse(op1lab.parse_op1(raw)["valid"])

    def test_tar_all_members_even_when_listing_disabled(self):
        bad_entries = [
            [("a", None, b"1"), ("a", None, b"2")],
            [("A/a", None, b"1"), ("a/b", None, b"2")],
            [("a", None, b"1"), ("a/b", None, b"2")],
            [("a/b", None, b"1"), ("a", None, b"2")],
            [("é", None, b"1"), ("e\u0301", None, b"2")],
            [("a", None, b"1"), ("link", tarfile.SYMTYPE, b"")],
            [("hard", tarfile.LNKTYPE, b"")], [("fifo", tarfile.FIFOTYPE, b"")],
            [("C:/escape", None, b"1")], [("..\\escape", None, b"1")],
            [("a/./b", None, b"1")], [("a//b", None, b"1")],
            [("NUL.txt", None, b"1")], [("a.", None, b"1")],
            [(".op1lab-manifest.json", None, b"1")],
        ]
        for entries in bad_entries:
            with self.subTest(entries=entries):
                raw = wrap_tar(tar_members(entries))
                for listing in (True, False):
                    self.assertFalse(op1lab.parse_op1(raw, listing)["valid"])

    def test_lzma_limits_and_trailing(self):
        raw = synthetic_op1({"a": b"x"})
        for offset, fmt, value in ((1, "<I", op1lab.MAX_DICTIONARY_BYTES + 1),
                                   (5, "<Q", op1lab.MAX_ARCHIVE_BYTES + 1)):
            payload = bytearray(raw[4:])
            struct.pack_into(fmt, payload, offset, value)
            with patch.object(op1lab.lzma, "LZMADecompressor", side_effect=AssertionError("decode called")):
                self.assertFalse(op1lab.parse_op1(struct.pack("<I", binascii.crc32(payload) & 0xFFFFFFFF) + payload)["valid"])
        for bad in (raw[4:] + b"x", raw[4:-4]):
            self.assertFalse(op1lab.parse_op1(struct.pack("<I", binascii.crc32(bad) & 0xFFFFFFFF) + bad)["valid"])
        with patch.object(op1lab, "MAX_ARCHIVE_BYTES", 512):
            self.assertFalse(op1lab.parse_op1(raw)["valid"])
        with patch.object(op1lab, "MAX_CONTAINER_BYTES", 20):
            self.assertFalse(op1lab.parse_op1(raw)["valid"])

    def test_tar_termination_and_member_limits(self):
        archive = tar_members([("a", None, b"x")])
        for bad in (archive[:1024], archive[:-1], archive + b"x" * 512, archive[:1536] + b"x" * 512):
            self.assertFalse(op1lab.parse_op1(wrap_tar(bad))["valid"])
        with patch.object(op1lab, "MAX_TAR_MEMBERS", 1):
            self.assertFalse(op1lab.parse_op1(synthetic_op1({"a": b"1", "b": b"2"}))["valid"])

    def test_no_partial_output_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source, output = root / "bad.op1", root / "out"
            source.write_bytes(wrap_tar(tar_members([("a", None, b"1"), ("link", tarfile.SYMTYPE, b"")])))
            with self.assertRaises(ValueError):
                op1lab.unpack_op1(source, output)
            self.assertFalse(output.exists())
            source.write_bytes(synthetic_op1({"a": b"data", "b": b"data2"}))
            with patch.object(op1lab.shutil, "copyfileobj", side_effect=OSError("test failure")):
                with self.assertRaises(OSError):
                    op1lab.unpack_op1(source, output)
            self.assertFalse(output.exists())
            self.assertFalse(list(root.glob(".op1lab-stage-*")))
            output.mkdir()
            (output / "sentinel").write_bytes(b"keep")
            with self.assertRaises(FileExistsError):
                op1lab.unpack_op1(source, output)
            self.assertEqual((output / "sentinel").read_bytes(), b"keep")

    def test_cli_inspect_real_json_fixture(self):
        with tempfile.TemporaryDirectory() as temporary:
            source = Path(temporary) / "fixture.op1"
            source.write_bytes(synthetic_op1({"a": b"1", "dir/b": b"23"}))
            completed = subprocess.run([sys.executable, str(Path(op1lab.__file__)), "inspect", str(source)],
                                       capture_output=True, check=True, text=True)
            result = json.loads(completed.stdout)
            self.assertEqual(result["schema"], 1)
            self.assertTrue(result["valid"])
            self.assertEqual(result["member_count"], 2)
            self.assertEqual(result["sha256"], op1lab.sha256(source.read_bytes()))
            self.assertEqual([x["name"] for x in result["members"]], ["a", "dir/b"])


if __name__ == "__main__":
    unittest.main()
