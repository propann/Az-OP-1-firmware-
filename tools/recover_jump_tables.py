#!/usr/bin/env python3
"""Recupere les tables de saut Blackfin avec base, borne et cibles validees.

Seules les tables a borne explicite sont marquees `bounded_validated` et recoivent
un plan AttachJumpTable. Une simple suite de pointeurs decodables reste `review_only`.
Aucun octet du firmware n'est modifie.
"""
from __future__ import annotations

import argparse
import bisect
from collections import Counter, defaultdict
import json
import os
from pathlib import Path
import re
import struct

COMPUTE = re.compile(
    r"^P([0-5])\s*=\s*P([0-5])\s*\+\s*\(\s*P([0-5])\s*<<\s*0x([0-9a-f]+)\s*\)$",
    re.IGNORECASE)
LOAD = re.compile(r"^P([0-5])\s*=\s*\[P([0-5])\]$", re.IGNORECASE)
JUMP = re.compile(r"^JUMP\s*\(\s*P([0-5])\s*\)$", re.IGNORECASE)
COPY_INDEX = re.compile(r"^P([0-5])\s*=\s*R([0-7])$", re.IGNORECASE)
COMPARE_REG = re.compile(
    r"^CC\s*=\s*R([0-7])\s*<\s*R([0-7])\s*\([A-Z]+\)$", re.IGNORECASE)
COMPARE_P_IMM = re.compile(
    r"^CC\s*=\s*P([0-5])\s*<\s*(0x[0-9a-f]+|-?0x[0-9a-f]+)\s*\([A-Z]+\)$",
    re.IGNORECASE)
COMPARE_P_REG = re.compile(
    r"^CC\s*=\s*P([0-5])\s*<\s*([PR])([0-7])\s*\([A-Z]+\)$", re.IGNORECASE)
COMPARE_IMM = re.compile(
    r"^CC\s*=\s*R([0-7])\s*<\s*(0x[0-9a-f]+|-?0x[0-9a-f]+)\s*\([A-Z]+\)$",
    re.IGNORECASE)
IMM = re.compile(r"^R([0-7])\s*=\s*(-?0x[0-9a-f]+)\s*\(X\)$", re.IGNORECASE)
PIMM = re.compile(r"^P([0-5])\s*=\s*(-?0x[0-9a-f]+)\s*\(X\)$", re.IGNORECASE)
CONDITIONAL = re.compile(r"^IF\s+!?CC\s+JUMP\s+", re.IGNORECASE)
CONDITIONAL_TARGET = re.compile(
    r"^IF\s+!?CC\s+JUMP\s+0x([0-9a-f]+)(?:\s+.*)?$", re.IGNORECASE)
LOAD_R_MEM = re.compile(r"^R([0-7])\s*=\s*(\[P[0-5]\])$", re.IGNORECASE)
LOAD_P_MEM = re.compile(r"^P([0-5])\s*=\s*(\[P[0-5]\])$", re.IGNORECASE)
LOW = re.compile(r"^P([0-5])\.L\s*=\s*(-?0x[0-9a-f]+)", re.IGNORECASE)
HIGH = re.compile(r"^P([0-5])\.H\s*=\s*(-?0x[0-9a-f]+)", re.IGNORECASE)
FULL_P = re.compile(r"^P([0-5])\s*=\s*(.*)$", re.IGNORECASE)
FULL_IMM = re.compile(r"^(-?0x[0-9a-f]+)(?:\s*\(X\))?$", re.IGNORECASE)
BCORE_LINE = re.compile(r"^([0-9a-f]+):\s+[0-9a-f]+\s+(.*)$")


def atomic_text(path: Path, text: str, mode: int = 0o600) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(text)
    os.chmod(temporary, mode)
    os.replace(temporary, path)
    os.chmod(path, mode)


class ElfReader:
    def __init__(self, path: Path):
        self.data = path.read_bytes()
        if self.data[:4] != b"\x7fELF" or self.data[4] != 1 or self.data[5] != 1:
            raise ValueError("ELF32 little-endian requis")
        shoff = struct.unpack_from("<I", self.data, 32)[0]
        shentsize, shnum = struct.unpack_from("<HH", self.data, 46)
        self.sections = []
        for index in range(shnum):
            fields = struct.unpack_from("<IIIIIIIIII", self.data, shoff + index * shentsize)
            self.sections.append({
                "address": fields[3], "offset": fields[4],
                "size": fields[5], "type": fields[1],
            })
        self.sections.sort(key=lambda row: row["address"])
        self.starts = [row["address"] for row in self.sections]

    def read32(self, address: int) -> int:
        index = bisect.bisect_right(self.starts, address) - 1
        if index < 0:
            raise ValueError(f"adresse ELF non mappee: {address:#x}")
        row = self.sections[index]
        if address + 4 > row["address"] + row["size"] or row["type"] == 8:
            raise ValueError(f"lecture ELF invalide: {address:#x}")
        offset = row["offset"] + address - row["address"]
        return struct.unpack_from("<I", self.data, offset)[0]


