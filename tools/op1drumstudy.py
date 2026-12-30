"""Étude des kits de batterie de l'OP-1 : où chaque son est placé dans le fichier.

Lecture seule. On ne sort aucun son : on lit les positions des tranches dans le patch
(`start` / `end`, en trames 12.12), on mesure chaque tranche dans le SSND (niveau, durée,
centre spectral) et on en tire une famille grossière (grave / caisse / charleston / …).

Ce que ça répond : sur un kit donné, quel pad porte quoi — et donc où poser les frappes
d'un séquenceur au lieu de le supposer.

    python3 -m tools.op1drumstudy patches/PERCU --markdown rapport.md
    python3 -m tools.op1drumstudy --self-test

Aucune écriture dans les fichiers lus, aucun envoi vers l'appareil.
"""
from __future__ import annotations

import argparse
import json
import math
import struct
import sys

try:                                   # numpy seulement pour aller vite sur 163 kits
    import numpy as _np
except Exception:                      # pragma: no cover - repli sans dépendance
    _np = None
from dataclasses import dataclass, field
from pathlib import Path

PADS = 24
FRAME_SHIFT = 12                     # positions du patch : trames en 12.12
MAX_FILE = 64 << 20                  # borne de lecture, comme l'inspecteur
MAX_JSON = 256 << 10


def _rate(raw: bytes) -> int:
    """Taux d'échantillonnage AIFF : flottant 80 bits big-endian."""
    if len(raw) < 10:
        return 0
    exp = struct.unpack(">H", raw[:2])[0]
    mant = int.from_bytes(raw[2:10], "big")
    if exp == 0 or mant == 0:
        return 0
    return int(round(mant / 2 ** 63 * 2 ** (exp - 16383)))


@dataclass
class Slot:
    pad: int
    start: int                       # trames
    end: int
    frames: int

    def as_dict(self) -> dict:
        return {"pad": self.pad + 1, "start": self.start, "end": self.end, "frames": self.frames}


@dataclass
class Patch:
    path: str
    name: str = ""
    kind: str = ""
    octave: int = 0
    channels: int = 0
    rate: int = 0
    bits: int = 0
    frames: int = 0
    slots: list[Slot] = field(default_factory=list)
    audio: bytes = b""

    def distinct(self) -> list[Slot]:
        """Tranches réellement différentes : les kits remplissent souvent les pads libres
        en pointant plusieurs pads sur le même son."""
        seen: set[tuple[int, int]] = set()
        out: list[Slot] = []
        for slot in self.slots:
            key = (slot.start, slot.end)
            if slot.frames <= 0 or key in seen:
                continue
            seen.add(key)
            out.append(slot)
        return out


def _chunks(raw: bytes):
    if len(raw) < 12 or raw[:4] != b"FORM":
        return
    pos = 12
    while pos + 8 <= len(raw):
        tag = raw[pos:pos + 4]
        size = struct.unpack(">I", raw[pos + 4:pos + 8])[0]
        body = raw[pos + 8:pos + 8 + size]
        if len(body) < size:
            return
        yield tag, body
        pos += 8 + size + (size & 1)


def read_patch(path: Path) -> Patch | None:
    """Lit un patch AIFF/AIFC de l'OP-1 et ses positions de tranches. None si ce n'est pas un kit."""
    try:
        with path.open("rb") as handle:
            raw = handle.read(MAX_FILE)
    except OSError:
        return None
    if len(raw) < 12 or raw[:4] != b"FORM":
        return None
    patch = Patch(path=str(path))
    appl = None
    ssnd_offset = 0
    ssnd_seen = False
    for tag, body in _chunks(raw):
        if tag == b"COMM" and len(body) >= 18:
            patch.channels, patch.frames, patch.bits = struct.unpack(">HIH", body[:8])
            patch.rate = _rate(body[8:18])
        elif tag == b"APPL" and body[:4] == b"op-1" and len(body) <= MAX_JSON:
            try:
                appl = json.loads(body[4:].decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError):
                return None
        elif tag == b"SSND" and len(body) >= 8:
            ssnd_seen = True
            ssnd_offset = struct.unpack(">I", body[:4])[0]
            patch.audio = body[8 + ssnd_offset:]
    if not isinstance(appl, dict) or appl.get("type") != "drum":
        return None
    if not ssnd_seen:
        return None                       # pas de bloc audio : fichier tronqué, on ne mesure rien
    patch.name = str(appl.get("name", path.stem))
    patch.kind = str(appl.get("type"))
    patch.octave = int(appl.get("octave", 0) or 0)
    starts = appl.get("start") or []
    ends = appl.get("end") or []
    for pad in range(min(PADS, len(starts), len(ends))):
        start = int(starts[pad]) >> FRAME_SHIFT
        end = int(ends[pad]) >> FRAME_SHIFT
        patch.slots.append(Slot(pad=pad, start=start, end=end, frames=max(0, end - start)))
    return patch


