#!/usr/bin/env python3
"""Reconstruction de la zone L1 chiffrée d'un firmware OP-1, avec provenance.

Constat mesuré (voir docs/L1-RECONSTRUCTION.md) :

- dans `OP1_vdk.ldr`, le bloc `BFLAG_CALLBACK` chargé à `0xFFA00000` est chiffré
  en XTEA par groupes de 24 octets : **8 octets chiffrés, 16 octets en clair** ;
  la clé de 128 bits vit dans l'OTP du Blackfin (page 0xD0) et n'est pas
  disponible sans dump matériel ;
- les firmwares R243 et R245 contiennent la **même image L1 en clair** ;
- sur R245/R243, deux versions en clair montrent que lorsque les 16 octets en
  clair d'un groupe sont identiques, les 8 octets de tête le sont aussi dans
  93,4 % des cas.

L'outil ne casse donc aucun chiffrement : il reconstruit une **copie d'étude**
en reprenant les têtes de groupe d'une version de référence en clair, et il
consigne pour chaque groupe la provenance et le niveau de confiance. La copie
produite n'est pas flashable et ne doit jamais être présentée comme telle.

Exemple :
  python3 tools/op1l1.py reconstruct OP1_vdk.ldr \
      --reference te-boot-245/OP1_vdk.ldr -o etude/OP1_vdk_r246_l1.ldr
"""

from __future__ import annotations

import argparse
import hashlib
import json
import struct
from pathlib import Path
from typing import Any, Iterable

import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))

from op1lab import FLAG_FILL, FLAG_FINAL, parse_ldr

FLAG_CALLBACK = 0x0000_0400  # BFLAG_CALLBACK : charge utile chiffrée (XTEA 8/24)

GROUP = 24      # période du chiffrement
HEAD = 8        # octets chiffrés en tête de chaque groupe
TAIL = GROUP - HEAD


def read_blocks(path: Path) -> tuple[bytes, list[dict[str, Any]]]:
    raw = path.read_bytes()
    report = parse_ldr(raw)
    if not report["valid"]:
        raise SystemExit(f"op1l1: LDR invalide ({path}): " + "; ".join(report["errors"]))
    blocks = []
    for entry in report["blocks"]:
        code = int(entry["block_code"], 16)
        payload_size = 0 if code & (FLAG_FILL | FLAG_FINAL) else entry["byte_count"]
        blocks.append({
            "code": code,
            "address": int(entry["target_address"], 16),
            "count": entry["byte_count"],
            "argument": int(entry["argument"], 16),
            "header_offset": entry["header_offset"],
            "payload_offset": entry["payload_offset"],
            "payload_size": payload_size,
        })
    return raw, blocks


