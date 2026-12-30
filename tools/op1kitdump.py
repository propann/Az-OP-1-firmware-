#!/usr/bin/env python3
"""Extraire un kit de batterie de l'OP-1 — campagne de récupération de kits.

Deux formes d'entrée, une sortie normalisée (JSON, tranches en échantillons et
secondes, export WAV optionnel) :

- forme NAND (contenu du firmware) :
    audio/drum/drum_<0..7>.raw        les 8 slots chargés du moteur DRUM
    audio/factory_drum/<nom>.raw      les kits d'usine échantillonnés
    audio/preset_drum/               les kits utilisateur (vides dans le corpus)
  Le patch (positions des 24 tranches) vit dans les bases SQLite :
    op1.db        -> drum_slots (8 slots chargés), drum_user (kits utilisateur)
    op1_factory.db-> drum_presets (24 kits d'usine : 14 drum + 10 dbox)

- forme disque (mode disque USB de l'appareil, /drum/*.aif) :
    AIFF 16 bits mono 44,1 kHz dont le bloc APPL de signature « op-1 » porte
    le même JSON de patch.

Unité des positions : le moteur adresse un tampon de 12,0 s sur 2**31 ticks.
À 44 100 Hz, 1 échantillon = 2**31 / 529 200 = 4057,98119 ticks
(preuve et bornes : docs/CONVENTION-KITS-BATTERIE.md).

Exemples :
  python tools/op1kitdump.py --content chemin/content --list
  python tools/op1kitdump.py --content chemin/content --slot 0 --json kit.json
  python tools/op1kitdump.py --content chemin/content --factory acetate --wav tranches/
  python tools/op1kitdump.py --aif chemin/kit.aif --json kit.json --wav tranches/
"""
import argparse
import array
import json
import os
import sqlite3
import struct
import sys
import wave

BUFFER_SECONDS = 12.0          # le tampon du moteur DRUM, en secondes
TICKS_PER_BUFFER = 2 ** 31     # ... adressé sur 2**31 ticks
RATE = 44100                   # PCM 16 bits mono, comme le firmware
NEUTRAL = 8192                 # valeur neutre des tables 14 bits (volume, etc.)


def ticks_to_samples(ticks, rate=RATE):
    """Position en ticks -> position en échantillons (float)."""
    return ticks * (BUFFER_SECONDS * rate) / TICKS_PER_BUFFER


def samples_to_ticks(samples, rate=RATE):
    return int(round(samples * TICKS_PER_BUFFER / (BUFFER_SECONDS * rate)))


# ---------------------------------------------------------------------------
# Forme NAND : patch SQLite + PCM brut
# ---------------------------------------------------------------------------

def _connect(path):
    if not os.path.isfile(path):
        raise FileNotFoundError("base SQLite absente : %s" % path)
    return sqlite3.connect(path)


def _read_patch(db, table, where, params):
    con = _connect(db)
    try:
        rows = list(con.execute(
            "SELECT patch FROM %s WHERE %s" % (table, where), params))
    finally:
        con.close()
    if len(rows) != 1:
        raise LookupError("patch introuvable dans %s (%s=%r) : %d résultat(s)"
                          % (os.path.basename(db), where, params, len(rows)))
    return json.loads(rows[0][0])


def load_nand_slot(content, slot):
    """Kit chargé dans le slot N : patch de op1.db/drum_slots + drum_<N>.raw."""
    if not 0 <= slot <= 7:
        raise ValueError("le slot doit être entre 0 et 7, pas %r" % slot)
    patch = _read_patch(os.path.join(content, "op1.db"),
                       "drum_slots", "id = ?", (slot,))
    audio = os.path.join(content, "audio", "drum", "drum_%d.raw" % slot)
    place = "drum"
    source = {"form": "nand", "place": place, "slot": slot}
    return patch, audio, source


