"""Tests du laboratoire de désassemblage BF52x (tools/op1dis.py).

Les fixtures sont synthétiques : aucun firmware propriétaire n'est nécessaire.
Les tests qui exigent un vrai décodeur Blackfin sont ignorés si
`bfin-elf-objdump` (ou `BFIN_OBJDUMP`) est absent, comme le reste du dépôt le
fait pour les outils optionnels.
"""

from __future__ import annotations

import json
import os
import shutil
import struct
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import op1dis


def adi_header(flags: int, address: int, count: int, argument: int = 0) -> bytes:
    """En-tête ADI BF52x : signature 0xAD, checksum XOR, drapeaux, cible, taille."""
    code = 0xAD00_0000 | (flags & 0xFFFF)
    header = bytearray(struct.pack("<IIII", code, address, count, argument))
    header[2] = 0
    checksum = 0
    for byte in header:
        checksum ^= byte
    header[2] = checksum
    return bytes(header)


def build_ldr(blocks: list[tuple[int, int, bytes, int]]) -> bytes:
    """Construit un flux LDR : (drapeaux, adresse, charge utile, argument)."""
    parts: list[bytes] = []
    for flags, address, payload, argument in blocks:
        parts.append(adi_header(flags, address, len(payload) if not flags & (op1dis.FLAG_FILL | op1dis.FLAG_FINAL) else len(payload), argument))
        parts.append(payload)
    return b"".join(parts)


def find_objdump() -> str | None:
    for candidate in (os.environ.get("BFIN_OBJDUMP", ""), "bfin-elf-objdump",
                      str(Path.home() / "op1-build/toolchain-stage/toolchain/bin/bfin-elf-objdump")):
        if candidate and (shutil.which(candidate) or Path(candidate).is_file()):
            return candidate
    return None


# Petit programme réel BF52x : LINK 0 ; R0 = 0x1234 ; [P0] = R0 ; RTS
# (encodages relevés dans le vrai firmware : LINK = 00 E8, RTS = 10 00)
CODE_A = bytes.fromhex("00e80000") + bytes.fromhex("00e13412") + bytes.fromhex("0091") + bytes.fromhex("1000")
# Second programme, atteint par son prologue : LINK 0 ; R0 = 1 ; RTS
CODE_B = bytes.fromhex("00e80000") + bytes.fromhex("0860") + bytes.fromhex("1000")


def synthetic_ldr() -> bytes:
    code = CODE_A + CODE_B
    filler = bytes(64)
    return build_ldr([
        (op1dis.FLAG_FIRST | op1dis.FLAG_IGNORE, 0xFFA00000, b"", 0),
        (0x0000, 0xFFA00000, code, 0),
        (0x0000, 0xFF800000, filler, 0),
        (op1dis.FLAG_FINAL, 0xFFA00000, b"", 0),
    ])


