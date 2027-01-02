#!/usr/bin/env python3
"""Décompilation assistée d'une image OP-1 BF52x : pseudo-C navigable.

Ce que fait cet outil, sans magie :

- il relit la carte de fonctions produite par `tools/op1dis.py`
  (`instructions.txt`, `functions.json`) ;
- il relève les expressions instruction par instruction à partir du
  désassemblage GNU binutils, avec un modèle explicite des registres Blackfin ;
- il reconstruit les appels, les sauts et les accès mémoire ;
- il écrit un C syntaxiquement valide (vérifiable par `gcc -fsyntax-only`)
  où chaque instruction non relevée reste un commentaire fidèle, compté dans
  le rapport : la couverture est donc mesurable, jamais supposée.

Le pseudo-C produit n'est pas destiné à être exécuté : il documente le
firmware. Aucun binaire n'est inclus ni reconstruit.

Exemple :
  python3 tools/op1dec.py firmware/op1-decomp -o firmware/op1-decomp/decompiled
"""

from __future__ import annotations

import argparse
import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable

REGISTERS = {
    "R0": "r0", "R1": "r1", "R2": "r2", "R3": "r3", "R4": "r4", "R5": "r5",
    "R6": "r6", "R7": "r7",
    "P0": "p0", "P1": "p1", "P2": "p2", "P3": "p3", "P4": "p4", "P5": "p5",
    "SP": "sp", "FP": "fp", "CC": "cc", "A0": "a0", "A1": "a1",
    "I0": "i0", "I1": "i1", "I2": "i2", "I3": "i3",
    "M0": "m0", "M1": "m1", "M2": "m2", "M3": "m3",
    "L0": "l0", "L1": "l1", "L2": "l2", "L3": "l3",
    "B0": "b0", "B1": "b1", "B2": "b2", "B3": "b3",
    "LC0": "lc0", "LC1": "lc1", "LT0": "lt0", "LT1": "lt1",
    "USP": "usp", "RETI": "reti", "RETX": "retx", "RETS": "rets", "REI": "rei",
    "EMUDAT": "emudat", "ASTAT": "astat", "LB0": "lb0", "LB1": "lb1",
    "A0.X": "a0x", "A0.W": "a0w", "A1.X": "a1x", "A1.W": "a1w",
}

DECLARATIONS = [
    ("uint32_t", ["r0", "r1", "r2", "r3", "r4", "r5", "r6", "r7"]),
    ("uint32_t", ["p0", "p1", "p2", "p3", "p4", "p5"]),
    ("uint32_t", ["fp", "sp", "a0", "a1"]),
    ("uint32_t", ["cc", "lc0", "lc1", "lt0", "lt1", "l0", "l1", "l2", "l3"]),
    ("uint32_t", ["b0", "b1", "b2", "b3"]),
    ("uint32_t", ["i0", "i1", "i2", "i3", "m0", "m1", "m2", "m3"]),
    ("uint32_t", ["usp", "reti", "retx", "rets", "rei", "emudat", "astat", "lb0", "lb1"]),
    ("uint32_t", ["a0x", "a0w", "a1x", "a1w"]),
]

COMMENT_RE = re.compile(r"/\*.*?\*/", re.S)
ADDRESS_RE = re.compile(r"0x0x([0-9a-f]+)", re.IGNORECASE)
IMMEDIATE = r"(?:-?0x[0-9a-f]+|-?\d+)"
SUFFIX_RE = re.compile(r"\s*\((?P<flag>X|Z|NS|S|M|V|CO|IU|T|RND|FU|ISS2|BP)\)\s*$",
                       re.IGNORECASE)


def strip_comments(text: str) -> str:
    return COMMENT_RE.sub("", text).strip()


def comment_safe(text: str) -> str:
    """Neutralise les délimiteurs de commentaire pour rester dans un /* ... */."""
    return text.replace("/*", "/ *").replace("*/", "* /")


def split_issues(text: str) -> list[str]:
    """Sépare les instructions multi-émises (`||`) sans casser les crochets."""
    parts: list[str] = []
    depth = 0
    current: list[str] = []
    index = 0
    while index < len(text):
        if text.startswith("||", index) and depth == 0:
            parts.append("".join(current))
            current = []
            index += 2
            continue
        char = text[index]
        if char in "([":
            depth += 1
        elif char in ")]":
            depth -= 1
        current.append(char)
        index += 1
    parts.append("".join(current))
    return [part.strip() for part in parts if part.strip()]