def load_nand_factory(content, name):
    """Kit d'usine : patch de op1_factory.db/drum_presets + factory_drum/<n>.raw."""
    db = os.path.join(content, "op1_factory.db")
    con = _connect(db)
    try:
        rows = list(con.execute(
            "SELECT patch FROM drum_presets"
            " WHERE json_extract(patch, '$.name') = ?", (name,)))
    finally:
        con.close()
    if len(rows) != 1:
        available = _list_factory_names(db)
        raise LookupError("kit d'usine %r introuvable (trouvés : %s)"
                          % (name, ", ".join(available)))
    patch = json.loads(rows[0][0])
    audio = os.path.join(content, "audio", "factory_drum", name + ".raw")
    source = {"form": "nand", "place": "factory_drum", "name": name}
    return patch, audio, source


def _list_factory_names(db):
    con = _connect(db)
    try:
        return sorted(json.loads(r[0]).get("name", "?") for r in con.execute(
            "SELECT patch FROM drum_presets"))
    finally:
        con.close()


def load_nand_user(content, kid):
    """Kit utilisateur : patch de op1.db/drum_user + preset_drum/<nom>.raw.

    HYPOTHÈSE : aucun firmware du corpus n'a de kit utilisateur enregistré
    (drum_user vide, preset_drum/ vide), le nom du fichier audio n'est donc
    pas vérifiable ; on essaie <nom>.raw puis <id>.raw.
    """
    db = os.path.join(content, "op1.db")
    con = _connect(db)
    try:
        rows = list(con.execute(
            "SELECT id, patch, folder FROM drum_user WHERE id = ?", (kid,)))
    finally:
        con.close()
    if len(rows) != 1:
        raise LookupError("aucun kit utilisateur d'id %r dans op1.db" % kid)
    _, patch_text, _folder = rows[0]
    patch = json.loads(patch_text)
    name = patch.get("name", "")
    base = os.path.join(content, "audio", "preset_drum")
    candidates = [os.path.join(base, name + ".raw"),
                  os.path.join(base, "%d.raw" % kid)]
    audio = next((p for p in candidates if os.path.isfile(p)), candidates[0])
    source = {"form": "nand", "place": "preset_drum", "id": kid,
              "audio_name_hypothesis": True}
    return patch, audio, source


def read_raw(path):
    """PCM 16 bits signé little-endian mono -> array('h')."""
    if not os.path.isfile(path):
        raise FileNotFoundError("fichier audio absent : %s" % path)
    with open(path, "rb") as fh:
        data = fh.read()
    if len(data) % 2:
        raise ValueError("taille impaire, pas du PCM 16 bits : %s" % path)
    pcm = array.array("h")
    pcm.frombytes(data)
    return pcm


# ---------------------------------------------------------------------------
# Forme disque : AIFF + bloc APPL « op-1 »
# ---------------------------------------------------------------------------

def _ext80_rate(raw):
    exponent, mantissa = struct.unpack(">HQ", raw[:10])
    if not 0 < exponent < 0x7fff or not mantissa & (1 << 63):
        raise ValueError("fréquence AIFF invalide")
    rate = (mantissa / (1 << 63)) * (2.0 ** (exponent - 16383))
    if rate <= 0:
        raise ValueError("fréquence AIFF nulle")
    return rate


def load_aif(path):
    """AIFF/AIFC + APPL « op-1 » -> (patch, array('h') mono 16 bits, taux)."""
    with open(path, "rb") as fh:
        data = fh.read()
    if data[:4] != b"FORM" or data[8:12] not in (b"AIFF", b"AIFC"):
        raise ValueError("pas un AIFF/AIFC : %s" % path)
    pos, end = 12, len(data)
    comm = appl = ssnd = None
    while pos + 8 <= end:
        tag, size = struct.unpack_from(">4sI", data, pos)
        body = data[pos + 8:pos + 8 + size]
        if len(body) < size:
            raise ValueError("chunk %r tronqué dans %s" % (tag, path))
        if tag == b"COMM":
            channels, frames, bits = struct.unpack(">hIh", body[:8])
            if channels != 1 or bits != 16:
                raise ValueError("AIFF non mono/16 bits : %s" % path)
            rate = _ext80_rate(body[8:18])
            comm = (frames, rate)
        elif tag == b"APPL":
            if body[:4] == b"op-1":
                appl = body[4:]
        elif tag == b"SSND":
            offset, _blk = struct.unpack(">II", body[:8])
            ssnd = body[8 + offset:]
        pos += 8 + size + (size & 1)
    if comm is None or ssnd is None:
        raise ValueError("AIFF sans COMM ou SSND : %s" % path)
    if appl is None:
        raise ValueError("AIFF sans bloc APPL « op-1 » : %s" % path)
    patch = json.loads(appl.decode("utf-8"))
    frames, rate = comm
    if len(ssnd) // 2 < frames:
        raise ValueError("SSND plus court que COMM (%s)" % path)
    pcm = array.array("h")
    pcm.frombytes(ssnd[:frames * 2])
    source = {"form": "aif", "path": path}
    return patch, pcm, rate, source


