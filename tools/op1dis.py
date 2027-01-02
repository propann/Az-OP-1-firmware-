#!/usr/bin/env python3
"""Désassemblage complet d'une image OP-1 BF52x avec un vrai décodeur Blackfin.

Le dépôt ne contient aucun binaire propriétaire : cet outil travaille sur un
`.op1` ou un `.ldr` fourni localement par son propriétaire et n'écrit que des
rapports et du texte dans un dossier de travail choisi.

Le décodage des instructions n'est pas réimplémenté ici : il est délégué à
`bfin-elf-objdump` (binutils, cible historique `bfin-elf`), dont la sortie est
relue et structurée. Le travail propre à cet outil est ce que binutils ne fait
pas : reconstruire les fonctions par descente récursive depuis des points
d'entrée prouvés, classer code/données, mesurer la couverture et signaler tout
octet non expliqué.

Sorties (dans --out) :
  regions.json      régions mémoire extraites du LDR (adresses, tailles, empreintes)
  l1_code.bin ...   images plates par région (jamais versionnées)
  functions.json    carte des fonctions : bornes, blocs, appels, appels sortants
  disassembly.S     désassemblage annoté, groupé par fonction
  coverage.json     preuves de couverture (octets décodés / non expliqués)

Exemple :
  python3 tools/op1dis.py all firmware/op1_246/OP1_vdk.ldr -o firmware/op1-decomp
"""

from __future__ import annotations

import argparse
import bisect
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Iterable

sys.path.insert(0, str(Path(__file__).resolve().parent))

from op1lab import (  # noqa: E402  (outil voisin, même dossier)
    FLAG_FILL,
    FLAG_FINAL,
    FLAG_FIRST,
    FLAG_IGNORE,
    FLAG_INIT,
    parse_ldr,
)

# Drapeaux ADI BF52x non listés par op1lab (cf. u-boot bootrom.h).
FLAG_QUICKBOOT = 0x0000_0200
FLAG_CALLBACK = 0x0000_0400
FLAG_INDIRECT = 0x0000_2000

FLAG_NAMES = (
    (FLAG_FIRST, "FIRST"),
    (FLAG_QUICKBOOT, "QUICKBOOT"),
    (FLAG_CALLBACK, "CALLBACK"),
    (FLAG_INIT, "INIT"),
    (FLAG_INDIRECT, "INDIRECT"),
    (FLAG_FILL, "FILL"),
    (FLAG_IGNORE, "IGNORE"),
    (FLAG_FINAL, "FINAL"),
)

# Découpage de l'espace d'adressage utile de l'OP-1 (BF524C2, 320x160).
# Les bornes couvrent les seules régions réellement rencontrées dans les LDR :
# une adresse hors région lève une erreur explicite au lieu d'être devinée.
REGIONS: tuple[tuple[str, int, int], ...] = (
    ("low", 0x0000_0000, 0x0010_0000),
    ("sdram", 0x0100_0000, 0x0200_0000),
    ("async2", 0x0200_0000, 0x0300_0000),
    ("async3", 0x0300_0000, 0x0400_0000),
    ("l1_data", 0xFF80_0000, 0xFFA0_0000),
    ("l1_code", 0xFFA0_0000, 0xFFA2_0000),
)

CODE_REGIONS = ("l1_code", "sdram", "async2", "async3")

# Instructions qui terminent une fonction (hors saut conditionnel).
TERMINATORS = ("RTS", "RTI", "IDLE", "EXCPT", "RETS", "RETI", "RETX")

# Sources d'adresses mémoire immédiates intéressantes pour le rapport MMIO.
IMMEDIATE_RE = re.compile(r"0x(ff[0-9a-f]{6})\b", re.IGNORECASE)
CALL_RE = re.compile(r"^CALL(?:\.L|\.S)?\s+(?:0x0x)?([0-9a-f]+)", re.IGNORECASE)
JUMP_RE = re.compile(r"^JUMP(?:\.L|\.S)?\s+(?:0x0x)?([0-9a-f]+)", re.IGNORECASE)
COND_RE = re.compile(
    r"^IF\s+[^;]+?\s+(JUMP(?:\.L|\.S)?)\s+(?:0x0x)?([0-9a-f]+)", re.IGNORECASE)
INDIRECT_RE = re.compile(r"^(?:CALL|JUMP)\s+\(P[0-5]\)", re.IGNORECASE)


def region_name(address: int) -> str:
    for name, low, high in REGIONS:
        if low <= address < high:
            return name
    return f"unmapped_{address:08x}"