def clean(text: str) -> str:
    text = strip_comments(text)
    text = ADDRESS_RE.sub(lambda m: "0x" + m.group(1), text)
    text = re.sub(r"\s*\(BP\)\s*$", "", text, flags=re.IGNORECASE)  # prédiction de branche
    return text.strip().rstrip(";").strip()


REGISTER_NAMES = sorted(set(REGISTERS.values()), key=len, reverse=True)

C_KEYWORDS = {
    "auto", "break", "case", "char", "const", "continue", "default", "do", "double",
    "else", "enum", "extern", "float", "for", "goto", "if", "inline", "int", "long",
    "register", "restrict", "return", "short", "signed", "sizeof", "static", "struct",
    "switch", "typedef", "union", "unsigned", "void", "volatile", "while", "IO8", "IO16",
    "IO32", "uint32_t", "uintptr_t", "int8_t", "int16_t", "int32_t",
}


def identifier(name: str, fallback: str) -> str:
    """Nom C valide : lettres/chiffres/_, pas de mot-clé, pas de chiffre initial."""
    cleaned = re.sub(r"[^0-9A-Za-z_]", "_", name).strip("_")
    if not cleaned or cleaned[0].isdigit():
        return fallback
    if cleaned in C_KEYWORDS:
        return fallback
    return cleaned


def expand_registers(tokens: list[str]) -> list[str] | None:
    """`(R7:4, P5:3)` -> [r7, r6, r5, r4, p5, p4, p3] ; None si jeton inconnu."""
    names: list[str] = []
    for token in tokens:
        token = token.strip()
        if not token:
            continue
        match = re.fullmatch(r"([RP])(\d):(\d)", token, re.IGNORECASE)
        if match:
            family = match.group(1).upper()
            high, low = int(match.group(2)), int(match.group(3))
            if high < low:
                high, low = low, high
            for index in range(high, low - 1, -1):
                name = register(f"{family}{index}")
                if name is None:
                    return None
                names.append(name)
            continue
        name = register(token)
        if name is None:
            return None
        names.append(name)
    return names


def split_operands(text: str) -> list[str]:
    parts: list[str] = []
    depth = 0
    current: list[str] = []
    for char in text:
        if char in "([":
            depth += 1
        elif char in ")]":
            depth -= 1
        if char == "," and depth == 0:
            parts.append("".join(current).strip())
            current = []
            continue
        current.append(char)
    if current:
        parts.append("".join(current).strip())
    return parts


def register(token: str) -> str | None:
    token = token.strip().upper()
    return REGISTERS.get(token)


