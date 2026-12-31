#!/usr/bin/env python3
"""OP-1 firmware study toolkit (container and BF52x LDR analysis).

This utility never flashes hardware. It uses only Python's standard library and
is deliberately strict when extracting untrusted archives.
"""

from __future__ import annotations

import argparse
import binascii
import hashlib
import io
import json
import lzma
import os
import shutil
import tempfile
import unicodedata
from pathlib import Path, PurePosixPath
import struct
import tarfile
from typing import Any, Iterable


LZMA_FILTERS = [{
    "id": lzma.FILTER_LZMA1,
    "preset": 9,
    "lc": 3,
    "lp": 1,
    "pb": 2,
    "dict_size": 2**23,
}]
MAX_CONTAINER_BYTES = 64 * 1024 * 1024
MAX_ARCHIVE_BYTES = 128 * 1024 * 1024
MAX_DICTIONARY_BYTES = 64 * 1024 * 1024
MAX_LZMA_MEMORY = 128 * 1024 * 1024
MAX_TAR_MEMBERS = 10_000
MANIFEST_NAME = ".op1lab-manifest.json"
HEADER_SIZE = 16
SIGNATURE_MASK = 0xFF000000
SIGNATURE = 0xAD000000
FLAG_FILL = 0x00000100
FLAG_INIT = 0x00000800
FLAG_IGNORE = 0x00001000
FLAG_FIRST = 0x00004000
FLAG_FINAL = 0x00008000


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _safe_name(name: str) -> PurePosixPath:
    parts = name.rstrip("/").split("/")
    reserved = {"CON", "PRN", "AUX", "NUL", *(f"COM{i}" for i in range(1, 10)),
                *(f"LPT{i}" for i in range(1, 10))}
    if (not name or name.startswith("/") or len(name) > 1024
            or any(not part or part in (".", "..") or part.endswith((".", " "))
                   or any(c in part for c in '\\:<>|"*?')
                   or any(ord(c) < 32 or ord(c) == 127 for c in part)
                   or part.split(".")[0].upper() in reserved for part in parts)):
        raise ValueError(f"chemin TAR dangereux: {name!r}")
    path = PurePosixPath(*parts)
    if unicodedata.normalize("NFC", parts[0]).casefold() == MANIFEST_NAME:
        raise ValueError(f"nom réservé du manifeste: {name!r}")
    return path


def _bounded_read(path: Path) -> bytes:
    with path.open("rb") as stream:
        raw = stream.read(MAX_CONTAINER_BYTES + 1)
    if len(raw) > MAX_CONTAINER_BYTES:
        raise ValueError("fichier supérieur à la limite du laboratoire")
    return raw


def _bounded_lzma(payload: bytes) -> bytes:
    if payload[0] >= 225:
        raise ValueError("propriétés LZMA-Alone invalides")
    dictionary_size = struct.unpack_from("<I", payload, 1)[0]
    declared_size = struct.unpack_from("<Q", payload, 5)[0]
    if dictionary_size > MAX_DICTIONARY_BYTES:
        raise ValueError("dictionnaire LZMA au-delà de la limite")
    if declared_size != 0xFFFFFFFFFFFFFFFF and declared_size > MAX_ARCHIVE_BYTES:
        raise ValueError("taille LZMA déclarée au-delà de la limite")
    decoder = lzma.LZMADecompressor(format=lzma.FORMAT_ALONE, memlimit=MAX_LZMA_MEMORY)
    archive = decoder.decompress(payload, max_length=MAX_ARCHIVE_BYTES + 1)
    if len(archive) > MAX_ARCHIVE_BYTES:
        raise ValueError("archive décompressée au-delà de la limite")
    if not decoder.eof:
        raise ValueError("flux LZMA tronqué ou dépassement de limite")
    if decoder.unused_data:
        raise ValueError("octets après le flux LZMA")
    return archive