@dataclass
class Block:
    index: int
    address: int
    count: int
    argument: int
    code: int
    flags: list[str]
    payload_offset: int
    payload_size: int

    @property
    def is_fill(self) -> bool:
        return bool(self.code & FLAG_FILL)

    @property
    def is_final(self) -> bool:
        return bool(self.code & FLAG_FINAL)

    @property
    def is_ignored(self) -> bool:
        return bool(self.code & FLAG_IGNORE)

    @property
    def is_encrypted(self) -> bool:
        """Bloc BFLAG_CALLBACK : charge utile partiellement chiffrée (cf. docs/)."""
        return bool(self.code & FLAG_CALLBACK)


@dataclass
class Region:
    name: str
    base: int
    data: bytearray
    written: bytearray  # 1 = octet écrit par un bloc du LDR

    @property
    def end(self) -> int:
        return self.base + len(self.data)

    def read(self, address: int, size: int) -> bytes:
        offset = address - self.base
        if offset < 0 or offset + size > len(self.data):
            raise ValueError(f"lecture hors région {self.name} à 0x{address:08X}")
        return bytes(self.data[offset:offset + size])


@dataclass
class Image:
    source: str
    source_sha256: str
    blocks: list[Block]
    regions: dict[str, Region]
    entry_point: int | None
    entry_argument: int | None

    def region_for(self, address: int) -> Region:
        name = region_name(address)
        if name not in self.regions:
            raise KeyError(f"adresse 0x{address:08X} hors des régions extraites ({name})")
        return self.regions[name]

    def read(self, address: int, size: int) -> bytes:
        return self.region_for(address).read(address, size)

    def contains(self, address: int) -> bool:
        try:
            self.region_for(address)
        except KeyError:
            return False
        return True


def _flatten(blocks: list[Block], raw: bytes) -> dict[str, Region]:
    images: dict[str, dict[int, int]] = {}
    for block in blocks:
        name = region_name(block.address)
        target = images.setdefault(name, {})
        if block.is_final:
            continue
        if block.is_fill:
            value = block.argument & 0xFF
            for index in range(block.count):
                target[block.address + index] = value
            continue
        payload = raw[block.payload_offset:block.payload_offset + block.payload_size]
        for index, byte in enumerate(payload):
            target[block.address + index] = byte

    regions: dict[str, Region] = {}
    for name, cells in images.items():
        if not cells:
            continue
        low, high = min(cells), max(cells) + 1
        data = bytearray(high - low)
        written = bytearray(high - low)
        for address, value in cells.items():
            data[address - low] = value
            written[address - low] = 1
        regions[name] = Region(name=name, base=low, data=data, written=written)
    return regions


def load_image(path: Path) -> Image:
    if path.suffix.lower() != ".ldr":
        raise SystemExit("op1dis: fournir directement un .ldr BF52x (te-boot ou OP1_vdk)")
    raw = path.read_bytes()
    report = parse_ldr(raw)
    if not report["valid"]:
        raise SystemExit("op1dis: LDR invalide: " + "; ".join(report["errors"]))

    blocks: list[Block] = []
    for entry in report["blocks"]:
        code = int(entry["block_code"], 16)
        flags = [name for bit, name in FLAG_NAMES if code & bit]
        blocks.append(Block(
            index=entry["index"],
            address=int(entry["target_address"], 16),
            count=entry["byte_count"],
            argument=int(entry["argument"], 16),
            code=code,
            flags=flags,
            payload_offset=entry["payload_offset"],
            payload_size=0 if code & (FLAG_FILL | FLAG_FINAL) else entry["byte_count"],
        ))

    first = next((block for block in blocks if block.code & FLAG_FIRST), None)
    final = next((block for block in blocks if block.is_final), None)
    return Image(
        source=str(path),
        source_sha256=report["sha256"],
        blocks=blocks,
        regions=_flatten(blocks, raw),
        entry_point=final.address if final else None,
        entry_argument=first.argument if first else None,
    )


# --------------------------------------------------------------------------- #
# Décodage délégué à binutils
# --------------------------------------------------------------------------- #

LINE_RE = re.compile(r"^\s*([0-9a-f]+):\t([0-9a-f ]+?)(?:\t(.*))?$")