class Translator:
    """Traduit les opérandes Blackfin en expressions C lisibles."""

    def __init__(self, names: dict[int, str]):
        self.names = names

    # -- aides ------------------------------------------------------------- #
    def label(self, address: int) -> str:
        return self.names.get(address) or f"sub_{address:08X}"

    def memory(self, operand: str) -> str | None:
        """`[SP + 0xc]`, `W[P5 + 0x4]`, `B[FP -0x24]`, `[I1]` -> expression C."""
        match = re.match(r"^(?P<width>[WB])?\[(?P<body>.+)\]$", operand.strip(), re.IGNORECASE)
        if not match:
            return None
        width = (match.group("width") or "").upper()
        body = match.group("body").strip()
        modify = ""
        if body.endswith("++"):
            body, modify = body[:-2].strip(), "post"
        elif body.startswith("--"):
            body, modify = body[2:].strip(), "pre"
        address = self.address(body)
        if address is None:
            return None
        size = 1 if width == "B" else 2 if width == "W" else 4
        access = {1: "IO8", 2: "IO16", 4: "IO32"}[size]
        if modify:
            target = register(body)
            if not target:
                return None
            if modify == "pre":
                return f"{access}(({target} -= {size}, {target}))"
            return f"{access}(({target} += {size}, {target} - {size}))"
        return f"{access}(({address}))"

    def address(self, body: str) -> str | None:
        """Traduit une adresse mémoire Blackfin en expression C."""
        body = body.strip()
        if not body:
            return None
        name = register(body)
        if name:
            return name
        match = re.match(rf"^(\w+)\s*([+-])\s*({IMMEDIATE})$", body, re.IGNORECASE)
        if match:
            base = register(match.group(1))
            if base:
                value = self.number(match.group(3))
                if value is None:
                    return None
                if match.group(2) == "-":
                    value = -value
                return f"{base} {'+' if value >= 0 else '-'} {abs(value)}"
        match = re.match(r"^(\w+)\s*\+\s*(\w+)$", body)
        if match:
            base, index = register(match.group(1)), register(match.group(2))
            if base and index:
                return f"{base} + {index}"
        return None

    def number(self, token: str) -> int | None:
        token = token.strip()
        sign = 1
        if token.startswith("-"):
            sign = -1
            token = token[1:]
        try:
            return sign * (int(token, 0) if token.lower().startswith("0x") else int(token))
        except ValueError:
            return None

    def value(self, token: str) -> str | None:
        token = token.strip()
        suffix = SUFFIX_RE.search(token)
        token = SUFFIX_RE.sub("", token).strip()
        name = register(token)
        if name:
            return name
        # Sous-registre : R0.L / R0.H / P5.L.
        match = re.match(r"^(\w+)\.([LH])$", token, re.IGNORECASE)
        if match:
            base = register(match.group(1))
            if base:
                shift = 16 if match.group(2).upper() == "H" else 0
                if shift:
                    return f"(({base} >> 16) & 0xFFFF)"
                return f"({base} & 0xFFFF)"
        memory = self.memory(token)
        if memory:
            return memory
        if re.fullmatch(IMMEDIATE, token, re.IGNORECASE):
            value = self.number(token)
            if value is None:
                return None
            if suffix and suffix.group("flag").upper() == "X" and value & 0x8000:
                # (X) : extension de signe 16 bits.
                return f"(0x{value & 0xFFFF:04X}u - 0x10000u)"
            return f"0x{value & 0xFFFFFFFF:X}u"
        return None

    def expression(self, text: str) -> str | None:
        """Traduit une expression arithmétique simple, sinon None."""
        text = clean(text)
        if not text:
            return None
        # Opérateurs vidéo/DSP : hors périmètre, on ne devine pas.
        if re.search(r"\|[+-]\||[+-]+\|", text):
            return None
        # Découpe au dernier niveau sur l'opérateur principal.
        operators = sorted(
            ["ASHIFT", "LSHIFT", ">>>", "<<", "==", "!=", "<=", ">=", "<", ">",
             "+", "-", "&", "|", "^", "*"],
            key=len, reverse=True)
        depth = 0
        for index in range(len(text) - 1, -1, -1):
            char = text[index]
            if char in ")]":
                depth += 1
            elif char in "([":
                depth -= 1
            if depth != 0:
                continue
            for operator in operators:
                start = index - len(operator) + 1
                if start < 0 or text[start:index + 1] != operator:
                    continue
                if operator in "+-&|^*" and start > 0 and text[start - 1] in "eE":
                    continue
                if operator in ("+", "-") and (start == 0 or text[start - 1] in "(,=+-*/&|^<>!"):
                    continue  # signe unaire
                left = text[:start].strip()
                right = text[index + 1:].strip()
                if not left or not right:
                    continue
                left_value = self.expression(left)
                right_value = self.expression(right)
                if left_value is None or right_value is None:
                    return None
                if operator == "ASHIFT":
                    return f"((uint32_t)((int32_t)({left_value}) >> {right_value}))"
                if operator == "LSHIFT":
                    return f"({left_value} << {right_value})"
                if operator == ">>>":
                    return f"({left_value} >> {right_value})"   # logique : registres non signés
                return f"({left_value} {operator} {right_value})"
        # Négation / complément / parenthèses.
        if text.startswith("-") and len(text) > 1:
            inner = self.expression(text[1:])
            return f"(-{inner})" if inner else None
        if text.startswith("~") and len(text) > 1:
            inner = self.expression(text[1:])
            return f"(~{inner})" if inner else None
        if text.startswith("(") and text.endswith(")"):
            inner = self.expression(text[1:-1])
            return f"({inner})" if inner else None
        return self.value(text)


@dataclass
class Statement:
    text: str
    lifted: bool
    source: str
    kind: str = "code"   # code | note | todo