def read_instructions(path: Path):
    rows = []
    by_address = {}
    by_function = defaultdict(list)
    for line in path.read_text().splitlines():
        fields = line.split("\t")
        if len(fields) < 3:
            continue
        row = {
            "address": int(fields[0], 16), "length": int(fields[1]),
            "text": fields[2].strip(), "function": fields[3] if len(fields) > 3 else "",
        }
        rows.append(row)
        by_address[row["address"]] = row
        if row["function"]:
            by_function[row["function"]].append(row)
    rows.sort(key=lambda row: row["address"])
    for group in by_function.values():
        group.sort(key=lambda row: row["address"])
    return rows, by_address, by_function


def read_bcore(path: Path):
    result = {}
    for line in path.read_text().splitlines():
        match = BCORE_LINE.match(line)
        if match:
            result[int(match.group(1), 16)] = match.group(2).strip()
    return result


def immediate(text: str):
    match = FULL_IMM.fullmatch(text.strip())
    return int(match.group(1), 16) & 0xFFFFFFFF if match else None


TERMINAL_FLOW = re.compile(r"^(?:RTS|RTE|RAISE|EXCPT|JUMP(?:\.S|\.L)?\b|JUMP\s*\()", re.IGNORECASE)


def path_possible(group, start: int, end: int) -> bool:
    """Refuse une preuve separee du site par un flux inconditionnel/terminal."""
    for row in group[start + 1:end]:
        text = row["text"].strip()
        if text.upper().startswith("IF "):
            continue
        if TERMINAL_FLOW.match(text):
            return False
    return True


def conditional_path_reaches(group, start: int, end: int) -> bool:
    """Autorise un saut conditionnel qui entre dans le bloc de la table.

    Les bornes sont souvent testees avant un saut vers le bloc de dispatch.
    Une analyse lineaire rejetait a tort ce cas a cause du saut inconditionnel
    du chemin par defaut place apres le branchement conditionnel.
    """
    addresses = {row["address"]: index for index, row in enumerate(group)}
    for index in range(start + 1, end):
        match = CONDITIONAL_TARGET.fullmatch(group[index]["text"].strip())
        if not match:
            continue
        if not path_possible(group, start, index):
            continue
        if any(re.match(r"^CC\s*=", row["text"].strip(), re.IGNORECASE)
               for row in group[start + 1:index]):
            continue
        target_index = addresses.get(int(match.group(1), 16))
        if target_index is None or target_index <= index:
            continue
        if target_index <= end and path_possible(group, target_index - 1, end):
            return True
        if target_index > end and path_possible(group, index, end):
            return True
    return False


def resolve_base(group, position: int, register: int):
    low = high = None
    low_address = high_address = None
    low_index = high_index = None
    for index in range(position - 1, max(-1, position - 25), -1):
        row = group[index]
        text = row["text"]
        match = LOW.fullmatch(text)
        if match and int(match.group(1)) == register:
            if low is None:
                low = int(match.group(2), 16) & 0xFFFF
                low_address, low_index = row["address"], index
            continue
        match = HIGH.fullmatch(text)
        if match and int(match.group(1)) == register:
            if high is None:
                high = int(match.group(2), 16) & 0xFFFF
                high_address, high_index = row["address"], index
            continue
        match = FULL_P.fullmatch(text)
        if match and int(match.group(1)) == register:
            value = immediate(match.group(2))
            if value is not None:
                if path_possible(group, index, position):
                    return value, [row["address"]], "full_immediate"
                return None, [], "control_flow_between_base_and_site"
            # Une affectation non constante plus recente invalide les moities.
            if low is not None or high is not None:
                return None, [], "nonconstant_overwrite"
        if low is not None and high is not None:
            if path_possible(group, min(low_index, high_index), position):
                return (high << 16) | low, [low_address, high_address], "low_high"
            return None, [], "control_flow_between_base_and_site"
    if low is not None and high is not None:
        if path_possible(group, min(low_index, high_index), position):
            return (high << 16) | low, [low_address, high_address], "low_high"
        return None, [], "control_flow_between_base_and_site"
    return None, [], "unresolved"