def find_objdump(explicit: str | None = None) -> str:
    candidates: list[str] = []
    if explicit:
        candidates.append(explicit)
    candidates.extend([
        os.environ.get("BFIN_OBJDUMP", ""),
        "bfin-elf-objdump",
        "bfin-linux-uclibc-objdump",
        str(Path.home() / "op1-build/toolchain-stage/toolchain/bin/bfin-elf-objdump"),
        str(Path.home() / "op1-build/toolchain-stage/toolchain/bfin-elf/bin/bfin-elf-objdump"),
    ])
    for candidate in candidates:
        if candidate and (shutil.which(candidate) or Path(candidate).is_file()):
            return candidate
    raise SystemExit(
        "op1dis: bfin-elf-objdump introuvable. Construire la chaîne avec "
        "native/build-bfin-toolchain.sh ou passer --objdump /chemin/bfin-elf-objdump."
    )


@dataclass(frozen=True)
class Instruction:
    address: int
    size: int
    raw: bytes
    text: str

    @property
    def mnemonic(self) -> str:
        token = self.text.split()[0].rstrip(";") if self.text else ""
        return token

    @property
    def is_illegal(self) -> bool:
        return self.text.startswith("ILLEGAL")

    @property
    def next(self) -> int:
        return self.address + self.size


class Decoder:
    """Décode à la demande ; une fenêtre décodée est réutilisée telle quelle."""

    WINDOW = 2048

    def __init__(self, image: Image, objdump: str, window: int = WINDOW):
        self.image = image
        self.objdump = objdump
        self.window = window
        self._cache: dict[tuple[str, int], list[Instruction]] = {}
        self._index: dict[int, Instruction] = {}
        self.conflicts = 0
        self.gaps = 0
        self._files: dict[str, str] = {}
        self.calls = 0
        self._tmp = tempfile.TemporaryDirectory(prefix="op1dis-")

    def close(self) -> None:
        self._tmp.cleanup()

    def _region_file(self, region: Region) -> str:
        path = self._files.get(region.name)
        if path is None:
            path = str(Path(self._tmp.name) / f"{region.name}.bin")
            Path(path).write_bytes(bytes(region.data))
            self._files[region.name] = path
        return path

    def sequence(self, start: int) -> list[Instruction]:
        region = self.image.region_for(start)
        key = (region.name, start)
        cached = self._cache.get(key)
        if cached is not None:
            return cached
        size = min(self.window, region.end - start)
        command = [
            self.objdump, "-D", "-z", "-b", "binary", "-m", "bfin",
            f"--adjust-vma=0x{region.base:x}",
            f"--start-address=0x{start:x}",
            f"--stop-address=0x{start + size:x}",
            self._region_file(region),
        ]
        result = subprocess.run(command, capture_output=True)
        self.calls += 1
        if result.returncode != 0:
            raise RuntimeError(result.stderr.decode(errors="replace")[:400])
        instructions: list[Instruction] = []
        gaps = 0
        for line in result.stdout.decode(errors="replace").splitlines():
            match = LINE_RE.match(line)
            if not match:
                continue
            address = int(match.group(1), 16)
            raw = bytes.fromhex(match.group(2).replace(" ", ""))
            text = (match.group(3) or "").strip()
            if not text and instructions and instructions[-1].address + instructions[-1].size == address:
                # Ligne de continuation d'une instruction multi-émise (6 ou 8 octets).
                previous = instructions[-1]
                instructions[-1] = Instruction(previous.address, previous.size + len(raw),
                                               previous.raw + raw, previous.text)
                continue
            if instructions and instructions[-1].address + instructions[-1].size != address:
                gaps += 1
            instructions.append(Instruction(address, len(raw), raw, text))
        if gaps:
            self.gaps += gaps
        instructions = [ins for ins in instructions if ins.address >= start]
        for instruction in instructions:
            known = self._index.get(instruction.address)
            if known is None:
                self._index[instruction.address] = instruction
            elif known.size != instruction.size:
                self.conflicts += 1
        self._cache[key] = instructions
        return instructions

    def linear_chunks(self, region: Region, chunk: int = 65_536):
        """Générateur : décode la région bloc par bloc, en sautant les blocs nuls."""
        address = region.base
        while address < region.end:
            size = min(chunk, region.end - address)
            window = region.data[address - region.base:address - region.base + size]
            if not any(window):
                address += size
                continue
            yield self.range(address, size, cache=False)
            address += size

    def linear(self, region: Region, chunk: int = 65_536) -> list[Instruction]:
        """Balayage linéaire agrégé (à éviter sur de très grandes régions)."""
        out: list[Instruction] = []
        for block in self.linear_chunks(region, chunk):
            out.extend(block)
        return out

    def range(self, start: int, size: int, cache: bool = True) -> list[Instruction]:
        """Décode `size` octets à partir de `start` (une seule invocation)."""
        region = self.image.region_for(start)
        size = min(size, region.end - start)
        key = (region.name, start, size)
        if cache:
            cached = self._cache.get(key)
            if cached is not None:
                return cached
        command = [
            self.objdump, "-D", "-z", "-b", "binary", "-m", "bfin",
            f"--adjust-vma=0x{region.base:x}",
            f"--start-address=0x{start:x}",
            f"--stop-address=0x{start + size:x}",
            self._region_file(region),
        ]
        result = subprocess.run(command, capture_output=True)
        self.calls += 1
        if result.returncode != 0:
            raise RuntimeError(result.stderr.decode(errors="replace")[:400])
        block: list[Instruction] = []
        for line in result.stdout.decode(errors="replace").splitlines():
            match = LINE_RE.match(line)
            if not match:
                continue
            current = int(match.group(1), 16)
            raw = bytes.fromhex(match.group(2).replace(" ", ""))
            text = (match.group(3) or "").strip()
            if not text and block and block[-1].address + block[-1].size == current:
                previous = block[-1]
                block[-1] = Instruction(previous.address, previous.size + len(raw),
                                        previous.raw + raw, previous.text)
                continue
            block.append(Instruction(current, len(raw), raw, text))
        block = [ins for ins in block if start <= ins.address < start + size]
        if cache:
            self._cache[key] = block
        return block

    def at(self, address: int) -> Instruction | None:
        """Instruction à `address`, décodée dans une fenêtre si nécessaire."""
        known = self._index.get(address)
        if known is not None:
            return known
        try:
            sequence = self.sequence(address)
        except (KeyError, RuntimeError, ValueError):
            return None
        return self._index.get(address)