class FunctionLifter:
    def __init__(self, address: int, name: str, instructions: list[tuple[int, int, str]],
                 translator: Translator, callers: list[int], origin: str = ""):
        self.address = address
        self.name = name
        self.instructions = instructions
        self.translator = translator
        self.callers = callers
        self.origin = origin
        self.lifted = 0
        self.annotated = 0
        self.total = 0
        self.unsupported: dict[str, int] = {}
        self.calls: set[str] = set()
        self.used: set[str] = set()
        self.entries = {address for address, _, _ in instructions}
        self.low = min((address for address, _, _ in instructions), default=address)
        self.high = max((address + size for address, size, _ in instructions), default=address)

    # -- préparation -------------------------------------------------------- #
    def _merge_pairs(self) -> list[tuple[int, int, str]]:
        """Fusionne `Rx.L = a` suivi de `Rx.H = b` en une seule constante."""
        merged: list[tuple[int, int, str]] = []
        index = 0
        while index < len(self.instructions):
            address, size, text = self.instructions[index]
            match = re.match(r"^(\w+)\.([LH])\s*=\s*(0x[0-9a-f]+)$", clean(text), re.IGNORECASE)
            if match and index + 1 < len(self.instructions):
                nxt_address, nxt_size, nxt_text = self.instructions[index + 1]
                nxt = re.match(r"^(\w+)\.([LH])\s*=\s*(0x[0-9a-f]+)$", clean(nxt_text), re.IGNORECASE)
                if (nxt and nxt.group(1).upper() == match.group(1).upper()
                        and {match.group(2).upper(), nxt.group(2).upper()} == {"L", "H"}
                        and match.group(2).upper() == "L" and nxt.group(2).upper() == "H"
                        and nxt_address == address + size):
                    low = int(match.group(3), 16) & 0xFFFF
                    high = int(nxt.group(3), 16) & 0xFFFF
                    merged.append((address, size + nxt_size,
                                   f"{match.group(1)} = 0x{high << 16 | low:08x}"))
                    index += 2
                    continue
            merged.append((address, size, text))
            index += 1
        return merged

    # -- levée -------------------------------------------------------------- #
    def lift(self) -> list[str]:
        body: list[str] = []
        labels = self._labels()
        instructions = self._merge_pairs()
        for address, size, text in instructions:
            if address in labels:
                body.append(f"L_{address:08X}:")
            self.total += 1
            statements = self._lift_instruction(address, text)
            if any(statement.kind == "code" for statement in statements):
                self.lifted += 1
            elif any(statement.kind == "note" for statement in statements):
                self.annotated += 1
            else:
                mnemonic = clean(text).split()[0] if clean(text) else "?"
                self.unsupported[mnemonic] = self.unsupported.get(mnemonic, 0) + 1
            for statement in statements:
                if statement.lifted:
                    body.append("    " + statement.text)
                elif statement.kind == "note":
                    body.append(f"    /* {comment_safe(statement.source)} */")
                else:
                    body.append(f"    /* 0x{address:08X}: {comment_safe(statement.source)} */")
        return body

    def _labels(self) -> set[int]:
        """Cibles de saut internes : elles reçoivent une étiquette."""
        labels: set[int] = set()
        addresses = {address for address, _, _ in self.instructions}
        for address, _, text in self.instructions:
            for part in split_issues(clean(text)):
                match = re.search(r"\bJUMP(?:\.L|\.S)?\s+0x([0-9a-f]+)", part, re.IGNORECASE)
                if match:
                    target = int(match.group(1), 16)
                    if target in addresses:
                        labels.add(target)
        return labels

    def _lift_instruction(self, address: int, text: str) -> list[Statement]:
        statements: list[Statement] = []
        parts = split_issues(clean(text))
        for part in parts:
            statements.extend(self._lift_part(address, part))
        return statements

    def _note(self, source: str) -> Statement:
        return Statement("", False, source, kind="note")

    def _lift_part(self, address: int, part: str) -> list[Statement]:
        part = clean(part)
        if not part:
            return []
        translated = self._simple(address, part)
        if translated is None:
            return [Statement("", False, part, kind="todo")]
        for statement in translated:
            if statement.lifted:
                self._mark(statement.text)
        return translated

    def _mark(self, text: str) -> None:
        """Déclare tout registre cité dans une instruction C produite."""
        for name in REGISTER_NAMES:
            if name in self.used:
                continue
            if re.search(rf"\b{re.escape(name)}\b", text):
                self.used.add(name)

    # -- règles ------------------------------------------------------------- #
    def _simple(self, address: int, part: str) -> list[Statement] | None:
        translator = self.translator

        if part.upper().startswith("LINK "):
            frame = translator.number(part.split(None, 1)[1])
            if frame is None:
                return None   # LINK (P1) : taille de cadre dynamique, non relevé
            return [Statement(f"sp -= 0x{frame:X}u; fp = sp;", True,
                              f"{part}  /* cadre de {frame} octets */")]

        if part.upper() == "UNLINK":
            return [Statement("sp = fp; fp = IO32(sp); sp += 4u;", True, part)]

        if part.upper() in ("RTS", "RTI", "RETX", "RETI", "RETS", "RTX"):
            return [Statement("return;", True, part)]

        if re.match(r"^FLUSH(?:INV)?\[", part, re.IGNORECASE):
            return [self._note(f"{part}  /* invalidation de cache/flux */")]

        if part.upper() in ("NOP", "SSYNC", "CSYNC", "IDLE", "EMUEXCPT", "EXCPT"):
            return [self._note(part)]
        if part.upper().startswith("LSETUP"):
            match = re.match(r"^LSETUP\(([^)]*)\)\s*(LC0|LC1)\s*=\s*(\w+)$", part, re.IGNORECASE)
            if match:
                counter = match.group(2).lower()
                source_register = register(match.group(3))
                if source_register:
                    self.used.add(counter)
                    self.used.add(source_register)
                    return [Statement(f"{counter} = {source_register};", True,
                                      f"{part}  /* boucle matérielle */")]
            return [self._note(part)]

        if match := re.match(r"^\[--SP\]\s*=\s*(.+)$", part, re.IGNORECASE):
            return self._push(match.group(1), part)

        if match := re.match(r"^(.+?)\s*=\s*\[SP\+\+\]$", part):
            return self._pop(match.group(1), part)

        if match := re.match(r"^CC\s*=\s*(.+)$", part, re.IGNORECASE):
            if not re.match(r"!?BITTST", match.group(1).strip(), re.IGNORECASE):
                value = translator.expression(match.group(1))
                if value is not None:
                    self.used.add("cc")
                    return [Statement(f"cc = {value};", True, part)]

        if match := re.match(r"^IF\s+(.+?)\s+JUMP(?:\.L|\.S)?\s+0x([0-9a-f]+)$", part, re.IGNORECASE):
            condition = match.group(1).strip()
            target = int(match.group(2), 16)
            if target not in self.entries:
                return [self._note(f"{part}  /* cible hors flux exploré */")]
            self.used.add("cc")
            if condition.upper() in ("CC", "!CC"):
                expression = "cc" if condition.upper() == "CC" else "!cc"
            else:
                expression = translator.expression(condition)
                if expression is None:
                    return None
            return [Statement(f"if ({expression}) goto L_{target:08X};", True, part)]

        if match := re.match(r"^CALL(?:\.L|\.S)?\s+0x([0-9a-f]+)$", part, re.IGNORECASE):
            target = int(match.group(1), 16)
            label = translator.label(target)
            self.calls.add(label)
            return [Statement(f"{label}();", True, part)]

        if match := re.match(r"^CALL\s+\((\w+)\)$", part, re.IGNORECASE):
            pointer = register(match.group(1))
            if pointer:
                return [Statement(f"((void (*)(void))(uintptr_t){pointer})();", True, part)]
            return None

        if match := re.match(r"^JUMP(?:\.L|\.S)?\s+0x([0-9a-f]+)$", part, re.IGNORECASE):
            target = int(match.group(1), 16)
            if target in self.entries:
                return [Statement(f"goto L_{target:08X};", True, part)]
            label = translator.label(target)
            self.calls.add(label)
            return [Statement(f"{label}();  /* saut de queue */", True, part)]

        # Incréments de pointeur et affectations composées.
        if match := re.match(r"^(\w+)\s*(\+=|-=)\s*(-?0x[0-9a-f]+|-?\d+)$", part, re.IGNORECASE):
            target = register(match.group(1))
            if target:
                value = translator.number(match.group(3))
                if value is None:
                    return None
                operator = "+=" if match.group(2) == "+=" else "-="
                self.used.add(target)
                return [Statement(f"{target} {operator} 0x{abs(value):X}u;", True, part)]
        if match := re.match(r"^(\w+)\s*(<<=|>>>=|>>=|&=|\|=|\^=|\*=|/=)\s*(.+)$", part, re.IGNORECASE):
            target = register(match.group(1))
            if target:
                value = translator.expression(match.group(3))
                if value is None:
                    return None
                self.used.add(target)
                operator = ">>=" if match.group(2) == ">>>=" else match.group(2)
                return [Statement(f"{target} {operator} {value};", True, part)]
        if match := re.match(r"^(\w+)\s*(\+\+|--)$", part):
            target = register(match.group(1))
            if target:
                self.used.add(target)
                return [Statement(f"{target}{match.group(2)};", True, part)]

        if match := re.match(r"^(\w+)\s*=\s*(\w+)\.([BH])\s*\(([ZX])\)$", part, re.IGNORECASE):
            target = register(match.group(1))
            source = register(match.group(2))
            if target and source:
                shift = 8 if match.group(3).upper() == "H" else 0
                width = 16 if match.group(3).upper() == "H" else 8
                mask = 0xFF if width == 8 else 0xFFFF
                extracted = f"(({source} >> {shift}) & 0x{mask:X}u)"
                if match.group(4).upper() == "X":
                    extracted = f"((uint32_t)(int32_t)(int{width}_t){extracted})"
                self.used.add(target)
                self.used.add(source)
                return [Statement(f"{target} = {extracted};", True, part)]

        # Bits : BITTST / BITSET / BITCLR / BITTGL
        if match := re.match(r"^CC\s*=\s*(!?)BITTST\s*\((\w+)\s*,\s*(0x[0-9a-f]+|\d+)\)$",
                             part, re.IGNORECASE):
            source = register(match.group(2))
            bit = translator.number(match.group(3))
            if source and bit is not None:
                self.used.update({"cc", source})
                test = f"(({source} >> {bit}) & 1u)"
                return [Statement(f"cc = {'!' if match.group(1) else ''}{test};", True, part)]
        if match := re.match(r"^(BITSET|BITCLR|BITTGL)\s*\((\w+)\s*,\s*(0x[0-9a-f]+|\d+)\)$",
                             part, re.IGNORECASE):
            source = register(match.group(2))
            bit = translator.number(match.group(3))
            if source and bit is not None:
                self.used.add(source)
                if match.group(1).upper() == "BITSET":
                    code = f"{source} |= (1u << {bit});"
                elif match.group(1).upper() == "BITCLR":
                    code = f"{source} &= ~(1u << {bit});"
                else:
                    code = f"{source} ^= (1u << {bit});"
                return [Statement(code, True, part)]

        # Déplacement conditionnel : IF <cond> Rx = ...
        if match := re.match(r"^IF\s+(.+?)\s+(\w+)\s*=\s*(.+)$", part, re.IGNORECASE):
            condition = match.group(1).strip()
            target = register(match.group(2))
            value = translator.expression(match.group(3))
            if target and value is not None:
                if condition.upper() in ("CC", "!CC"):
                    expression = "cc" if condition.upper() == "CC" else "!cc"
                else:
                    expression = translator.expression(condition)
                if expression is not None:
                    self.used.update({target, "cc"})
                    return [Statement(f"if ({expression}) {target} = {value};", True, part)]

        # CLI / STI : barrières d'interruption
        if match := re.match(r"^(CLI|STI)\s+(\w+)$", part, re.IGNORECASE):
            source = register(match.group(2))
            if source:
                self.used.add(source)
                return [self._note(f"{part}  /* barrière d'interruption */")]

        # Saut indirect
        if match := re.match(r"^(JUMP|CALL)\s*\((\w+)\)$", part, re.IGNORECASE):
            pointer = register(match.group(2))
            if pointer:
                self.used.add(pointer)
                if match.group(1).upper() == "CALL":
                    return [Statement(f"((void (*)(void))(uintptr_t){pointer})();", True, part)]
                return [self._note(f"{part}  /* saut indirect, cible non résolue */")]

        # Affectation générale `gauche = droite`.
        if "=" in part:
            left, right = part.split("=", 1)
            left = left.strip()
            right = right.strip()
            store = self._store(address, left)
            if store is not None:
                value = translator.expression(right)
                if value is None:
                    return None
                return [Statement(f"{store} = {value};", True, part)]
            sub = re.match(r"^(\w+)\.([LH])$", left, re.IGNORECASE)
            target = register(sub.group(1)) if sub else self._target(left)
            if target is not None:
                value = translator.expression(right)
                if value is None:
                    return None
                self.used.add(target)
                if sub and sub.group(2).upper() == "L":
                    return [Statement(
                        f"{target} = ({target} & 0xFFFF0000u) | ({value} & 0xFFFFu);", True, part)]
                if sub and sub.group(2).upper() == "H":
                    return [Statement(
                        f"{target} = ({target} & 0x0000FFFFu) | (({value} & 0xFFFFu) << 16);", True, part)]
                return [Statement(f"{target} = {value};", True, part)]
            return None

        # Incréments de pointeur et affectations composées.
        return None

    def _target(self, left: str) -> str | None:
        return register(left)

    def _store(self, address: int, left: str) -> str | None:
        memory = self.translator.memory(left)
        return memory

    def _push(self, registers: str, part: str) -> list[Statement]:
        names = expand_registers(split_operands(registers.strip("()")))
        if not names:
            return []
        count = len(names)
        statements = [Statement(f"sp -= 0x{4 * count:X}u;", True, part)]
        for index, name in enumerate(names):
            statements.append(Statement(f"IO32(sp + 0x{4 * index:X}u) = {name};", True, part))
            self.used.add(name)
        return statements

    def _pop(self, registers: str, part: str) -> list[Statement]:
        names = expand_registers(split_operands(registers.strip("()")))
        if not names:
            return []
        statements = []
        for index, name in enumerate(reversed(names)):
            statements.append(Statement(f"{name} = IO32(sp + 0x{4 * index:X}u);", True, part))
            self.used.add(name)
        statements.append(Statement(f"sp += 0x{4 * len(names):X}u;", True, part))
        return statements

    # -- sortie ------------------------------------------------------------- #
    def render(self) -> list[str]:
        body = self.lift()
        names = sorted(self.used)
        lines: list[str] = []
        callers = ", ".join(f"0x{caller:08X}" for caller in self.callers[:8])
        lines.append("")
        lines.append(f"/* 0x{self.address:08X} {self.name} — {self.total} instructions, "
                     f"{self.lifted} relevées + {self.annotated} annotées "
                     f"({self.percent:.0f} % de code émis)"
                     + (f", origine: {self.origin}" if self.origin else "") + " */")
        if callers:
            lines.append(f"/* appelants: {callers} */")
        lines.append(f"static void {self.name}(void)")
        lines.append("{")
        if not names:
            names = []
        for type_name, group in DECLARATIONS:
            present = [name for name in group if name in self.used]
            if present:
                lines.append(f"    {type_name} " + ", ".join(present) + ";")
        if body:
            lines.extend(body)
        else:
            lines.append("    /* fonction vide : aucune instruction relevée */")
        lines.append("}")
        return lines

    @property
    def percent(self) -> float:
        return 100.0 * self.lifted / self.total if self.total else 0.0