class LdrParsingTest(unittest.TestCase):
    def test_blocks_and_regions(self) -> None:
        raw = synthetic_ldr()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "fixture.ldr"
            path.write_bytes(raw)
            image = op1dis.load_image(path)
        self.assertEqual(image.entry_point, 0xFFA00000)
        self.assertIn("l1_code", image.regions)
        region = image.regions["l1_code"]
        self.assertEqual(region.base, 0xFFA00000)
        self.assertEqual(len(region.data), len(CODE_A) + len(CODE_B))
        block = image.blocks[0]
        self.assertIn("FIRST", block.flags)
        self.assertIn("IGNORE", block.flags)
        self.assertFalse(block.is_encrypted)

    def test_callback_block_is_flagged(self) -> None:
        raw = build_ldr([
            (op1dis.FLAG_FIRST | op1dis.FLAG_IGNORE, 0xFFA00000, b"", 0),
            (op1dis.FLAG_CALLBACK, 0xFFA00000, bytes(24), 0),
            (op1dis.FLAG_FINAL, 0xFFA00000, b"", 0),
        ])
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "chiffre.ldr"
            path.write_bytes(raw)
            image = op1dis.load_image(path)
        self.assertTrue(image.blocks[1].is_encrypted)

    def test_rejects_broken_stream(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "cassee.ldr"
            path.write_bytes(b"\x00" * 64)
            with self.assertRaises(SystemExit):
                op1dis.load_image(path)


class RegionNameTest(unittest.TestCase):
    def test_named_regions(self) -> None:
        self.assertEqual(op1dis.region_name(0xFFA00000), "l1_code")
        self.assertEqual(op1dis.region_name(0xFF800000), "l1_data")
        self.assertEqual(op1dis.region_name(0x019126D8), "sdram")
        self.assertEqual(op1dis.region_name(0x02000000), "async2")
        self.assertTrue(op1dis.region_name(0x40000000).startswith("unmapped_"))


class PrologueScanTest(unittest.TestCase):
    def test_finds_link_prologues(self) -> None:
        raw = synthetic_ldr()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "fixture.ldr"
            path.write_bytes(raw)
            image = op1dis.load_image(path)
        prologues = op1dis.scan_link_prologues(image)
        self.assertIn(0xFFA00000, prologues)
        self.assertIn(0xFFA00000 + len(CODE_A), prologues)


@unittest.skipUnless(find_objdump(), "bfin-elf-objdump absent")
class DecoderTest(unittest.TestCase):
    def setUp(self) -> None:
        self.objdump = find_objdump()
        self.tmp = tempfile.TemporaryDirectory()
        self.path = Path(self.tmp.name) / "fixture.ldr"
        self.path.write_bytes(synthetic_ldr())
        self.image = op1dis.load_image(self.path)
        self.decoder = op1dis.Decoder(self.image, self.objdump)

    def tearDown(self) -> None:
        self.decoder.close()
        self.tmp.cleanup()

    def test_decodes_known_instructions(self) -> None:
        instructions = self.decoder.range(0xFFA00000, len(CODE_A))
        texts = [instruction.text.split(";")[0].strip() for instruction in instructions]
        self.assertTrue(any("LINK" in text for text in texts))
        self.assertTrue(any("RTS" in text for text in texts))
        self.assertFalse(any(instruction.is_illegal for instruction in instructions))

    def test_continuation_lines_are_merged(self) -> None:
        # `LINK 0` (4 o) puis `R0 = 0x1234` (4 o) : aucune instruction ne doit
        # avoir un texte vide (ligne de continuation mal interprétée).
        instructions = self.decoder.range(0xFFA00000, 8)
        self.assertTrue(all(instruction.text for instruction in instructions))
        for previous, current in zip(instructions, instructions[1:]):
            self.assertEqual(previous.address + previous.size, current.address)


@unittest.skipUnless(find_objdump(), "bfin-elf-objdump absent")
class ExplorerTest(unittest.TestCase):
    def setUp(self) -> None:
        self.objdump = find_objdump()
        self.tmp = tempfile.TemporaryDirectory()
        self.path = Path(self.tmp.name) / "fixture.ldr"
        self.path.write_bytes(synthetic_ldr())
        self.image = op1dis.load_image(self.path)
        self.decoder = op1dis.Decoder(self.image, self.objdump)

    def tearDown(self) -> None:
        self.decoder.close()
        self.tmp.cleanup()

    def test_discovers_entry_function(self) -> None:
        explorer = op1dis.Explorer(self.image, self.decoder,
                                   known_starts=op1dis.scan_link_prologues(self.image))
        explorer.seed(0xFFA00000, "test")
        explorer.run()
        self.assertIn(0xFFA00000, explorer.functions)
        self.assertGreater(len(explorer.functions[0xFFA00000].instructions), 1)
        self.assertEqual(explorer.functions[0xFFA00000].illegal, [])

    def test_writes_reports(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            op1dis.main(["all", str(self.path), "-o", str(out),
                         "--objdump", self.objdump])
            for name in ("regions.json", "functions.json", "coverage.json",
                         "disassembly.S", "instructions.txt"):
                self.assertTrue((out / name).is_file(), name)
            coverage = json.loads((out / "coverage.json").read_text())
            self.assertGreaterEqual(coverage["functions"], 1)
            self.assertEqual(coverage["decoder"]["size_conflicts"], 0)


if __name__ == "__main__":
    unittest.main()