# ---------------------------------------------------------------------------
# Normalisation
# ---------------------------------------------------------------------------

def normalize(patch, source, rate=RATE, audio_info=None):
    """Patch + métadonnées -> dictionnaire normalisé de la convention."""
    out = {
        "name": patch.get("name"),
        "type": patch.get("type"),
        "drum_version": patch.get("drum_version"),
        "octave": patch.get("octave", 0),
        "source": source,
        "audio": dict(audio_info or {"rate": rate, "channels": 1, "bits": 16}),
        "position_unit": {
            "ticks_per_12s": TICKS_PER_BUFFER,
            "buffer_seconds": BUFFER_SECONDS,
            "ticks_per_sample_at_44100": TICKS_PER_BUFFER / (BUFFER_SECONDS * RATE),        },
        "engine": {
            "fx_type": patch.get("fx_type"),
            "fx_active": patch.get("fx_active"),
            "fx_params": patch.get("fx_params"),
            "lfo_type": patch.get("lfo_type"),
            "lfo_active": patch.get("lfo_active"),
            "lfo_params": patch.get("lfo_params"),
            "dyna_env": patch.get("dyna_env"),
        },
    }
    if patch.get("type") == "dbox" or "start" not in patch:
        out["type"] = patch.get("type", "dbox")
        out["dbox_data"] = patch.get("dbox_data")
        return out
    slices = []
    starts, ends = patch["start"], patch["end"]
    for pad in range(24):
        s, e = starts[pad], ends[pad]
        ss, es = ticks_to_samples(s, rate), ticks_to_samples(e, rate)
        empty = e <= s
        slices.append({
            "pad": pad + 1,
            "start": s, "end": e,
            "start_sample": int(round(ss)), "end_sample": int(round(es)),
            "start_s": ss / rate if not empty else None,
            "end_s": es / rate if not empty else None,
            "length_s": (es - ss) / rate if not empty else 0.0,
            "pitch": patch.get("pitch", [None] * 24)[pad],
            "volume": patch.get("volume", [None] * 24)[pad],
            "playmode": patch.get("playmode", [None] * 24)[pad],
            "reverse": patch.get("reverse", [None] * 24)[pad],
            "empty": empty,
        })
    out["slices"] = slices
    return out