def parse_instructions(path: Path) -> dict[int, dict]:
    """Relit `instructions.txt` : en-têtes `@ adresse nom origine` puis instructions."""
    functions: dict[int, dict] = {}
    current: dict | None = None
    for line in path.read_text(errors="replace").splitlines():
        if not line.strip():
            continue
        if line.startswith("@ "):
            fields = line.split(" ", 3)
            address = fields[1]
            name = fields[2] if len(fields) > 2 else ""
            origin = fields[3].strip() if len(fields) > 3 else ""
            current = {"address": int(address, 16), "name": name,
                       "origin": origin, "instructions": []}
            functions[current["address"]] = current
            continue
        if current is None:
            continue
        fields = line.split(" ", 2)
        if len(fields) < 3:
            continue
        current["instructions"].append((int(fields[0], 16), int(fields[1]), fields[2]))
    return functions


PREAMBLE = """/* Pseudo-C produit par tools/op1dec.py — OP-1 original (ADSP-BF524C2).
 *
 * Ce fichier documente le firmware étudié : il n'est pas destiné à être
 * exécuté. Les déclarations ci-dessous ne servent qu'à rendre le texte
 * vérifiable par un compilateur C (`gcc -fsyntax-only`).
 *
 *   image    : {source}
 *   sha256   : {sha256}
 *   fonctions: {functions}
 */

typedef unsigned int uint32_t;
typedef unsigned long uintptr_t;
typedef signed char int8_t;
typedef short int16_t;
typedef int int32_t;

#define IO8(a)  (*(volatile unsigned char *)(uintptr_t)(a))
#define IO16(a) (*(volatile unsigned short *)(uintptr_t)(a))
#define IO32(a) (*(volatile uint32_t *)(uintptr_t)(a))
"""