def callback_blocks(blocks: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [block for block in blocks if block["code"] & FLAG_CALLBACK]


def find_reference(blocks: list[dict[str, Any]], target: dict[str, Any]) -> dict[str, Any] | None:
    for block in blocks:
        if (block["address"] == target["address"] and block["payload_size"] == target["payload_size"]
                and not block["code"] & FLAG_CALLBACK and block["payload_size"]):
            return block
    return None


def recompute_header_checksum(raw: bytes, header_offset: int) -> None:
    """Le deuxième octet de l'en-tête ADI est le XOR des 16 octets d'en-tête."""
    header = bytearray(raw[header_offset:header_offset + 16])
    header[2] = 0
    checksum = 0
    for byte in header:
        checksum ^= byte
    raw[header_offset + 2] = checksum


def reconstruct(target: Path, reference: Path, strict: bool) -> tuple[bytes, dict[str, Any]]:
    target_raw, target_blocks = read_blocks(target)
    reference_raw, reference_blocks = read_blocks(reference)
    encrypted = callback_blocks(target_blocks)
    if not encrypted:
        raise SystemExit("op1l1: aucun bloc BFLAG_CALLBACK : rien à reconstruire")

    output = bytearray(target_raw)
    report: dict[str, Any] = {
        "target": str(target),
        "target_sha256": parse_ldr(target_raw)["sha256"],
        "reference": str(reference),
        "reference_sha256": parse_ldr(reference_raw)["sha256"],
        "geometry": {"group": GROUP, "encrypted_head": HEAD, "plaintext_tail": TAIL},
        "blocks": [],
        "method": "têtes de groupe reprises de la référence en clair ; "
                  "queue de groupe toujours celle de la cible",
    }
    total_groups = confirmed = unconfirmed = 0
    for block in encrypted:
        payload = target_raw[block["payload_offset"]:block["payload_offset"] + block["payload_size"]]
        ref = find_reference(reference_blocks, block)
        if ref is None:
            raise SystemExit(
                f"op1l1: la référence ne contient pas de bloc en clair à "
                f"0x{block['address']:08X} de {block['payload_size']} octets")
        ref_payload = reference_raw[ref["payload_offset"]:ref["payload_offset"] + ref["payload_size"]]
        rebuilt = bytearray(payload)
        groups: list[dict[str, Any]] = []
        block_confirmed = block_unconfirmed = 0
        for index in range(0, len(payload) - GROUP + 1, GROUP):
            head = payload[index:index + HEAD]
            tail = payload[index + HEAD:index + GROUP]
            ref_head = ref_payload[index:index + HEAD]
            ref_tail = ref_payload[index + HEAD:index + GROUP]
            if tail == ref_tail:
                block_confirmed += 1
                provenance = "inferred-confirmed"
                rebuilt[index:index + HEAD] = ref_head
            else:
                block_unconfirmed += 1
                provenance = "inferred-unconfirmed"
                rebuilt[index:index + HEAD] = ref_head if not strict else b"\x00" * HEAD
            groups.append({
                "offset": index,
                "address": block["address"] + index,
                "provenance": provenance,
                "head_sha256": hashlib.sha256(bytes(head)).hexdigest()[:16],
            })
        # Le bloc devient un bloc de données ordinaire : la copie d'étude n'est plus
        # chiffrée, mais elle n'est plus chargeable telle quelle par un OP-1.
        struct.pack_into("<I", output, block["header_offset"], block["code"] & ~FLAG_CALLBACK)
        output[block["payload_offset"]:block["payload_offset"] + len(rebuilt)] = rebuilt
        recompute_header_checksum(output, block["header_offset"])
        total_groups += len(groups)
        confirmed += block_confirmed
        unconfirmed += block_unconfirmed
        report["blocks"].append({
            "address": f"0x{block['address']:08X}",
            "size": block["payload_size"],
            "groups": len(groups),
            "confirmed": block_confirmed,
            "unconfirmed": block_unconfirmed,
            "unconfirmed_groups": [group for group in groups
                                   if group["provenance"] == "inferred-unconfirmed"],
        })
    report["totals"] = {
        "groups": total_groups,
        "confirmed": confirmed,
        "unconfirmed": unconfirmed,
        "confirmed_ratio": round(confirmed / total_groups, 4) if total_groups else 0.0,
        "inferred_bytes": total_groups * HEAD,
        "unknown_bytes_strict": unconfirmed * HEAD,
    }
    return bytes(output), report


def main(argv: Iterable[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=["reconstruct"])
    parser.add_argument("ldr", type=Path)
    parser.add_argument("--reference", type=Path, required=True,
                        help="LDR d'une version dont la même image L1 est en clair (R243/R245)")
    parser.add_argument("-o", "--out", type=Path, required=True,
                        help="copie d'étude (non flashable)")
    parser.add_argument("--report", type=Path, default=None,
                        help="rapport de provenance JSON (défaut: <out>.provenance.json)")
    parser.add_argument("--strict", action="store_true",
                        help="met à zéro les têtes non confirmées au lieu de les inférer")
    args = parser.parse_args(list(argv) if argv is not None else None)

    data, report = reconstruct(args.ldr, args.reference, args.strict)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_bytes(data)
    report_path = args.report or args.out.with_suffix(args.out.suffix + ".provenance.json")
    report_path.write_text(json.dumps(report, indent=2) + "\n")
    totals = report["totals"]
    print(f"groupes: {totals['groups']} | confirmés: {totals['confirmed']} "
          f"({totals['confirmed_ratio']:.1%}) | non confirmés: {totals['unconfirmed']} "
          f"| octets inférés: {totals['inferred_bytes']}")
    print(f"copie d'étude: {args.out} (non flashable)")
    print(f"provenance: {report_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
