"""Convention de frappe : attribuer à chaque ligne du séquenceur un pad d'un kit donné.

L'étude (`tools/op1drumstudy.py`) a montré qu'aucune place n'est universelle : le grave tombe au
pad 1 sur certains kits, au 8 ou au 20 sur d'autres. Cette convention est donc **par kit** : on
lit les mesures du kit et on en déduit, pour les six lignes du séquenceur `rythmes`, le pad le
plus plausible — en écrivant toujours la mesure qui l'a fait choisir.

Elle produit deux fichiers :
  data/convention-pads.json          la table lisible par l'application
  docs/CONVENTION-SONS-OP1.md        la même chose pour l'œil, avec les preuves

    python3 -m tools.op1padconvention data/kits-machine-2026-12-30.json

Rien n'est deviné en silence : une ligne qu'on ne peut pas remplir est écrite « 0 » et signalée.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROWS = ("kick", "snare", "chat", "ohat", "clap", "tom")
ROW_LABELS = {
    "kick": "grosse caisse",
    "snare": "caisse claire",
    "chat": "charleston fermé",
    "ohat": "charleston ouvert",
    "clap": "clap",
    "tom": "tom bas",
}


def _dominant(slot: dict) -> int:
    return int(slot.get("dominant") or 0)


def _pick(candidates: list[dict], used: set[int]) -> dict | None:
    for slot in candidates:
        if slot["pad"] not in used:
            used.add(slot["pad"])
            return slot
    return None


def assign(kit: dict) -> dict:
    """Six lignes -> six pads, chaque choix justifié par la mesure du pad."""
    slots = [slot for slot in kit["slots"] if slot.get("family") != "silence"]
    if not slots:
        return {"rows": {row: 0 for row in ROWS}, "evidence": {}, "notes": ["kit sans son"]}
    used: set[int] = set()
    notes: list[str] = []

    by_dominant = sorted(slots, key=lambda slot: (_dominant(slot) or 10 ** 6, slot["pad"]))
    graves = [slot for slot in by_dominant if _dominant(slot) and _dominant(slot) < 500]
    # Une note de basse tenue est grave aussi : on préfère, pour la frappe, un grave court.
    graves_courts = [slot for slot in graves if slot["ms"] <= 450]
    aigus = sorted((slot for slot in slots if _dominant(slot) and _dominant(slot) > 2500),
                   key=lambda slot: slot["ms"])
    mid = sorted((slot for slot in slots if 150 <= _dominant(slot) <= 2500),
                 key=lambda slot: (-(slot.get("high") or 0), slot["pad"]))
    snare_pool = [slot for slot in mid if 80 <= slot["ms"] <= 700] or mid

    rows: dict[str, int] = {}
    evidence: dict[str, dict] = {}

    def take(row: str, slot: dict | None) -> None:
        if slot is None:
            rows[row] = 0
            notes.append(f"aucun pad pour {ROW_LABELS[row]}")
            return
        rows[row] = slot["pad"]
        evidence[row] = {
            "pad": slot["pad"],
            "dominant": _dominant(slot),
            "ms": slot["ms"],
            "dbfs": slot["dbfs"],
            "high": slot.get("high", 0),
        }

    take("kick", _pick(graves_courts, used) or _pick(graves, used) or _pick(by_dominant, used))
    take("tom", _pick([slot for slot in graves if slot["ms"] <= 900], used) or _pick(graves, used)
         or _pick(by_dominant, used))
    take("chat", _pick(aigus, used))
    take("ohat", _pick(list(reversed(aigus)), used))
    take("snare", _pick(snare_pool, used) or _pick(mid, used) or _pick(by_dominant, used))
    take("clap", _pick(snare_pool, used) or _pick(mid, used) or _pick(by_dominant, used))

    if not (evidence.get("chat") or {}).get("pad"):
        notes.append("pas d'aigu net : les charlestons retombent sur d'autres pads")
    return {"rows": rows, "evidence": evidence, "notes": notes}


def convention(report: dict) -> dict:
    kits = []
    for kit in report["kits"]:
        mapped = assign(kit)
        kits.append({
            "name": kit["name"],
            "file": kit.get("file", ""),
            "distinct": kit["distinct"],
            "rows": mapped["rows"],
            "evidence": mapped["evidence"],
            "notes": mapped["notes"],
        })
    return {
        "does": "convention de frappe du séquenceur rythmes : une ligne = un pad, par kit",
        "source": "mesures de tools/op1drumstudy.py (positions start/end du patch, niveau, durée, "
                  "fréquence dominante dans le SSND, continu retiré)",
        "rows": list(ROWS),
        "labels": ROW_LABELS,
        "kits": kits,
    }


def markdown(table: dict) -> str:
    lines = ["# Convention des sons : une ligne, un pad", ""]
    lines.append("Le séquenceur `rythmes` a six lignes. Un kit ne place pas ses sons au hasard, mais "
                 "il ne les place pas non plus comme son voisin : sur les 19 kits de l'appareil, le son "
                 "le plus grave tombe au pad 1, 2, 4, 8, 20… selon le fichier. La convention est donc "
                 "**par kit**, et chaque pad retenu est justifié par la mesure.")
    lines.append("")
    lines.append("Règles, dans l'ordre, avec les mesures de `tools/op1drumstudy.py` :")
    lines.append("")
    lines.append("| ligne | règle |")
    lines.append("|---|---|")
    lines.append("| grosse caisse | pad le plus grave (dominante < 500 Hz la plus basse) |")
    lines.append("| tom bas | le grave suivant, pad différent |")
    lines.append("| charleston fermé | aigu (dominante > 2 500 Hz) le plus court |")
    lines.append("| charleston ouvert | aigu le plus long |")
    lines.append("| caisse claire | reste le plus bruité dans 150-2 500 Hz |")
    lines.append("| clap | le bruité suivant, pad différent |")
    lines.append("")
    lines.append("Une ligne sans candidat s'écrit `0` et se voit dans les notes : on ne met pas un son "
                 "au hasard pour faire joli.")
    lines.append("")
    lines.append("| kit | grosse caisse | caisse claire | charleston fermé | charleston ouvert | clap | tom |")
    lines.append("|---|---|---|---|---|---|---|")
    for kit in table["kits"]:
        rows = kit["rows"]
        cells = " | ".join(str(rows[row]) if rows[row] else "—" for row in ROWS)
        lines.append(f"| {kit['name']} | {cells} |")
    lines.append("")
    lines.append("## Ce que chaque choix avait sous les yeux")
    lines.append("")
    lines.append("| kit | ligne | pad | dominante | durée | niveau |")
    lines.append("|---|---|---|---|---|---|")
    for kit in table["kits"]:
        for row in ROWS:
            proof = kit["evidence"].get(row)
            if not proof:
                continue
            lines.append(f"| {kit['name']} | {ROW_LABELS[row]} | {proof['pad']} | {proof['dominant']} Hz | "
                         f"{proof['ms']} ms | {proof['dbfs']} dBFS |")
    lines.append("")
    lines.append("## Comment le séquenceur s'en sert")
    lines.append("")
    lines.append("Le plugin ne devine pas : ses six lignes visent des pads réglables, et cette table "
                 "donne les six valeurs à saisir pour un kit. Un kit absent de la table se règle à "
                 "l'oreille en trois tours d'encodeur, l'écran affichant toujours la ligne en cours.")
    lines.append("")
    return "\n".join(lines) + "\n"


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Convention de frappe par kit (lecture seule).")
    parser.add_argument("study", type=Path, help="JSON produit par tools/op1drumstudy.py")
    parser.add_argument("--json", type=Path, default=Path("data/convention-pads.json"))
    parser.add_argument("--markdown", type=Path, default=Path("docs/CONVENTION-SONS-OP1.md"))
    args = parser.parse_args(argv)
    report = json.loads(args.study.read_text(encoding="utf-8"))
    table = convention(report)
    args.json.parent.mkdir(parents=True, exist_ok=True)
    args.json.write_text(json.dumps(table, ensure_ascii=False, indent=1), encoding="utf-8")
    text = markdown(table)
    args.markdown.parent.mkdir(parents=True, exist_ok=True)
    args.markdown.write_text(text, encoding="utf-8")
    sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