# --------------------------------------------------------------------------- #
# Descente récursive
# --------------------------------------------------------------------------- #

@dataclass
class Function:
    address: int
    instructions: list[Instruction] = field(default_factory=list)
    blocks: dict[int, list[int]] = field(default_factory=dict)
    callers: set[int] = field(default_factory=set)
    calls: set[int] = field(default_factory=set)
    tail_calls: set[int] = field(default_factory=set)
    indirect_jumps: list[int] = field(default_factory=list)
    data_refs: set[int] = field(default_factory=set)
    illegal: list[int] = field(default_factory=list)
    limit: int = 0
    truncated: bool = False
    name: str | None = None
    origin: str = ""

    @property
    def end(self) -> int:
        return max((ins.next for ins in self.instructions), default=self.address)

    @property
    def size(self) -> int:
        return self.end - self.address

    @property
    def label(self) -> str:
        return self.name or f"sub_{self.address:08X}"


class Explorer:
    """Descente récursive prudente : tout ce qui n'est pas atteint est mesuré.

    Chaque fonction est bornée par la prochaine graine connue (prologue `LINK`
    ou symbole local). Sans cette borne, un dispatcher qui saute dans le corps
    d'une autre fonction aspirerait des mégaoctets et fausserait la carte.
    """

    def __init__(self, image: Image, decoder: Decoder,
                 known_starts: Iterable[int] = (), symbols: dict[int, str] | None = None,
                 max_instructions: int = 200_000):
        self.image = image
        self.decoder = decoder
        self.known_starts = set(known_starts) | set(symbols or {})
        self.symbols = dict(symbols or {})
        self.functions: dict[int, Function] = {}
        self.owner: dict[int, int] = {}         # adresse -> fonction propriétaire
        self.pending: list[tuple[int, str]] = []
        self.queued: set[int] = set()
        self.errors: list[str] = []
        self.max_instructions = max_instructions
        self._starts_sorted: list[int] = []

    def _limit(self, start: int) -> int:
        """Première graine connue après `start`, sinon fin de région."""
        if not self._starts_sorted:
            self._starts_sorted = sorted(a for a in self.known_starts if self.image.contains(a))
        index = bisect.bisect_right(self._starts_sorted, start)
        region = self.image.region_for(start)
        return min(self._starts_sorted[index], region.end) if index < len(self._starts_sorted) else region.end

    # -- graines ------------------------------------------------------------ #
    def seed(self, address: int, reason: str) -> None:
        if not self.image.contains(address):
            self.errors.append(f"graine hors image ignorée: 0x{address:08X} ({reason})")
            return
        if address in self.functions or address in self.queued:
            return
        self.queued.add(address)
        self.pending.append((address, reason))

    def run(self, progress=None) -> None:
        done = 0
        total = len(self.pending)
        while self.pending:
            address, reason = self.pending.pop(0)
            if address in self.functions:
                continue
            self.functions[address] = self._explore(address, reason)
            done += 1
            if progress is not None and done % 500 == 0:
                progress(done, total, self.decoder.calls)
        for function in self.functions.values():
            for target in function.calls | function.tail_calls:
                if target in self.functions:
                    self.functions[target].callers.add(function.address)

    # -- exploration d'une fonction ----------------------------------------- #
    def _explore(self, start: int, reason: str) -> Function:
        function = Function(address=start, origin=reason,
                            name=self.symbols.get(start))
        limit = self._limit(start)
        function.limit = limit
        blocks: deque[int] = deque([start])
        seen_blocks: set[int] = set()
        truncated = False
        while blocks:
            entry = blocks.popleft()
            if entry in seen_blocks or entry >= limit or entry < start:
                continue
            seen_blocks.add(entry)
            function.blocks[entry] = []
            cursor = entry
            while True:
                if cursor != start and cursor in self.known_starts:
                    function.tail_calls.add(cursor)
                    break
                previous = self.owner.get(cursor)
                if previous is not None:
                    if previous != start:
                        function.tail_calls.add(cursor)
                    break
                if cursor >= limit or cursor < start:
                    if cursor != start:
                        function.tail_calls.add(cursor)
                    break
                if len(function.instructions) >= self.max_instructions:
                    truncated = True
                    break
                instruction = self._decode(cursor)
                if instruction is None or instruction.is_illegal:
                    function.illegal.append(cursor)
                    break
                self.owner[cursor] = start
                function.instructions.append(instruction)
                function.blocks[entry].append(cursor)
                for match in IMMEDIATE_RE.findall(instruction.text):
                    function.data_refs.add(int(match, 16))
                if self._classify(function, instruction, blocks, seen_blocks, limit):
                    break
                cursor = instruction.next
                if not self.image.contains(cursor) or cursor >= limit:
                    break
        if truncated:
            function.truncated = True
        function.instructions.sort(key=lambda ins: ins.address)
        return function

    def _decode(self, address: int) -> Instruction | None:
        try:
            return self.decoder.at(address)
        except (KeyError, RuntimeError, ValueError) as exc:
            self.errors.append(f"décodage 0x{address:08X}: {exc}")
            return None

    def _classify(self, function: Function, instruction: Instruction,
                  blocks: deque[int], seen_blocks: set[int], limit: int) -> bool:
        """Met à jour le graphe ; renvoie True si la fonction s'arrête ici."""
        text = instruction.text
        mnemonic = instruction.mnemonic
        call = CALL_RE.match(text)
        if call:
            target = int(call.group(1), 16)
            function.calls.add(target)
            self.seed(target, f"appel depuis 0x{instruction.address:08X}")
            return False
        conditional = COND_RE.match(text)
        if conditional:
            target = int(conditional.group(2), 16)
            if function.address <= target < limit and target not in seen_blocks:
                blocks.append(target)
            elif target >= limit or target < function.address:
                function.tail_calls.add(target)
                self.seed(target, f"saut conditionnel hors bornes 0x{instruction.address:08X}")
            return False
        jump = JUMP_RE.match(text)
        if jump:
            target = int(jump.group(1), 16)
            if function.address <= target < limit and target not in seen_blocks:
                blocks.append(target)
            else:
                function.tail_calls.add(target)
                if self.image.contains(target):
                    self.seed(target, f"saut hors bornes depuis 0x{instruction.address:08X}")
            return True
        if INDIRECT_RE.match(text):
            function.indirect_jumps.append(instruction.address)
            return True
        if mnemonic in TERMINATORS:
            return True
        return False