def find_index_register(group, position: int, register: int):
    assignment = re.compile(rf"\bP{register}(?:\.[LH])?\s*=", re.IGNORECASE)
    for index in range(position - 1, max(-1, position - 46), -1):
        row = group[index]
        match = COPY_INDEX.fullmatch(row["text"])
        if match and int(match.group(1)) == register:
            if path_possible(group, index, position):
                return int(match.group(2)), row["address"]
            return None, None
        # Une affectation plus recente du registre indice invalide la copie.
        if assignment.search(row["text"]):
            return None, None
    return None, None


def find_bound(group, position: int, index_register: int | None):
    if index_register is None:
        return None
    for index in range(position - 1, max(-1, position - 45), -1):
        row = group[index]
        text = row["text"]
        match = COMPARE_IMM.fullmatch(text)
        if match and int(match.group(1)) == index_register:
            count = int(match.group(2), 16)
            if 2 <= count <= 256 and conditional_path_reaches(group, index, position):
                return {"count": count, "comparison_address": row["address"],
                        "comparison": text, "bound_assignment_address": None,
                        "bound_assignment": "immediate"}
        match = COMPARE_REG.fullmatch(text)
        if not match or int(match.group(1)) != index_register:
            continue
        bound_register = int(match.group(2))
        for before in range(index - 1, max(-1, index - 16), -1):
            candidate = group[before]
            immediate_match = IMM.fullmatch(candidate["text"])
            if immediate_match and int(immediate_match.group(1)) == bound_register:
                count = int(immediate_match.group(2), 16)
                if 2 <= count <= 256 and conditional_path_reaches(group, index, position):
                    return {"count": count, "comparison_address": row["address"],
                            "comparison": text,
                            "bound_assignment_address": candidate["address"],
                            "bound_assignment": candidate["text"]}
                break
    return None


def find_pointer_bound(group, position: int, index_register: int):
    """Recover a table bound when Blackfin keeps the index in a P register."""
    for index in range(max(0, position - 45), position):
        text = group[index]["text"]
        immediate_match = COMPARE_P_IMM.fullmatch(text)
        register_match = COMPARE_P_REG.fullmatch(text)
        if not immediate_match and not register_match:
            continue
        compared = int((immediate_match or register_match).group(1))
        if compared != index_register:
            continue
        count = None
        assignment_address = None
        assignment_text = "immediate"
        if immediate_match:
            count = int(immediate_match.group(2), 16)
        else:
            kind, number = register_match.group(2).upper(), int(register_match.group(3))
            for before in range(index - 1, max(-1, index - 17), -1):
                candidate = group[before]
                match = (PIMM.fullmatch(candidate["text"]) if kind == "P"
                         else IMM.fullmatch(candidate["text"]))
                if match and int(match.group(1)) == number:
                    count = int(match.group(2), 16)
                    assignment_address = candidate["address"]
                    assignment_text = candidate["text"]
                    break
        if (count is None or not 2 <= count <= 256
                or not conditional_path_reaches(group, index, position)):
            continue
        if assignment_address is not None:
            assignment_index = next((i for i, row in enumerate(group)
                                     if row["address"] == assignment_address), None)
            if assignment_index is None or not path_possible(group, assignment_index, index):
                continue
        return {"count": count, "comparison_address": group[index]["address"],
                "comparison": text, "bound_assignment_address": assignment_address,
                "bound_assignment": assignment_text,
                "evidence": "bounded_pointer_index_compare"}
    return None


