"""Tests de la reconstruction L1 (tools/op1l1.py).

Les fixtures sont synthétiques : un bloc BFLAG_CALLBACK de deux groupes de
24 octets et une référence en clair. Aucun firmware n'est nécessaire.
"""

from __future__ import annotations

import json
import struct
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import op1dis
import op1l1
from op1l1 import FLAG_CALLBACK

FLAG_FIRST = op1dis.FLAG_FIRST
FLAG_IGNORE = op1dis.FLAG_IGNORE
FLAG_FINAL = op1dis.FLAG_FINAL
from test_op1dis import adi_header, build_ldr

TARGET_BLOCK = (bytes.fromhex("aabbccddeeff0011") + b"TAIL-ONE-1234567"
                + bytes.fromhex("1122334455667788") + b"TAIL-TWO-7654321")
REFERENCE_BLOCK = (bytes.fromhex("0102030405060708") + b"TAIL-ONE-1234567"
                   + bytes.fromhex("090a0b0c0d0e0f10") + b"TAIL-DIFFERENT-X")


def write_ldr(path: Path, payload: bytes, flags: int) -> None:
    path.write_bytes(build_ldr([
        (FLAG_FIRST | FLAG_IGNORE, 0xFFA00000, b"", 0),
        (flags, 0xFFA00000, payload, 0),
        (FLAG_FINAL, 0xFFA00000, b"", 0),
    ]))


class ReconstructionTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.target = self.root / "cible.ldr"
        self.reference = self.root / "reference.ldr"
        write_ldr(self.target, TARGET_BLOCK, FLAG_CALLBACK)
        write_ldr(self.reference, REFERENCE_BLOCK, 0x0000)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_heads_are_taken_from_reference(self) -> None:
        data, report = op1l1.reconstruct(self.target, self.reference, strict=False)
        block, _ = op1l1.read_blocks(self.root / "cible.ldr")
        blocks = op1l1.read_blocks(self.target)[1]
        payload_offset = [b for b in blocks if b["payload_size"] == 48][0]["payload_offset"]
        rebuilt = data[payload_offset:payload_offset + 48]
        # Groupe 1 : queue identique -> tête reprise de la référence (confirmé).
        self.assertEqual(rebuilt[0:8], REFERENCE_BLOCK[0:8])
        self.assertEqual(rebuilt[8:24], TARGET_BLOCK[8:24])
        # Groupe 2 : queue différente -> tête inférée non confirmée.
        self.assertEqual(rebuilt[24:32], REFERENCE_BLOCK[24:32])
        self.assertEqual(rebuilt[32:48], TARGET_BLOCK[32:48])
        totals = report["totals"]
        self.assertEqual(totals["groups"], 2)
        self.assertEqual(totals["confirmed"], 1)
        self.assertEqual(totals["unconfirmed"], 1)
        self.assertEqual(totals["inferred_bytes"], 16)

    def test_strict_mode_zeroes_unconfirmed_heads(self) -> None:
        data, report = op1l1.reconstruct(self.target, self.reference, strict=True)
        blocks = op1l1.read_blocks(self.target)[1]
        payload_offset = [b for b in blocks if b["payload_size"] == 48][0]["payload_offset"]
        rebuilt = data[payload_offset:payload_offset + 48]
        self.assertEqual(rebuilt[0:8], REFERENCE_BLOCK[0:8])
        self.assertEqual(rebuilt[24:32], bytes(8))
        self.assertEqual(report["totals"]["unknown_bytes_strict"], 8)

    def test_output_stream_is_structurally_valid(self) -> None:
        data, _ = op1l1.reconstruct(self.target, self.reference, strict=False)
        out = self.root / "etude.ldr"
        out.write_bytes(data)
        report = op1l1.parse_ldr(data)
        self.assertTrue(report["valid"], report["errors"])
        # Le bloc n'est plus marqué chiffré : la copie d'étude est du code ordinaire.
        codes = [int(entry["block_code"], 16) for entry in report["blocks"]]
        self.assertFalse(any(code & FLAG_CALLBACK for code in codes))

    def test_command_line_writes_report(self) -> None:
        out = self.root / "etude.ldr"
        report_path = self.root / "provenance.json"
        code = op1l1.main(["reconstruct", str(self.target), "--reference",
                           str(self.reference), "-o", str(out), "--report", str(report_path)])
        self.assertEqual(code, 0)
        self.assertTrue(out.is_file())
        provenance = json.loads(report_path.read_text())
        self.assertEqual(provenance["geometry"]["group"], 24)
        self.assertEqual(provenance["geometry"]["encrypted_head"], 8)

    def test_missing_reference_block_raises(self) -> None:
        other = self.root / "autre.ldr"
        write_ldr(other, bytes(24), 0x0000)
        with self.assertRaises(SystemExit):
            op1l1.reconstruct(self.target, other, strict=False)


if __name__ == "__main__":
    unittest.main()