def scan_link_prologues(image: Image, limit: int = 100_000) -> list[int]:
    """Recense les prologues `LINK` (00 E8 xx xx) candidats dans les régions de code.

    Filet de sécurité après la descente récursive : une fonction seulement
    atteinte par un pointeur calculé garde une chance d'être explorée, et le
    reliquat reste mesuré au lieu d'être ignoré.
    """
    candidates: list[int] = []
    for name in CODE_REGIONS:
        region = image.regions.get(name)
        if region is None:
            continue
        data = region.data
        for offset in range(0, len(data) - 4, 2):
            if data[offset] == 0x00 and data[offset + 1] == 0xE8:
                # L'immédiat de LINK est exprimé en mots (4 octets) : pas de filtre.
                candidates.append(region.base + offset)
                if len(candidates) >= limit:
                    return candidates
    return candidates


def load_symbols(path: Path) -> dict[int, str]:
    """Charge une carte de symboles locale `{ "0x01000000": "nom" }` (facultatif)."""
    raw = json.loads(path.read_text())
    if isinstance(raw, dict):
        items = raw.items()
    else:
        items = raw
    symbols: dict[int, str] = {}
    for key, value in items:
        try:
            if isinstance(key, str):
                symbols[int(key, 0)] = str(value)
            else:
                symbols[int(key)] = str(value)
        except (TypeError, ValueError):
            continue
    return symbols