def write_wavs(dump, pcm, outdir, rate=RATE):
    """Écrit pad-01.wav ... pad-24.wav pour les tranches non vides."""
    os.makedirs(outdir, exist_ok=True)
    written = []
    for sl in dump.get("slices", []):
        if sl["empty"]:
            continue
        a, b = sl["start_sample"], max(sl["end_sample"], sl["start_sample"] + 1)
        chunk = pcm[a:b]
        path = os.path.join(outdir, "pad-%02d.wav" % sl["pad"])
        with wave.open(path, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(rate)
            w.writeframes(chunk.tobytes())
        written.append(path)
    return written


# ---------------------------------------------------------------------------
# Inventaire
# ---------------------------------------------------------------------------

def list_kits(content):
    """Inventaire lisible : slots chargés, kits d'usine, kits utilisateur."""
    inventory = {"slots": [], "factory": [], "user": []}
    db = os.path.join(content, "op1.db")
    if os.path.isfile(db):
        con = _connect(db)
        try:
            for i, text in con.execute("SELECT id, patch FROM drum_slots"
                                       " ORDER BY id"):
                p = json.loads(text)
                audio = os.path.join(content, "audio", "drum",
                                     "drum_%d.raw" % i)
                inventory["slots"].append({
                    "slot": i, "name": p.get("name"), "type": p.get("type"),
                    "audio_bytes": os.path.getsize(audio)
                    if os.path.isfile(audio) else None})
            for i, text, folder in con.execute(
                    "SELECT id, patch, folder FROM drum_user ORDER BY id"):
                inventory["user"].append({"id": i, "name": json.loads(text)
                                           .get("name"), "folder": folder})
        finally:
            con.close()
    fdb = os.path.join(content, "op1_factory.db")
    if os.path.isfile(fdb):
        con = _connect(fdb)
        try:
            for i, text, folder in con.execute(
                    "SELECT id, patch, folder FROM drum_presets ORDER BY id"):
                p = json.loads(text)
                audio = None
                if folder == "drum":
                    cand = os.path.join(content, "audio", "factory_drum",
                                        str(p.get("name")) + ".raw")
                    audio = os.path.getsize(cand) if os.path.isfile(cand) else None
                inventory["factory"].append({
                    "id": i, "name": p.get("name"), "folder": folder,
                    "type": p.get("type"), "audio_bytes": audio})
        finally:
            con.close()
    return inventory


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def _build():
    ap = argparse.ArgumentParser(
        description="Extraire un kit de batterie de l'OP-1 (voir docstring).")
    ap.add_argument("--content", help="dossier content/ du firmware (forme NAND)")
    ap.add_argument("--slot", type=int, metavar="N", help="slot chargé 0-7")
    ap.add_argument("--factory", metavar="NOM",
                    help="kit d'usine (nom dans op1_factory.db)")
    ap.add_argument("--user", type=int, metavar="ID",
                    help="kit utilisateur (op1.db/drum_user)")
    ap.add_argument("--aif", help="chemin d'un .aif/.aifc (forme disque)")
    ap.add_argument("--list", action="store_true",
                    help="inventorier les kits du content/")
    ap.add_argument("--json", help="écrire le JSON normalisé dans ce fichier")
    ap.add_argument("--pretty", action="store_true", help="JSON indenté")
    ap.add_argument("--wav", metavar="DOSSIER",
                    help="écrire les tranches en pad-NN.wav dans ce dossier")
    return ap


def main(argv=None):
    args = _build().parse_args(argv)
    if args.list:
        if not args.content:
            print("--list exige --content", file=sys.stderr)
            return 2
        print(json.dumps(list_kits(args.content), indent=2 if args.pretty
                         else None, ensure_ascii=False))
        return 0
    if not args.content and not args.aif:
        print("donner --content (avec --slot/--factory/--user) ou --aif",
              file=sys.stderr)
        return 2
    if args.aif:
        patch, pcm, rate, source = load_aif(args.aif)
        info = {"rate": rate, "channels": 1, "bits": 16, "samples": len(pcm)}
    else:
        if args.slot is not None:
            patch, audio, source = load_nand_slot(args.content, args.slot)
        elif args.factory:
            patch, audio, source = load_nand_factory(args.content,
                                                     args.factory)
        elif args.user is not None:
            patch, audio, source = load_nand_user(args.content, args.user)
        else:
            print("préciser --slot, --factory ou --user", file=sys.stderr)
            return 2
        rate = RATE
        info = {"rate": RATE, "channels": 1, "bits": 16}
        if patch.get("type") != "dbox" and "start" in patch:
            pcm = read_raw(audio)
            info["samples"] = len(pcm)
            info["bytes"] = os.path.getsize(audio)
        else:
            pcm = None
            info["bytes"] = (os.path.getsize(audio)
                             if os.path.isfile(audio) else None)
        source["audio"] = os.path.relpath(
            audio, args.content).replace("\\", "/") if args.content else audio
    dump = normalize(patch, source, rate=rate, audio_info=info)
    text = json.dumps(dump, indent=2 if args.pretty else None,
                      ensure_ascii=False)
    if args.json:
        with open(args.json, "w", encoding="utf-8") as fh:
            fh.write(text + "\n")
    else:
        print(text)
    if args.wav:
        if not dump.get("slices"):
            print("kit sans tranches échantillonnées (dbox) : aucun WAV écrit",
                  file=sys.stderr)
            return 0
        written = write_wavs(dump, pcm, args.wav, rate=rate)
        print("%d tranches écrites dans %s" % (len(written), args.wav),
              file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