def pad_features(patch: Patch, slot: Slot) -> dict:
    """Niveau et couleur d'une tranche, en unités brutes et en dBFS."""
    width = max(1, patch.channels) * max(1, patch.bits // 8)
    begin = slot.start * width
    end = min(len(patch.audio), slot.end * width)
    data = patch.audio[begin:end]
    if width != 2 or not data:
        return {"peak": 0.0, "rms": 0.0, "dbfs": -96.0, "centroid": 0.0, "low": 0.0, "high": 0.0, "ms": 0.0}
    count = len(data) // 2
    samples = struct.unpack(f">{count}h", data[:count * 2])
    if patch.channels > 1:
        samples = samples[::patch.channels]
    if _np is not None and samples:
        mono = _np.frombuffer(data[:count * 2], dtype=">i2").astype(_np.float64)
        if patch.channels > 1:
            mono = mono[:: patch.channels]
        peak = float(_np.max(_np.abs(mono))) / 32768 if mono.size else 0.0
        rms = float(_np.sqrt(_np.mean(mono * mono))) / 32768 if mono.size else 0.0
    else:
        peak = max((abs(v) for v in samples), default=0) / 32768
        rms = math.sqrt(sum(v * v for v in samples) / len(samples)) / 32768 if samples else 0.0
    rate = patch.rate or 44100
    centroid, low, high = 0.0, 0.0, 0.0
    if len(samples) >= 64:
        centroid, low, high = _spectrum(samples, rate)
    dominant = _dominant_hz(samples, rate)
    return {
        "peak": round(peak, 5),
        "rms": round(rms, 6),
        "dbfs": round(20 * math.log10(rms) if rms > 0 else -96.0, 2),
        "centroid": round(centroid, 1),
        "dominant": dominant,
        "low": round(low, 4),
        "high": round(high, 4),
        "ms": round(len(samples) / rate * 1000, 1),
    }


def _dominant_hz(samples, rate: int) -> int:
    """Fréquence du pic spectral, continu retiré : c'est elle qui dit « grave » sans se
    tromper de bande. Sous 40 Hz on renvoie 0."""
    if _np is not None and samples:
        mono = _np.asarray(samples, dtype=_np.float64) / 32768
        if mono.size < 64:
            return 0
        mono = mono - mono.mean()
        if mono.size > 16384:
            mono = mono[:16384]
        power = _np.abs(_np.fft.rfft(mono * _np.hanning(mono.size)))
        freqs = _np.fft.rfftfreq(mono.size, 1.0 / rate)
        band = freqs >= 40
        if not band.any():
            return 0
        return int(round(float(freqs[band][int(_np.argmax(power[band]))])))
    return 0


def _spectrum(samples, rate: int) -> tuple[float, float, float]:
    """Centre spectral et parts d'énergie sous 150 Hz / au-dessus de 6 kHz.

    Goertzel sur 64 bandes log + deux bandes larges : pas de dépendance, et assez fin pour
    séparer un kick d'un charleston.
    """
    if _np is not None:
        return _spectrum_numpy(samples, rate)
    step = max(1, len(samples) // 4096)
    points = samples[::step]
    window = len(points)
    total = 0.0
    weighted = 0.0
    low = high = 0.0
    bands = 64
    for band in range(bands):
        freq = 30.0 * (2 ** (band / bands * 9.0))          # 30 Hz à ~15 kHz
        if freq > rate / 2:
            break
        coeff = 2 * math.cos(2 * math.pi * freq / rate)
        s1 = s2 = 0.0
        for value in points:
            s1, s2 = coeff * s1 - s2 + value / 32768, s1
        power = s1 * s1 + s2 * s2 - coeff * s1 * s2
        power = max(0.0, power) / window
        total += power
        weighted += power * freq
        if freq < 150:
            low += power
        elif freq > 6000:
            high += power
    if total <= 0:
        return 0.0, 0.0, 0.0
    return weighted / total, low / total, high / total


def _spectrum_numpy(samples, rate: int) -> tuple[float, float, float]:
    """Centre spectral et parts d'énergie sous 150 Hz / au-dessus de 6 kHz.

    Les énergies sont d'abord regroupées en bandes de tiers d'octave : additionner des milliers
    de bins hautes fréquences contre un seul bin de kick donnerait un centre spectral faux — un
    kick mesuré à 7 kHz. Une bande = une voix, et le centre redevient celui qu'on entend.
    """
    mono = _np.asarray(samples, dtype=_np.float64) / 32768
    if mono.size < 64:
        return 0.0, 0.0, 0.0
    mono = mono - mono.mean()          # un décalage continu (mesuré jusqu'à 1 200/32 768) écrase tout
    if mono.size > 16384:
        mono = mono[:16384]
    power = _np.abs(_np.fft.rfft(mono * _np.hanning(mono.size))) ** 2
    freqs = _np.fft.rfftfreq(mono.size, 1.0 / rate)
    # bandes de tiers d'octave, 40 Hz .. 16 kHz
    edges = 40.0 * (2 ** (_np.arange(0, 27) / 3.0))
    centers, energies = [], []
    for index in range(len(edges) - 1):
        low_edge, high_edge = edges[index], edges[index + 1]
        if low_edge >= rate / 2:
            break
        selected = (freqs >= low_edge) & (freqs < high_edge)
        if not selected.any():
            continue
        centers.append((low_edge + high_edge) / 2)
        energies.append(float(power[selected].sum()))
    total = sum(energies)
    if total <= 0:
        return 0.0, 0.0, 0.0
    centroid = sum(center * energy for center, energy in zip(centers, energies)) / total
    low = sum(energy for center, energy in zip(centers, energies) if center < 150) / total
    high = sum(energy for center, energy in zip(centers, energies) if center > 6000) / total
    return centroid, low, high


def classify(features: dict) -> str:
    """Famille grossière, à partir des mesures seulement. Volontairement prudent : « perc »
    quand rien ne tranche, jamais un nom de son précis sans preuve."""
    if features["peak"] < 0.004 or features["dbfs"] < -60:
        return "silence"
    dominant, high, ms = features.get("dominant", 0), features["high"], features["ms"]
    if dominant and dominant < 150:
        return "grave"
    if dominant and dominant < 500:
        return "grave-médium"
    if dominant and dominant > 6000:
        return "aigu long" if ms > 400 else "aigu court"
    if dominant and dominant > 2500:
        return "aigu long" if ms > 400 else "aigu court"
    if high > 0.15:
        return "médium bruité"
    return "perc"


def study(paths: list[Path]) -> dict:
    kits = []
    by_pad: dict[int, dict[str, int]] = {pad: {} for pad in range(PADS)}
    for path in paths:
        patch = read_patch(path)
        if patch is None:
            continue
        slots = []
        for slot in patch.distinct():
            features = pad_features(patch, slot)
            label = classify(features)
            slot_dict = slot.as_dict()
            slot_dict.update({"family": label, **features})
            slots.append(slot_dict)
            counts = by_pad[slot.pad]
            counts[label] = counts.get(label, 0) + 1
        kits.append({
            "file": path.name,
            "name": patch.name,
            "octave": patch.octave,
            "distinct": len(slots),
            "filled_up_to": max((s["pad"] for s in slots), default=0),
            "slots": slots,
        })
    return {"kits": kits, "by_pad": {str(pad + 1): by_pad[pad] for pad in range(PADS)}}


def majority(by_pad: dict[str, dict[str, int]], pad: int) -> tuple[str, int]:
    counts = by_pad.get(str(pad), {})
    if not counts:
        return ("—", 0)
    label = max(counts, key=lambda key: counts[key])
    return (label, counts[label])


def placement_stats(report: dict) -> dict:
    """Où tombent, dans chaque kit, le son le plus grave, le plus aigu, le plus court, le plus long.
    Comparaison interne au kit : elle ne dépend d'aucun seuil absolu."""
    stats = {"grave": {}, "aigu": {}, "court": {}, "long": {}}
    counted = 0
    for kit in report["kits"]:
        slots = [slot for slot in kit["slots"] if slot["family"] != "silence"]
        if len(slots) < 3:
            continue
        counted += 1
        picks = {
            "grave": min(slots, key=lambda slot: slot["centroid"]),
            "aigu": max(slots, key=lambda slot: slot["centroid"]),
            "court": min(slots, key=lambda slot: slot["ms"]),
            "long": max(slots, key=lambda slot: slot["ms"]),
        }
        for key, slot in picks.items():
            pad = str(slot["pad"])
            stats[key][pad] = stats[key].get(pad, 0) + 1
    return {"kits": counted, "pads": stats}


def summary(report: dict) -> dict:
    """Chiffres de tête : kits, tranches, tranches par kit, pads remplis."""
    kits = report["kits"]
    per_kit = [kit["distinct"] for kit in kits] or [0]
    filled = [kit["filled_up_to"] for kit in kits] or [0]
    return {
        "kits": len(kits),
        "slices": sum(per_kit),
        "per_kit_median": sorted(per_kit)[len(per_kit) // 2],
        "per_kit_max": max(per_kit),
        "filled_24": sum(1 for value in filled if value >= PADS),
    }


def markdown(report: dict, detail: int = 3) -> str:
    kits = report["kits"]
    stats = placement_stats(report)
    head = summary(report)
    lines = ["# Étude des kits de batterie : où sont les sons", ""]
    lines.append(f"**{head['kits']} kits** lus, **{head['slices']} tranches distinctes** — "
                 f"médiane **{head['per_kit_median']}** sons par kit, maximum {head['per_kit_max']} ; "
                 f"**{head['filled_24']}** kits remplissent les 24 pads.")
    lines.append("")
    lines.append("## Ce que dit le fichier")
    lines.append("")
    lines.append("Un patch de batterie de l'OP-1 est un AIFF/AIFC. Son bloc `APPL`, de signature `op-1`, porte un "
                 "JSON : `type` = `drum`, `octave`, et des tables de 24 valeurs — `start`, `end`, `pitch`, "
                 "`playmode`, `reverse`, `volume`. `start` et `end` sont des **positions en trames en fixe 12.12** : "
                 "diviser par 4096 donne la trame dans le SSND. Un pad sans son a `end` = `start`, ou pointe sur "
                 "la tranche d'un autre pad ; d'où le comptage des tranches **distinctes**.")
    lines.append("")
    lines.append("## Où tombent les extrêmes, kit par kit")
    lines.append("")
    lines.append(f"Comparaison interne à chaque kit ({stats['kits']} kits comparables) : on demande au kit quel est "
                 "son son le plus grave, le plus aigu, le plus court, le plus long, et on note le pad. Aucun seuil "
                 "absolu n'entre ici, donc aucun réglage de l'outil ne peut fabriquer le résultat.")
    lines.append("")
    lines.append("| Le son… | pad le plus souvent | kits | ensuite |")
    lines.append("|---|---|---|---|")
    for key, label in (("grave", "le plus grave"), ("aigu", "le plus aigu"),
                       ("court", "le plus court"), ("long", "le plus long")):
        counts = sorted(stats["pads"][key].items(), key=lambda item: -item[1])
        if not counts:
            continue
        first_pad, first_count = counts[0]
        rest = ", ".join(f"pad {pad} ({count})" for pad, count in counts[1:4])
        lines.append(f"| {label} | **pad {first_pad}** | {first_count} | {rest} |")
    lines.append("")
    lines.append("## Ce que ça change pour le séquenceur")
    lines.append("")
    grave_counts = sorted(stats["pads"]["grave"].items(), key=lambda item: -item[1])
    aigu_counts = sorted(stats["pads"]["aigu"].items(), key=lambda item: -item[1])
    if grave_counts and aigu_counts:
        total = stats["kits"]
        grave_pad, grave_hits = grave_counts[0]
        second = grave_counts[1] if len(grave_counts) > 1 else ("—", 0)
        aigu_pad, aigu_hits = aigu_counts[0]
        lines.append(f"Aucune place n'est universelle : sur {total} kits comparables, le son le plus grave est "
                     f"sur le **pad {grave_pad}** dans {grave_hits} kits, sur le pad {second[0]} dans {second[1]} — "
                     f"et le plus aigu tombe sur le **pad {aigu_pad}** dans {aigu_hits} seulement. Un séquenceur ne "
                     "peut donc pas viser des pads fixes et tomber juste : il lui faut la disposition du kit "
                     "(STOCK / PACKED dans le plugin `rythmes`) plus un écart, et la mesure dit lequel choisir.")
        lines.append("")
    if detail:
        lines.append(f"## Le détail de {detail} kits")
        lines.append("")
        lines.append("Chaque ligne est une tranche distincte du kit, mesurée dans le SSND, continu retiré. "
                     "La famille est une lecture de la **fréquence dominante** (< 150 Hz : grave ; 150-500 : "
                     "grave-médium ; > 2 500 : aigu), pas une identification d'instrument : un kick se cherche "
                     "dans les lignes graves, une cymbale dans les aiguës.")
        lines.append("")
        for kit in kits[:detail]:
            lines.append(f"### {kit['name']} — {kit['distinct']} sons, dernier pad rempli : {kit['filled_up_to']}")
            lines.append("")
            lines.append("| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |")
            lines.append("|---|---|---|---|---|---|---|---|")
            for slot in kit["slots"]:
                lines.append(f"| {slot['pad']} | {slot['family']} | {slot.get('dominant', 0)} Hz | "
                             f"{slot['centroid']} Hz | {round(slot['low'] * 100)} % | "
                             f"{round(slot['high'] * 100)} % | {slot['ms']} ms | {slot['dbfs']} dBFS |")
            lines.append("")
    return "\n".join(lines) + "\n"


def synthetic_patch(frames: int = 2048, rate: int = 44100) -> bytes:
    """Fixture entièrement artificielle : un grave sur le pad 1, un aigu court sur le pad 9.
    Sert au test unitaire et à `--self-test` ; aucun son réel n'entre ici."""
    body_low = [int(20000 * math.sin(2 * math.pi * 90 * i / rate) * (1 - i / frames)) for i in range(frames)]
    body_high = [int(9000 * math.sin(2 * math.pi * 9000 * i / rate) * (1 - i / frames)) for i in range(frames)]
    audio = b"".join(struct.pack(">h", value) for value in body_low + body_high)
    starts = [0] * PADS
    ends = [0] * PADS
    starts[0], ends[0] = 0, frames << FRAME_SHIFT
    starts[8], ends[8] = frames << FRAME_SHIFT, (2 * frames) << FRAME_SHIFT
    appl = {"type": "drum", "name": "autotest", "octave": 0, "start": starts, "end": ends}

    def chunk(tag: bytes, body: bytes) -> bytes:
        return tag + struct.pack(">I", len(body)) + body + (b"\x00" if len(body) % 2 else b"")

    comm = chunk(b"COMM", struct.pack(">HIH", 1, 2 * frames, 16) + bytes.fromhex("400eac44000000000000"))
    appl_chunk = chunk(b"APPL", b"op-1" + json.dumps(appl).encode())
    ssnd = chunk(b"SSND", b"\x00" * 8 + audio)
    body = b"AIFC" + comm + appl_chunk + ssnd
    return b"FORM" + struct.pack(">I", len(body)) + body


def self_test() -> int:
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "autotest.aif"
        path.write_bytes(synthetic_patch())
        patch = read_patch(path)
        if patch is None:
            print("échec : patch non relu")
            return 1
        labels = [(slot.pad + 1, classify(pad_features(patch, slot))) for slot in patch.distinct()]
    expected = [(1, "grave"), (9, "aigu court")]
    print("autotest :", labels, "| attendu", expected)
    return 0 if labels == expected else 1


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Étude des placements de pads des kits OP-1 (lecture seule).")
    parser.add_argument("directory", nargs="?", help="dossier à parcourir (*.aif)")
    parser.add_argument("--json", type=Path, help="écrire le rapport complet en JSON")
    parser.add_argument("--markdown", type=Path, help="écrire le résumé en markdown")
    parser.add_argument("--detail", type=int, default=3, help="nombre de kits détaillés dans le résumé")
    parser.add_argument("--self-test", action="store_true", help="fixture synthétique, sans dossier")
    args = parser.parse_args(argv)
    if args.self_test:
        return self_test()
    if not args.directory:
        parser.error("indiquer un dossier, ou --self-test")
    root = Path(args.directory)
    paths = sorted(root.rglob("*.aif"))
    report = study(paths)
    if args.json:
        args.json.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    text = markdown(report, max(0, args.detail))
    if args.markdown:
        args.markdown.write_text(text, encoding="utf-8")
    sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
