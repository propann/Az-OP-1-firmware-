#!/usr/bin/env python3
"""Classify Ghidra's unrecovered-jumptable warnings against Blackfin disassembly.

This is a triage aid, not proof that a jump is a return or a switch. It pairs
warning addresses from an exported C directory with the matching instruction
and a short preceding instruction window from a bcore disassembly.
"""

from __future__ import annotations

import argparse
import bisect
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

WARNING = re.compile(r"WARNING: Could not recover jumptable at 0x([0-9a-f]+)", re.I)
DISASM = re.compile(r"^([0-9a-f]{8,16}):\s+(.*)$", re.I)
INDEX_CALC = re.compile(r"\bp([0-5])\s*=\s*p[0-5]\s*\+\s*\(p[0-5]\s*<<\s*0x2\)", re.I)
TABLE_LOAD = re.compile(r"\bp([0-5])\s*=\s*\[p\1\]", re.I)
FRAME_RETURN_LOAD = re.compile(r"\bp([0-5])\s*=\s*\[fp\s*\+\s*(?:0x0*4|4)\]", re.I)


def read_disassembly(path: Path) -> list[tuple[int, str]]:
    rows = []
    for line in path.read_text(errors="replace").splitlines():
        match = DISASM.match(line)
        if match:
            rows.append((int(match.group(1), 16), match.group(2).strip().lower()))
    rows.sort()
    return rows


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--export-dir", type=Path, required=True, help="directory containing exported fn_*.c files")
    parser.add_argument("--disassembly", type=Path, required=True, help="Blackfin bcore disassembly text")
    parser.add_argument("--output", type=Path, help="write JSON here; stdout if omitted")
    args = parser.parse_args()

    occurrences: Counter[int] = Counter()
    functions: defaultdict[int, set[str]] = defaultdict(set)
    for path in sorted(args.export_dir.glob("fn_*.c")):
        for line in path.read_text(errors="replace").splitlines():
            match = WARNING.search(line)
            if match:
                address = int(match.group(1), 16)
                occurrences[address] += 1
                functions[address].add(path.name)

    instructions = read_disassembly(args.disassembly)
    addresses = [address for address, _ in instructions]
    rows = []
    for address, count in sorted(occurrences.items()):
        index = bisect.bisect_left(addresses, address)
        matched = index < len(instructions) and instructions[index][0] == address
        previous = instructions[max(0, index - 16):index] if matched else []
        window8 = previous[-8:]
        text8 = [text for _, text in window8]
        calc_registers = {m.group(1) for text in text8 if (m := INDEX_CALC.search(text))}
        load_registers = {m.group(1) for text in text8 if (m := TABLE_LOAD.search(text))}
        indexed_table = bool(calc_registers & load_registers)
        unlink_near = any("unlink" in text for _, text in previous[-3:])
        frame_return_load = any(FRAME_RETURN_LOAD.search(text) for _, text in previous)
        if not matched:
            classification = "warning_address_not_found"
        elif unlink_near and frame_return_load:
            classification = "frame_return_candidate"
        elif indexed_table:
            classification = "indexed_table_candidate"
        elif unlink_near:
            classification = "near_unlink_review"
        else:
            classification = "other_review"
        rows.append({
            "address": f"0x{address:08x}",
            "warning_occurrences": count,
            "export_functions": sorted(functions[address]),
            "classification": classification,
            "instruction": instructions[index][1] if matched else None,
            "previous_instructions": [
                {"address": f"0x{item_address:08x}", "text": text}
                for item_address, text in previous[-8:]
            ],
        })

    result = {
        "schema_version": 1,
        "export_dir": str(args.export_dir),
        "disassembly": str(args.disassembly),
        "warning_occurrences": sum(occurrences.values()),
        "unique_warning_addresses": len(occurrences),
        "counts_by_classification": dict(Counter(row["classification"] for row in rows)),
        "warning_sites": rows,
        "note": "Heuristique de triage uniquement; inspecter le flot et les cibles avant de modifier Ghidra.",
    }
    rendered = json.dumps(result, indent=2, ensure_ascii=False) + "\n"
    if args.output:
        args.output.write_text(rendered)
    else:
        print(rendered, end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
