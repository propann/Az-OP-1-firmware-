"""Tests du décompilateur assisté (tools/op1dec.py).

Aucun firmware n'est requis : les fixtures sont de petites séquences
d'instructions au format texte produit par `tools/op1dis.py`.
"""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import op1dec


def write_fixture(tmp: Path, instructions: list[tuple[int, int, str]],
                  functions: list[dict] | None = None) -> Path:
    work = tmp / "work"
    work.mkdir()
    lines = ["@ 0x00001000 sub_00001000 prologue LINK"]
    for address, size, text in instructions:
        lines.append(f"0x{address:08X} {size} {text}")
    (work / "instructions.txt").write_text("\n".join(lines) + "\n")
    (work / "regions.json").write_text(json.dumps({"source": "fixture.ldr",
                                                   "source_sha256": "0" * 64}))
    (work / "functions.json").write_text(json.dumps(
        {"count": 1, "functions": functions or [
            {"address": "0x00001000", "name": "sub_00001000", "callers": [],
             "calls": ["0x00002000"], "size": 24, "instruction_count": len(instructions)}]}))
    return work


class TranslatorTest(unittest.TestCase):
    def setUp(self) -> None:
        self.translator = op1dec.Translator({0x2000: "cible"})

    def test_registers_and_immediates(self) -> None:
        self.assertEqual(self.translator.value("R0"), "r0")
        self.assertEqual(self.translator.value("0x1234"), "0x1234u")
        self.assertEqual(self.translator.value("0xdb9d (X)"), "(0xDB9Du - 0x10000u)")

    def test_memory_operands(self) -> None:
        self.assertEqual(self.translator.memory("[SP + 0xc]"), "IO32((sp + 12))")
        self.assertEqual(self.translator.memory("W[P5 + 0x4]"), "IO16((p5 + 4))")
        self.assertEqual(self.translator.memory("B[FP -0x24]"), "IO8((fp - 36))")
        self.assertEqual(self.translator.memory("[P0++]"), "IO32((p0 += 4, p0 - 4))")

    def test_expressions(self) -> None:
        self.assertEqual(self.translator.expression("R0 + R1"), "(r0 + r1)")
        self.assertEqual(self.translator.expression("R0 & 0x10"), "(r0 & 0x10u)")
        self.assertIsNone(self.translator.expression("R0 +|+ R1"))
        self.assertEqual(self.translator.label(0x2000), "cible")


class SplitIssuesTest(unittest.TestCase):
    def test_multi_issue(self) -> None:
        parts = op1dec.split_issues("R7 = R7 - R7 (NS) || W[P5 + 0x4] = R0 || NOP")
        self.assertEqual(len(parts), 3)
        self.assertIn("W[P5 + 0x4] = R0", parts[1])


class FunctionLifterTest(unittest.TestCase):
    def lift(self, instructions: list[tuple[int, int, str]]) -> tuple[list[str], op1dec.FunctionLifter]:
        translator = op1dec.Translator({0x2000: "cible"})
        lifter = op1dec.FunctionLifter(0x1000, "sub_00001000", instructions, translator, [])
        return lifter.render(), lifter

    def test_prologue_call_and_epilogue(self) -> None:
        lines, lifter = self.lift([
            (0x1000, 4, "LINK 0x4;"),
            (0x1004, 2, "CALL 0x0x2000;"),
            (0x1008, 2, "RTS;"),
        ])
        text = "\n".join(lines)
        self.assertIn("sp -= 0x4u; fp = sp;", text)
        self.assertIn("cible();", text)
        self.assertIn("return;", text)
        self.assertEqual(lifter.percent, 100.0)

    def test_low_high_pair_is_merged(self) -> None:
        lines, lifter = self.lift([
            (0x1000, 4, "P5.L = 0x534;"),
            (0x1004, 4, "P5.H = 0x1b6;"),
            (0x1008, 2, "RTS;"),
        ])
        text = "\n".join(lines)
        self.assertIn("p5 = 0x1B60534u;", text)
        self.assertEqual(lifter.total, 2)

    def test_memory_store_and_load(self) -> None:
        lines, _ = self.lift([
            (0x1000, 2, "R0 = 0x1 (X);"),
            (0x1002, 2, "[P0] = R0;"),
            (0x1004, 2, "R1 = [P0];"),
            (0x1006, 2, "RTS;"),
        ])
        text = "\n".join(lines)
        self.assertIn("r0 = 0x1u;", text)
        self.assertIn("IO32((p0)) = r0;", text)
        self.assertIn("r1 = IO32((p0));", text)

    def test_conditional_jump_and_label(self) -> None:
        lines, _ = self.lift([
            (0x1000, 2, "CC = R0 == 0x0;"),
            (0x1002, 2, "IF CC JUMP 0x0x1008;"),
            (0x1004, 2, "R1 = 0x2 (X);"),
            (0x1006, 2, "RTS;"),
            (0x1008, 2, "R1 = 0x3 (X);"),
            (0x100A, 2, "RTS;"),
        ])
        text = "\n".join(lines)
        self.assertIn("cc = (r0 == 0x0u);", text)
        self.assertIn("if (cc) goto L_00001008;", text)
        self.assertIn("L_00001008:", text)

    def test_unsupported_instruction_is_counted(self) -> None:
        lines, lifter = self.lift([
            (0x1000, 4, "R0 = R0 -|+ R1 (S);"),
            (0x1004, 2, "RTS;"),
        ])
        text = "\n".join(lines)
        self.assertIn("/* 0x00001000: R0 = R0 -|+ R1 (S) */", text)
        self.assertEqual(lifter.total, 2)
        self.assertEqual(lifter.lifted, 1)


class EndToEndTest(unittest.TestCase):
    def test_writes_compilable_c(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            work = write_fixture(tmp_path, [
                (0x1000, 4, "LINK 0x4;"),
                (0x1004, 4, "R0 = 0x4000 (X);"),
                (0x1008, 2, "CALL 0x0x2000;"),
                (0x100A, 2, "RTS;"),
            ])
            code = op1dec.main([str(work)])
            self.assertEqual(code, 0)
            pages = list((work / "decompiled").glob("*.c"))
            self.assertEqual(len(pages), 1)
            text = pages[0].read_text()
            self.assertIn("static void sub_00001000(void)", text)
            self.assertIn("sub_00002000();", text)
            stats = json.loads((work / "decompile.json").read_text())
            self.assertEqual(stats["functions"], 1)
            self.assertEqual(stats["lifted_percent"], 100.0)


if __name__ == "__main__":
    unittest.main()