# --------------------------------------------------------------------------- #
# Sorties
# --------------------------------------------------------------------------- #

def write_regions(image: Image, out: Path) -> dict[str, Any]:
    out.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, Any] = {
        "source": image.source,
        "source_sha256": image.source_sha256,
        "entry_point": None if image.entry_point is None else f"0x{image.entry_point:08X}",
        "entry_argument": None if image.entry_argument is None else f"0x{image.entry_argument:08X}",
        "blocks": [
            {
                "index": block.index,
                "address": f"0x{block.address:08X}",
                "byte_count": block.count,
                "argument": f"0x{block.argument:08X}",
                "flags": block.flags,
                "payload_size": block.payload_size,
                "encrypted": block.is_encrypted,
            }
            for block in image.blocks
        ],
        "regions": {},
    }
    for name, region in sorted(image.regions.items()):
        path = out / f"{name}.bin"
        path.write_bytes(bytes(region.data))
        manifest["regions"][name] = {
            "base": f"0x{region.base:08X}",
            "end": f"0x{region.end:08X}",
            "size": len(region.data),
            "unwritten_bytes": sum(1 for flag in region.written if not flag),
            "file": path.name,
            "sha256": hashlib.sha256(bytes(region.data)).hexdigest(),
        }
    (out / "regions.json").write_text(json.dumps(manifest, indent=2) + "\n")
    return manifest


def function_report(exporer: Explorer) -> dict[str, Any]:
    functions = []
    for address in sorted(exporer.functions):
        function = exporer.functions[address]
        functions.append({
            "address": f"0x{address:08X}",
            "name": function.label,
            "origin": function.origin,
            "size": function.size,
            "instruction_count": len(function.instructions),
            "block_count": len(function.blocks),
            "callers": sorted(f"0x{a:08X}" for a in function.callers),
            "calls": sorted(f"0x{a:08X}" for a in function.calls),
            "tail_calls": sorted(f"0x{a:08X}" for a in function.tail_calls),
            "indirect_jumps": [f"0x{a:08X}" for a in function.indirect_jumps],
            "illegal": [f"0x{a:08X}" for a in function.illegal],
        })
    return {"count": len(functions), "functions": functions}


def classify(image: Image, explorer: Explorer, decoder: Decoder,
             sweep: bool = True) -> dict[str, Any]:
    """Répartit chaque octet de code en catégories vérifiables.

    - `function`      : décodé par descente récursive depuis une graine prouvée ;
    - `fragment`      : décodable au sens de binutils, mais non rattaché ;
    - `illegal`       : binutils refuse l'octet (donnée ou alignement) ;
    - `unwritten`     : zone jamais écrite par un bloc du LDR ;
    - `zero`          : remplissage à zéro.
    """
    owned: dict[int, int] = {}   # adresse -> taille (issue des fonctions)
    for function in explorer.functions.values():
        for instruction in function.instructions:
            owned[instruction.address] = instruction.size
    result: dict[str, Any] = {"regions": {}, "fragments": {}}
    for name in CODE_REGIONS:
        region = image.regions.get(name)
        if region is None:
            continue
        covered_function: set[int] = set()
        for address, size in owned.items():
            if region.base <= address < region.end:
                covered_function.update(range(address, address + size))
        category = bytearray(len(region.data))
        for offset, flag in enumerate(region.written):
            if not flag:
                category[offset] = ord("u")          # jamais écrit par le LDR
            elif region.data[offset] == 0:
                category[offset] = ord("z")          # remplissage à zéro
            else:
                category[offset] = ord("d")          # donnée ou code non attribué
        for address in covered_function:
            category[address - region.base] = ord("f")
        fragments: list[tuple[int, int]] = []
        if sweep:
            base = region.base
            for instructions in decoder.linear_chunks(region):
                for instruction in instructions:
                    if instruction.is_illegal:
                        continue
                    start = instruction.address - base
                    if start < 0 or start + instruction.size > len(category):
                        continue
                    for index in range(start, start + instruction.size):
                        if category[index] == ord("d"):
                            category[index] = ord("c")
            # Fragments : suites d'octets `c` non vides, découpées par fonction.
            offset = 0
            while offset < len(category):
                if category[offset] != ord("c"):
                    offset += 1
                    continue
                end = offset
                while end < len(category) and category[end] == ord("c"):
                    end += 1
                if end - offset >= 4:
                    fragments.append((region.base + offset, end - offset))
                offset = end
        counts = {letter: category.count(ord(letter)) for letter in "fcdzu"}
        result["regions"][name] = {
            "size": len(category),
            "function_bytes": counts["f"],
            "fragment_bytes": counts["c"],
            "undecodable_bytes": counts["d"],
            "zero_bytes": counts["z"],
            "unwritten_bytes": counts["u"],
            "function_ratio": round(counts["f"] / len(category), 4),
        }
        result["fragments"][name] = fragments
    return result