def main(argv: Iterable[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("work", type=Path, help="dossier produit par tools/op1dis.py")
    parser.add_argument("-o", "--out", type=Path, default=None,
                        help="dossier des fichiers C (défaut: <work>/decompiled)")
    parser.add_argument("--page", type=int, default=0x10000,
                        help="regroupement des fonctions par page d'adresses")
    args = parser.parse_args(list(argv) if argv is not None else None)

    work = args.work
    out = args.out or (work / "decompiled")
    out.mkdir(parents=True, exist_ok=True)
    functions = parse_instructions(work / "instructions.txt")
    regions = json.loads((work / "regions.json").read_text())
    functions_meta = json.loads((work / "functions.json").read_text())

    callers: dict[int, list[int]] = {}
    for entry in functions_meta["functions"]:
        address = int(entry["address"], 16)
        callers[address] = [int(caller, 16) for caller in entry["callers"]]

    names: dict[int, str] = {}
    taken: set[str] = set()
    for address in sorted(functions):
        wanted = functions[address]["name"] or f"sub_{address:08X}"
        candidate = identifier(wanted, f"sub_{address:08X}")
        if candidate in taken:
            candidate = f"{candidate}_{address:08X}"
        taken.add(candidate)
        names[address] = candidate
    translator = Translator(names)

    pages: dict[int, list[str]] = {}
    page_externs: dict[int, set[str]] = {}
    page_defined: dict[int, set[str]] = {}
    stats = {"functions": 0, "instructions": 0, "lifted": 0, "annotated": 0,
             "unsupported": {}, "partial": []}
    for address in sorted(functions):
        meta = functions[address]
        name = names[address]
        lifter = FunctionLifter(address, name, meta["instructions"], translator,
                                callers.get(address, []), meta["origin"])
        page = address // args.page
        pages.setdefault(page, []).extend(lifter.render())
        page_externs.setdefault(page, set()).update(lifter.calls)
        page_defined.setdefault(page, set()).add(name)
        stats["functions"] += 1
        stats["instructions"] += lifter.total
        stats["lifted"] += lifter.lifted
        stats["annotated"] += lifter.annotated
        for mnemonic, count in lifter.unsupported.items():
            stats["unsupported"][mnemonic] = stats["unsupported"].get(mnemonic, 0) + count
        if lifter.percent < 99.0:
            stats["partial"].append({"address": f"0x{address:08X}", "name": name,
                                     "percent": round(lifter.percent, 1),
                                     "unsupported": lifter.unsupported})

    preamble = PREAMBLE.format(source=regions["source"], sha256=regions["source_sha256"],
                              functions=stats["functions"])
    written: list[str] = []
    for page in sorted(pages):
        defined = sorted(page_defined.get(page, set()))
        externs = sorted(page_externs.get(page, set()) - page_defined.get(page, set()))
        prototypes = ([f"static void {name}(void);" for name in defined]
                      + [f"void {name}(void);   /* hors page : appel sortant */" for name in externs])
        path = out / f"page_{page:04X}.c"
        body = "\n".join(pages[page])
        text = preamble + "\n" + ("\n".join(prototypes) + "\n\n" if prototypes else "") + body + "\n"
        path.write_text(text)
        written.append(path.name)

    stats["lifted_percent"] = round(100.0 * stats["lifted"] / stats["instructions"], 2) \
        if stats["instructions"] else 0.0
    stats["annotated_percent"] = round(100.0 * stats["annotated"] / stats["instructions"], 2) \
        if stats["instructions"] else 0.0
    stats["covered_percent"] = round(
        100.0 * (stats["lifted"] + stats["annotated"]) / stats["instructions"], 2) \
        if stats["instructions"] else 0.0
    stats["pages"] = written
    (work / "decompile.json").write_text(json.dumps(stats, indent=2) + "\n")
    print(f"fonctions: {stats['functions']} | instructions: {stats['instructions']} | "
          f"relevées: {stats['lifted']} ({stats['lifted_percent']}%) | "
          f"annotées: {stats['annotated']} | couverture: {stats['covered_percent']}% | "
          f"fichiers: {len(written)}")
    top = sorted(stats["unsupported"].items(), key=lambda item: -item[1])[:12]
    for mnemonic, count in top:
        print(f"  non levé: {mnemonic:12s} {count}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