def _validate_tar(archive: bytes) -> list[dict[str, Any]]:
    if len(archive) % 512:
        raise ValueError("taille TAR non alignée")
    members = []
    kinds: dict[str, str] = {}
    seen: dict[str, str] = {}
    explicit: set[str] = set()
    end = 0
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:") as bundle:
        for index, member in enumerate(bundle):
            if index >= MAX_TAR_MEMBERS:
                raise ValueError("trop de membres TAR")
            path = _safe_name(member.name)
            if member.issparse() or member.type not in (tarfile.REGTYPE, tarfile.AREGTYPE, tarfile.DIRTYPE):
                raise ValueError(f"type TAR refusé pour sécurité: {member.name}")
            if member.size < 0 or (member.isdir() and member.size != 0):
                raise ValueError(f"taille TAR invalide: {member.name}")
            end = member.offset_data + ((member.size + 511) // 512) * 512
            if end > len(archive):
                raise ValueError(f"membre TAR tronqué: {member.name}")
            # Record implicit parent directories to catch ordering/normalisation collisions.
            parts = path.parts
            for depth in range(1, len(parts) + 1):
                name = "/".join(parts[:depth])
                key = unicodedata.normalize("NFC", name).casefold()
                kind = "file" if depth == len(parts) and member.isfile() else "directory"
                if key in seen and seen[key] != name:
                    raise ValueError(f"collision de casse/normalisation TAR: {name!r}")
                if key in kinds and kinds[key] != kind:
                    raise ValueError(f"collision fichier/répertoire TAR: {name!r}")
                seen[key], kinds[key] = name, kind
                if depth == len(parts):
                    if key in explicit:
                        raise ValueError(f"membre TAR en double: {name!r}")
                    explicit.add(key)
            members.append({"name": path.as_posix(), "size": member.size,
                            "type": "file" if member.isfile() else "directory",
                            "mode": f"0o{member.mode:o}"})
    if len(archive) - end < 1024 or any(memoryview(archive)[end:]):
        raise ValueError("terminaison TAR absente, tronquée ou données après la fin")
    return members


def parse_ldr(raw: bytes) -> dict[str, Any]:
    blocks: list[dict[str, Any]] = []
    errors: list[str] = []
    offset = 0
    final_seen = False
    entry_point: int | None = None

    while offset + HEADER_SIZE <= len(raw) and not final_seen:
        code, target, count, argument = struct.unpack_from("<IIII", raw, offset)
        header = raw[offset:offset + HEADER_SIZE]
        fill = bool(code & FLAG_FILL)
        final = bool(code & FLAG_FINAL)
        ignored = bool(code & FLAG_IGNORE)
        payload_size = 0 if fill or final else count
        payload_offset = offset + HEADER_SIZE
        index = len(blocks)
        signature_valid = code & SIGNATURE_MASK == SIGNATURE
        checksum_valid = not _xor(header)
        if not signature_valid:
            errors.append(f"bloc {index}: signature 0xAD absente")
        if not checksum_valid:
            errors.append(f"bloc {index}: checksum XOR d'en-tête invalide")
        if payload_offset + payload_size > len(raw):
            errors.append(f"bloc {index}: charge utile hors fichier")
            break
        flags = [name for bit, name in (
            (FLAG_FIRST, "FIRST"), (FLAG_INIT, "INIT"), (FLAG_FILL, "FILL"),
            (FLAG_IGNORE, "IGNORE"), (FLAG_FINAL, "FINAL"),
        ) if code & bit]
        blocks.append({
            "index": index,
            "header_offset": offset,
            "payload_offset": payload_offset,
            "block_code": f"0x{code:08X}",
            "target_address": f"0x{target:08X}",
            "byte_count": count,
            "argument": f"0x{argument:08X}",
            "flags": flags,
            "signature_valid": signature_valid,
            "header_checksum_valid": checksum_valid,
            "payload_sha256": None if fill or final else sha256(raw[payload_offset:payload_offset + count]),
        })
        if final:
            final_seen = True
            entry_point = target
        offset = payload_offset + payload_size

    if not final_seen:
        errors.append("aucun bloc FINAL BF52x")
    return {
        "format": "ldr-bf52x",
        "size": len(raw),
        "sha256": sha256(raw),
        "valid": bool(blocks) and not errors,
        "entry_point": None if entry_point is None else f"0x{entry_point:08X}",
        "blocks": blocks,
        "trailing_bytes": len(raw) - offset if final_seen else 0,
        "errors": errors,
    }


def _decode_op1(raw: bytes, include_members: bool = True) -> tuple[dict[str, Any], bytes | None]:
    report: dict[str, Any] = {"schema": 1, "format": "op1-container",
                              "size": len(raw), "sha256": sha256(raw),
                              "valid": False, "errors": [], "members": [],
                              "member_count": None, "tar_size": None}
    if not 17 <= len(raw) <= MAX_CONTAINER_BYTES:
        report["errors"].append("taille conteneur OP-1 hors limites")
        return report, None
    stored_crc = struct.unpack_from("<I", raw)[0]
    payload = raw[4:]
    actual_crc = binascii.crc32(payload) & 0xFFFFFFFF
    report.update(payload_sha256=sha256(payload), stored_crc32=f"{stored_crc:08X}",
                  calculated_crc32=f"{actual_crc:08X}", crc32_valid=stored_crc == actual_crc,
                  lzma_properties=f"0x{payload[0]:02X}",
                  lzma_dictionary_size=struct.unpack_from("<I", payload, 1)[0])
    if stored_crc != actual_crc:
        report["errors"].append(f"CRC32 invalide: attendu {stored_crc:08X}, calculé {actual_crc:08X}")
        return report, None
    try:
        archive = _bounded_lzma(payload)
        report["tar_size"] = len(archive)
        members = _validate_tar(archive)
    except (lzma.LZMAError, tarfile.TarError, ValueError, OverflowError) as exc:
        report["errors"].append(f"conteneur invalide: {exc}")
        return report, None
    report["member_count"] = len(members)
    if include_members:
        report["members"] = members
    report["valid"] = True
    return report, archive


def parse_op1(raw: bytes, include_members: bool = True) -> dict[str, Any]:
    return _decode_op1(raw, include_members)[0]


def inspect_path(path: Path, summary: bool = False) -> dict[str, Any]:
    raw = _bounded_read(path)
    suffix = path.suffix.lower()
    if suffix == ".op1" or (len(raw) >= 5 and raw[4] in (0x5D, 0x66)):
        report = parse_op1(raw, include_members=not summary)
    elif suffix == ".ldr" or (len(raw) >= 4 and struct.unpack_from("<I", raw)[0] & SIGNATURE_MASK == SIGNATURE):
        report = parse_ldr(raw)
    else:
        report = {"format": "unknown", "size": len(raw), "sha256": sha256(raw),
                  "valid": False, "errors": ["format non reconnu"]}
    if summary:
        report.pop("members", None)
        report.pop("blocks", None)
    report["path"] = str(path)
    return report


def unpack_op1(source: Path, output: Path, expected_sha256: str | None = None) -> dict[str, Any]:
    if output.exists() or output.is_symlink():
        raise FileExistsError(f"destination déjà existante: {output}")
    raw = _bounded_read(source)
    if expected_sha256 is not None and sha256(raw) != expected_sha256.lower():
        raise ValueError("la source a changé depuis sa sélection")
    report, archive = _decode_op1(raw)
    if not report["valid"] or archive is None:
        raise ValueError("; ".join(report["errors"]))
    # Extract only after complete validation, onto a fresh private sibling.
    output.parent.mkdir(parents=True, exist_ok=True)
    stage = Path(tempfile.mkdtemp(prefix=".op1lab-stage-", dir=output.parent))
    extracted: list[str] = []
    try:
        with tarfile.open(fileobj=io.BytesIO(archive), mode="r:") as bundle:
            for member in bundle:
                relative = _safe_name(member.name)
                target = stage.joinpath(*relative.parts)
                if member.isdir():
                    target.mkdir(parents=True, exist_ok=True)
                    continue
                stream = bundle.extractfile(member)
                if stream is None:
                    raise ValueError(f"contenu TAR illisible: {member.name}")
                target.parent.mkdir(parents=True, exist_ok=True)
                with stream, target.open("xb") as destination:
                    shutil.copyfileobj(stream, destination)
                target.chmod(0o600)
                extracted.append(relative.as_posix())
        manifest = {"schema": 1, "source": source.name, "source_sha256": sha256(raw),
                    "stored_crc32": report["stored_crc32"], "files": extracted}
        (stage / MANIFEST_NAME).write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        if output.exists() or output.is_symlink():
            raise FileExistsError(f"destination déjà existante: {output}")
        os.rename(stage, output)
    finally:
        if stage.exists():
            shutil.rmtree(stage)
    return {"output": str(output), "files": len(extracted), "manifest": manifest}


def _iter_repack_paths(root: Path) -> Iterable[Path]:
    for path in sorted(root.rglob("*"), key=lambda item: item.relative_to(root).as_posix()):
        relative = path.relative_to(root)
        if any(part.startswith(".") for part in relative.parts):
            continue
        if path.is_symlink():
            raise ValueError(f"lien symbolique refusé: {relative}")
        yield path


def repack_op1(source: Path, output: Path) -> dict[str, Any]:
    if not source.is_dir():
        raise NotADirectoryError(source)
    if output.exists() or output.is_symlink():
        raise FileExistsError(f"sortie existante: {output}")
    archive_io = io.BytesIO()
    with tarfile.open(fileobj=archive_io, mode="w", format=tarfile.GNU_FORMAT) as bundle:
        for index, path in enumerate(_iter_repack_paths(source)):
            if index >= MAX_TAR_MEMBERS:
                raise ValueError("trop de membres TAR")
            relative = path.relative_to(source).as_posix()
            _safe_name(relative)
            info = bundle.gettarinfo(str(path), arcname=relative)
            info.uid = info.gid = 0
            info.uname = info.gname = "root"
            info.mtime = 0
            if path.is_file():
                if archive_io.tell() + info.size + 2048 > MAX_ARCHIVE_BYTES:
                    raise ValueError("archive TAR au-delà de la limite")
                with path.open("rb") as stream:
                    bundle.addfile(info, stream)
            elif path.is_dir():
                bundle.addfile(info)
            else:
                raise ValueError(f"type de fichier refusé: {relative}")
    payload = lzma.compress(archive_io.getvalue(), format=lzma.FORMAT_ALONE, filters=LZMA_FILTERS)
    crc = binascii.crc32(payload) & 0xFFFFFFFF
    raw = struct.pack("<I", crc) + payload
    verification = parse_op1(raw)
    if not verification["valid"]:
        raise RuntimeError("échec de vérification interne du repack")
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("xb") as stream:
        stream.write(raw)
    return {"output": str(output), "size": len(raw), "sha256": sha256(raw),
            "crc32": f"{crc:08X}", "members": len(verification["members"])}


def _inventory(path: Path) -> dict[str, str]:
    if path.is_file():
        return {path.name: sha256(path.read_bytes())}
    return {item.relative_to(path).as_posix(): sha256(item.read_bytes())
            for item in sorted(path.rglob("*")) if item.is_file() and not item.name.startswith(".op1lab-")}


def compare_paths(left: Path, right: Path) -> dict[str, Any]:
    a, b = _inventory(left), _inventory(right)
    names = sorted(set(a) | set(b))
    return {
        "left": str(left), "right": str(right),
        "added": [name for name in names if name not in a],
        "removed": [name for name in names if name not in b],
        "changed": [name for name in names if name in a and name in b and a[name] != b[name]],
        "unchanged": sum(1 for name in names if name in a and name in b and a[name] == b[name]),
    }


def scan_corpus(root: Path) -> dict[str, Any]:
    files = sorted(p for p in root.rglob("*") if p.is_file() and p.suffix.lower() in {".op1", ".ldr"})
    return {"schema": 1, "root": str(root), "files": [inspect_path(path) for path in files]}


def _xor(data: bytes) -> int:
    result = 0
    for value in data:
        result ^= value
    return result


def _print(report: dict[str, Any], compact: bool = False) -> None:
    print(json.dumps(report, indent=None if compact else 2, ensure_ascii=False, sort_keys=True))


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="op1lab", description="Laboratoire d'étude OP-1 original (aucun flash matériel)")
    sub = parser.add_subparsers(dest="command", required=True)
    inspect = sub.add_parser("inspect", help="identifier et valider un .op1 ou .ldr")
    inspect.add_argument("input", type=Path)
    inspect.add_argument("--summary", action="store_true", help="rapport compact sans inventaire des membres/blocs")
    unpack = sub.add_parser("unpack", help="extraire sûrement tout le contenu d'un .op1")
    unpack.add_argument("input", type=Path)
    unpack.add_argument("--output", "-o", type=Path, required=True)
    unpack.add_argument("--expected-sha256")
    repack = sub.add_parser("repack", help="reconstruire un .op1 d'étude et le revalider")
    repack.add_argument("input", type=Path)
    repack.add_argument("--output", "-o", type=Path, required=True)
    compare = sub.add_parser("compare", help="comparer deux fichiers ou arborescences par SHA-256")
    compare.add_argument("left", type=Path)
    compare.add_argument("right", type=Path)
    corpus = sub.add_parser("corpus", help="indexer les .op1/.ldr d'un corpus local")
    corpus.add_argument("input", type=Path)
    corpus.add_argument("--output", "-o", type=Path)
    return parser


def main() -> int:
    args = build_parser().parse_args()
    try:
        if args.command == "inspect":
            report = inspect_path(args.input, summary=args.summary)
        elif args.command == "unpack":
            report = unpack_op1(args.input, args.output, args.expected_sha256)
        elif args.command == "repack":
            report = repack_op1(args.input, args.output)
        elif args.command == "compare":
            report = compare_paths(args.left, args.right)
        else:
            report = scan_corpus(args.input)
            if args.output:
                args.output.parent.mkdir(parents=True, exist_ok=True)
                args.output.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
                report = {"output": str(args.output), "files": len(report["files"])}
        _print(report)
        return 0
    except (OSError, ValueError, RuntimeError, tarfile.TarError, lzma.LZMAError) as exc:
        _print({"error": str(exc)})
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
