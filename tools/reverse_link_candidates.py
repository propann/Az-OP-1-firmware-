#!/usr/bin/env python3
"""Chercher des prologues LINK dans les zones non definies par Ghidra."""
from __future__ import annotations

import argparse
from collections import Counter
import json
import os
from pathlib import Path
import re

HEADER = re.compile(r"^(\S+) size: ([0-9]+) bytes$")
LINE = re.compile(r"^([0-9a-fA-F]+):\s+([0-9a-fA-F]{4})\s+(.*)$")
LINK = re.compile(r"^link\s", re.IGNORECASE)
EPILOGUE = re.compile(r"\b(unlink|rts)\b|^jump(?:\.s|\.l)?\b|^jump\s*\(", re.IGNORECASE)
STACK_PROLOGUE = re.compile(r"--sp|\bsp\s*\+=|\[sp", re.IGNORECASE)


def read_bcore(path: Path) -> list[dict]:
    records = []
    section = None
    for line_number, line in enumerate(path.read_text().splitlines(), 1):
        header = HEADER.fullmatch(line)
        if header:
            section = header.group(1)
            continue
        match = LINE.fullmatch(line)
        if not match:
            if line.strip():
                raise ValueError(f"listing ligne {line_number}: format inconnu")
            continue
        if section is None:
            raise ValueError(f"listing ligne {line_number}: section absente")
        records.append({"address": int(match.group(1), 16), "text": match.group(3),
                        "section": section})
    return records


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bcore", type=Path, required=True)
    parser.add_argument("--instructions-tsv", type=Path, required=True)
    parser.add_argument("--functions-tsv", type=Path, required=True)
    parser.add_argument("--segments", type=Path, required=True)
    parser.add_argument("--exclude-tsv", type=Path,
                        help="adresses hex deja tentees dans les passes precedentes")
    parser.add_argument("--output-tsv", type=Path, required=True)
    parser.add_argument("--output-json", type=Path, required=True)
    args = parser.parse_args()
    records = read_bcore(args.bcore)
    segments = {row["name"]: row for row in json.loads(args.segments.read_text())["sections"]}
    ghidra = {}
    for line in args.instructions_tsv.read_text().splitlines():
        if line:
            fields = line.split("\t")
            ghidra[int(fields[0], 16)] = fields[3] if len(fields) > 3 else ""
    functions = {int(line.split("\t", 1)[0], 16)
                 for line in args.functions_tsv.read_text().splitlines() if line}
    attempted = set()
    if args.exclude_tsv and args.exclude_tsv.exists():
        attempted = {int(line.split("\t", 1)[0], 16)
                     for line in args.exclude_tsv.read_text().splitlines() if line}
    counts = Counter()
    candidates = []
    rejected = []
    for index, record in enumerate(records):
        if not LINK.match(record["text"]):
            continue
        counts["link_total"] += 1
        address = record["address"]
        segment = segments.get(record["section"])
        if segment is None or not segment["executable"]:
            counts["rejected_nonexecutable_section"] += 1
            continue
        if address in functions:
            counts["known_entry"] += 1
            continue
        if address in attempted:
            counts["previously_attempted"] += 1
            continue
        if address in ghidra:
            if ghidra[address]:
                counts["defined_inside_existing_function"] += 1
            else:
                counts["defined_outside_left_to_island_pass"] += 1
            continue
        counts["undefined"] += 1
        window = []
        for following in records[index + 1:index + 513]:
            if (following["section"] != record["section"] or
                    following["address"] - address > 4096 or
                    LINK.match(following["text"])):
                break
            window.append(following)
        epilogue_index = next((i for i, row in enumerate(window) if EPILOGUE.search(row["text"])), None)
        prologue = any(STACK_PROLOGUE.search(row["text"]) for row in window[:12])
        if epilogue_index is None:
            counts["rejected_no_epilogue"] += 1
            if len(rejected) < 50:
                rejected.append({"address": address, "issue": "no_epilogue"})
            continue
        if not prologue:
            counts["rejected_no_stack_prologue"] += 1
            if len(rejected) < 50:
                rejected.append({"address": address, "issue": "no_stack_prologue"})
            continue
        code_window = window[:epilogue_index + 1]
        illegal = [row for row in code_window if "illegal" in row["text"].lower()]
        if illegal:
            counts["rejected_illegal_before_epilogue"] += 1
            if len(rejected) < 50:
                rejected.append({"address": address, "issue": "illegal_before_epilogue",
                                 "illegal_address": illegal[0]["address"]})
            continue
        epilogue = window[epilogue_index]
        counts["high_confidence_candidates"] += 1
        candidates.append({
            "address": address, "section": record["section"],
            "epilogue_address": epilogue["address"], "epilogue": epilogue["text"],
            "window_instructions": len(code_window),
            "prologue_instructions": [row["text"] for row in window[:12]],
        })
    counts["candidates"] = len(candidates)
    args.output_tsv.parent.mkdir(parents=True, exist_ok=True)
    temporary_tsv = args.output_tsv.with_suffix(args.output_tsv.suffix + ".tmp")
    temporary_tsv.write_text("".join(f"{row['address']:x}\t0\treverse_link\n" for row in candidates))
    os.chmod(temporary_tsv, 0o600)
    os.replace(temporary_tsv, args.output_tsv)
    os.chmod(args.output_tsv, 0o600)
    result = {
        "schema_version": 1,
        "known_function_entries": len(functions),
        "previously_attempted_addresses": len(attempted),
        "counts": dict(sorted(counts.items())),
        "candidates": candidates,
        "rejected_examples": rejected,
        "rule": ("LINK absent de Ghidra, prologue de pile dans les douze instructions suivantes, "
                 "epilogue UNLINK/RTS/JUMP indirect sous 512 instructions et 4096 octets, "
                 "aucun ILLEGAL jusqu'a l'epilogue et pas de LINK intermediaire."),
        "note": ("Candidats a valider par Ghidra, pas des fonctions prouvees. Les LINK deja "
                 "dans une fonction existante ne sont pas candidats a chevauchement."),
    }
    args.output_json.parent.mkdir(parents=True, exist_ok=True)
    temporary_json = args.output_json.with_suffix(args.output_json.suffix + ".tmp")
    temporary_json.write_text(json.dumps(result, indent=2) + "\n")
    os.chmod(temporary_json, 0o600)
    os.replace(temporary_json, args.output_json)
    os.chmod(args.output_json, 0o600)
    print(json.dumps({key: value for key, value in result.items()
                      if key not in ("candidates", "rejected_examples")}, indent=2))


if __name__ == "__main__":
    main()