def coverage_report(image: Image, explorer: Explorer, decoder: Decoder) -> dict[str, Any]:
    owned: dict[str, set[int]] = {}
    for address in explorer.owner:
        instruction = decoder._index.get(address)
        if instruction is None:
            continue
        covered = owned.setdefault(region_name(address), set())
        covered.update(range(address, address + instruction.size))
    regions: dict[str, Any] = {}
    for name, region in sorted(image.regions.items()):
        decoded = len(owned.get(name, set()))
        regions[name] = {
            "size": len(region.data),
            "decoded_bytes": decoded,
            "decoded_ratio": round(decoded / len(region.data), 4) if region.data else 0.0,
            "code_region": name in CODE_REGIONS,
        }
    illegal = [addr for function in explorer.functions.values() for addr in function.illegal]
    return {
        "functions": len(explorer.functions),
        "instructions": sum(len(f.instructions) for f in explorer.functions.values()),
        "decoded_bytes": sum(len(cells) for cells in owned.values()),
        "instruction_count": len(explorer.owner),
        "illegal_stops": len(illegal),
        "illegal_addresses": sorted(f"0x{a:08X}" for a in illegal)[:200],
        "regions": regions,
        "errors": explorer.errors[:50],
        "decoder": {"objdump_calls": decoder.calls, "size_conflicts": decoder.conflicts,
                    "linear_gaps": decoder.gaps},
    }


def write_disassembly(image: Image, explorer: Explorer, out: Path,
                      symbols: dict[int, str], fragments: dict[str, list[tuple[int, int]]],
                      decoder: Decoder) -> None:
    labels = dict(symbols)
    for address, function in explorer.functions.items():
        labels.setdefault(address, function.label)
    blocks = set()
    for function in explorer.functions.values():
        blocks.update(function.blocks)
    targets = set()
    for function in explorer.functions.values():
        targets.update(function.calls)
        targets.update(function.tail_calls)
    lines: list[str] = [
        "# Désassemblage produit par tools/op1dis.py",
        f"# source: {image.source}",
        f"# sha256: {image.source_sha256}",
        f"# fonctions: {len(explorer.functions)}",
        "",
    ]
    previous: int | None = None
    for address in sorted(explorer.functions):
        function = explorer.functions[address]
        if previous is not None and address - previous > 2:
            lines.append("")
        lines.append(f"; --- {function.label} (0x{address:08X}, {function.size} o, "
                     f"{len(function.instructions)} instructions) ---")
        if function.callers:
            callers = ", ".join(f"0x{a:08X}" for a in sorted(function.callers))
            lines.append(f";     appelée par: {callers}")
        for instruction in function.instructions:
            if instruction.address in blocks and instruction.address != address:
                lines.append(f"loc_{instruction.address:08X}:")
            if instruction.address in labels and instruction.address != address:
                lines.append(f"{labels[instruction.address]}:")
            comment = ""
            target = CALL_RE.match(instruction.text) or JUMP_RE.match(instruction.text)
            if target:
                value = int(target.group(1), 16)
                if value in labels:
                    comment = f"  ; -> {labels[value]}"
            elif instruction.text.startswith("IF") and COND_RE.match(instruction.text):
                value = int(COND_RE.match(instruction.text).group(2), 16)
                if value in labels:
                    comment = f"  ; -> {labels[value]}"
            raw = " ".join(f"{byte:02x}" for byte in instruction.raw)
            lines.append(f"\t0x{instruction.address:08X}: {raw}\t{instruction.text}{comment}")
        previous = function.end

    for name in sorted(fragments):
        for address, size in fragments[name]:
            if size < 4:
                continue
            lines.append("")
            lines.append(f"; --- fragment non rattaché ({name}) 0x{address:08X}, {size} o ---")
            lines.append(";     décodage linéaire : code reconnu par binutils, entrée non prouvée")
            for instruction in decoder.range(address, size):
                raw = " ".join(f"{byte:02x}" for byte in instruction.raw)
                lines.append(f"\t0x{instruction.address:08X}: {raw}\t{instruction.text}")
    (out / "disassembly.S").write_text("\n".join(lines) + "\n")