def find_memory_index_bound(group, position: int, index_preg: int):
    """Prouve qu'une meme valeur memoire est comparée puis utilisee comme indice."""
    for comparison_index in range(position - 1, max(-1, position - 21), -1):
        comparison = group[comparison_index]
        text = comparison["text"]
        immediate_match = COMPARE_IMM.fullmatch(text)
        register_match = COMPARE_REG.fullmatch(text)
        if not immediate_match and not register_match:
            continue
        compared_register = int((immediate_match or register_match).group(1))
        count = None
        bound_assignment_address = None
        bound_assignment = None
        if immediate_match:
            count = int(immediate_match.group(2), 16)
            bound_assignment = "immediate"
        else:
            bound_register = int(register_match.group(2))
            for before in range(comparison_index - 1, max(-1, comparison_index - 16), -1):
                candidate = group[before]
                match = IMM.fullmatch(candidate["text"])
                if match and int(match.group(1)) == bound_register:
                    count = int(match.group(2), 16)
                    bound_assignment_address = candidate["address"]
                    bound_assignment = candidate["text"]
                    break
        if count is None or not 2 <= count <= 256:
            continue
        if not conditional_path_reaches(group, comparison_index, position):
            continue
        source = None
        load_before = None
        for before in range(comparison_index - 1, max(-1, comparison_index - 5), -1):
            candidate = group[before]
            match = LOAD_R_MEM.fullmatch(candidate["text"])
            if match and int(match.group(1)) == compared_register:
                source = re.sub(r"\s+", "", match.group(2)).upper()
                load_before = candidate["address"]
                break
        if source is None:
            continue
        for after in range(comparison_index + 1, position):
            candidate = group[after]
            match = LOAD_P_MEM.fullmatch(candidate["text"])
            if (match and int(match.group(1)) == index_preg
                    and re.sub(r"\s+", "", match.group(2)).upper() == source):
                return {
                    "count": count,
                    "comparison_address": comparison["address"],
                    "comparison": text,
                    "bound_assignment_address": bound_assignment_address,
                    "bound_assignment": bound_assignment,
                    "memory_load_before": load_before,
                    "memory_load_after": candidate["address"],
                    "memory_source": source,
                    "evidence": "same_memory_value_compared_then_used_as_index",
                }
    return None


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--instructions-tsv", type=Path, required=True)
    parser.add_argument("--image", type=Path, required=True)
    parser.add_argument("--segments", type=Path, required=True)
    parser.add_argument("--bcore", type=Path, required=True)
    parser.add_argument("--output-json", type=Path, required=True)
    parser.add_argument("--output-plans-dir", type=Path, required=True)
    parser.add_argument("--max-unbounded", type=int, default=64)
    args = parser.parse_args()

    if args.output_plans_dir.exists() and any(args.output_plans_dir.iterdir()):
        raise SystemExit("le dossier de plans doit etre vide")
    args.output_plans_dir.mkdir(parents=True, exist_ok=True)
    os.chmod(args.output_plans_dir, 0o700)

    _, by_address, by_function = read_instructions(args.instructions_tsv)
    bcore = read_bcore(args.bcore)
    elf = ElfReader(args.image)
    segments = sorted(json.loads(args.segments.read_text())["sections"],
                      key=lambda row: row["address"])
    starts = [row["address"] for row in segments]

    def segment_at(address: int):
        index = bisect.bisect_right(starts, address) - 1
        if index < 0:
            return None
        row = segments[index]
        return row if address < row["address"] + row["size"] else None

    def target_status(target: int, source: str):
        segment = segment_at(target)
        if segment is None or not segment["executable"]:
            return "invalid_target", None
        text = bcore.get(target)
        if text is None or text.lower().startswith("illegal"):
            return "invalid_target", None
        current = by_address.get(target)
        if current is None:
            return "undefined", text
        if not current["function"]:
            return "outside", text
        if current["function"] == source:
            return "inside_source", text
        return "other_function", text

    counts = Counter()
    candidates = []
    rejected = []
    seen_sites = set()
    for source, group in sorted(by_function.items()):
        for position, row in enumerate(group):
            match = COMPUTE.fullmatch(row["text"])
            if not match:
                continue
            counts["address_computations"] += 1
            destination, base_register, index_register, shift = match.groups()
            destination, base_register, index_register = map(int, (destination, base_register, index_register))
            shift = int(shift, 16)
            if shift not in (0, 1, 2, 3, 4):
                continue
            load_position = jump_position = None
            load_target_register = None
            for ahead in range(position + 1, min(len(group), position + 5)):
                load = LOAD.fullmatch(group[ahead]["text"])
                if load and int(load.group(2)) == destination:
                    load_position = ahead
                    load_target_register = int(load.group(1))
                    break
            if load_position is None:
                continue
            for ahead in range(load_position + 1, min(len(group), load_position + 4)):
                jump = JUMP.fullmatch(group[ahead]["text"])
                if jump and int(jump.group(1)) == load_target_register:
                    jump_position = ahead
                    break
            if jump_position is None:
                continue
            if not path_possible(group, position, jump_position):
                counts["rejected_control_flow_compute_to_jump"] += 1
                rejected.append({"site": group[jump_position]["address"],
                                 "source": int(source, 16),
                                 "issue": "control_flow_between_compute_and_jump"})
                continue
            site = group[jump_position]["address"]
            if site in seen_sites:
                continue
            seen_sites.add(site)
            counts["table_idioms"] += 1
            base, base_addresses, base_evidence = resolve_base(group, position, base_register)
            actual_index, index_address = find_index_register(group, position, index_register)
            bound = find_bound(group, position, actual_index)
            if bound is None and actual_index is None:
                bound = find_pointer_bound(group, position, index_register)
            if bound is None:
                bound = find_memory_index_bound(group, position, index_register)
            details = {
                "site": site, "source": int(source, 16), "source_name": source,
                "compute_address": row["address"], "table_base": base,
                "base_addresses": base_addresses, "base_evidence": base_evidence,
                "scale": 1 << shift, "index_register": actual_index,
                "computation_index_preg": index_register,
                "index_copy_address": index_address, "bound": bound,
            }
            if base is None:
                counts["rejected_unresolved_base"] += 1
                rejected.append({**details, "issue": base_evidence})
                continue
            if bound is None:
                # Mesure conservative pour la revue uniquement : aucune plan n'est emis.
                targets = []
                statuses = []
                stop = "limit"
                try:
                    for index in range(args.max_unbounded):
                        target = elf.read32(base + index * 4)
                        status, text = target_status(target, source)
                        if status in ("invalid_target", "other_function"):
                            stop = status
                            break
                        targets.append(target)
                        statuses.append(status)
                except ValueError as error:
                    stop = f"read_error: {error}"
                details.update({
                    "targets": targets, "target_statuses": statuses,
                    "target_texts": [bcore.get(target) for target in targets],
                    "valid_run_length": len(targets), "scan_stop": stop,
                    "outside_or_undefined_targets": sum(
                        status in ("outside", "undefined") for status in statuses),
                    "unique_targets": len(set(targets)),
                })
                counts["review_unbounded"] += 1
                rejected.append({**details, "issue": "review_only_no_explicit_bound"})
                continue
            count = bound["count"]
            targets = []
            statuses = []
            valid = True
            try:
                for index in range(count):
                    target = elf.read32(base + index * 4)
                    status, text = target_status(target, source)
                    targets.append(target)
                    statuses.append(status)
                    if status in ("invalid_target", "other_function"):
                        valid = False
            except ValueError as error:
                valid = False
                rejected.append({**details, "issue": str(error)})
                counts["rejected_read_error"] += 1
                continue
            details.update({"targets": targets, "target_statuses": statuses,
                            "target_texts": [bcore.get(target) for target in targets]})
            if not valid:
                counts["rejected_invalid_or_conflicting_targets"] += 1
                rejected.append({**details, "issue": "invalid_or_conflicting_targets"})
                continue
            outside = sum(status in ("outside", "undefined") for status in statuses)
            details["outside_or_undefined_targets"] = outside
            details["unique_targets"] = len(set(targets))
            if outside == 0:
                counts["validated_no_coverage_gain"] += 1
                rejected.append({**details, "issue": "validated_but_no_coverage_gain"})
                continue
            counts["bounded_validated"] += 1
            details["classification"] = "bounded_validated"
            candidates.append(details)

    for candidate in candidates:
        site = candidate["site"]
        lines = ["site\tsource\ttable_base\tindex\ttarget"]
        for index, target in enumerate(candidate["targets"]):
            lines.append(f"{site:x}\t{candidate['source']:x}\t{candidate['table_base']:x}\t{index}\t{target:x}")
        atomic_text(args.output_plans_dir / f"jump-plan-{site:x}.tsv", "\n".join(lines) + "\n")

    result = {
        "schema_version": 1,
        "counts": dict(sorted(counts.items())),
        "validated_candidates": len(candidates),
        "candidates": candidates,
        "rejected_or_review": rejected,
        "note": ("Seules les tables avec borne explicite, base resolue et toutes cibles bcore "
                 "executables sont planifiees. Les autres cas restent a revue; aucun attachement "
                 "automatique sur une simple suite de pointeurs."),
    }
    atomic_text(args.output_json, json.dumps(result, indent=2) + "\n")
    print(json.dumps({"counts": result["counts"],
                      "validated_candidates": len(candidates),
                      "plans": str(args.output_plans_dir)}, indent=2))


if __name__ == "__main__":
    main()