def write_instructions(explorer: Explorer, out: Path,
                       fragments: dict[str, list[tuple[int, int]]],
                       decoder: Decoder) -> None:
    """Vue machine lisible par tools/op1dec.py : en-tête par fonction puis instructions."""
    lines: list[str] = []
    for address in sorted(explorer.functions):
        function = explorer.functions[address]
        if not function.instructions:
            continue
        lines.append(f"@ 0x{address:08X} {function.label} {function.origin}")
        for instruction in function.instructions:
            lines.append(f"0x{instruction.address:08X} {instruction.size} {instruction.text}")
    for name in sorted(fragments):
        for address, size in fragments[name]:
            if size < 4:
                continue
            lines.append(f"@ 0x{address:08X} frag_{address:08X} fragment linéaire {name}")
            for instruction in decoder.range(address, size):
                lines.append(f"0x{instruction.address:08X} {instruction.size} {instruction.text}")
    (out / "instructions.txt").write_text("\n".join(lines) + "\n")


def main(argv: Iterable[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=["regions", "scan", "all"])
    parser.add_argument("ldr", type=Path)
    parser.add_argument("-o", "--out", type=Path, required=True)
    parser.add_argument("--objdump", default=None)
    parser.add_argument("--symbols", type=Path, default=None,
                        help="carte locale { \"0xADDR\": \"nom\" } (jamais versionnée)")
    parser.add_argument("--no-prologues", action="store_true",
                        help="désactive le filet des prologues LINK")
    parser.add_argument("--no-sweep", action="store_true",
                        help="désactive le balayage linéaire de classement")
    args = parser.parse_args(list(argv) if argv is not None else None)

    image = load_image(args.ldr)
    args.out.mkdir(parents=True, exist_ok=True)
    symbols = load_symbols(args.symbols) if args.symbols else {}

    if args.command in ("regions", "all"):
        manifest = write_regions(image, args.out)
        print(f"régions: {', '.join(sorted(manifest['regions']))} -> {args.out}")

    if args.command in ("scan", "all"):
        decoder = Decoder(image, find_objdump(args.objdump))
        prologues = [] if args.no_prologues else scan_link_prologues(image)
        explorer = Explorer(image, decoder, known_starts=prologues, symbols=symbols)
        if image.entry_point:
            explorer.seed(image.entry_point, "point d'entrée FINAL")
        for address in prologues:
            explorer.seed(address, "prologue LINK")
        for address in sorted(symbols):
            explorer.seed(address, "symbole local")
        explorer.run(progress=lambda done, total, calls:
                     print(f"  ... {done}/{total} graines, {calls} appels objdump", flush=True))

        functions = function_report(explorer)
        coverage = coverage_report(image, explorer, decoder)
        classification = classify(image, explorer, decoder, sweep=not args.no_sweep)
        coverage["classification"] = classification["regions"]
        (args.out / "functions.json").write_text(json.dumps(functions, indent=2) + "\n")
        (args.out / "coverage.json").write_text(json.dumps(coverage, indent=2) + "\n")
        write_disassembly(image, explorer, args.out, symbols,
                          classification["fragments"], decoder)
        write_instructions(explorer, args.out, classification["fragments"], decoder)
        decoder.close()
        print(f"fonctions: {coverage['functions']} | instructions: {coverage['instructions']} "
              f"| octets décodés: {coverage['decoded_bytes']} "
              f"| arrêts ILLEGAL: {coverage['illegal_stops']} "
              f"| appels objdump: {decoder.calls}")
        for name, region in coverage["classification"].items():
            print(f"  {name:8s} {region['size']:9d} o  fonctions={region['function_bytes']:8d} "
                  f"fragments={region['fragment_bytes']:7d} "
                  f"indécodable={region['undecodable_bytes']:6d} "
                  f"zéro={region['zero_bytes']:8d}")
        for error in coverage["errors"][:10]:
            print("  !", error)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
