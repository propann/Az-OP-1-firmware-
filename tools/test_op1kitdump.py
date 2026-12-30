#!/usr/bin/env python3
"""Tests d'op1kitdump.py — kits synthétiques, aucun firmware requis.

python tools/test_op1kitdump.py
"""
import array
import json
import math
import os
import sqlite3
import struct
import sys
import tempfile
import unittest
import wave

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import op1kitdump as k  # noqa: E402

RATE = 44100


def ticks_of(sample):
    return k.samples_to_ticks(sample, RATE)


def patch_of(name, bounds):
    """Patch drum : 24 pads, pads sans tranche = start == end == 0."""
    start, end = [0] * 24, [0] * 24
    for pad, (a, b) in bounds.items():
        start[pad], end[pad] = ticks_of(a), ticks_of(b)
    return {
        "drum_version": 2, "type": "drum", "name": name, "octave": 0,
        "start": start, "end": end,
        "pitch": [0] * 24, "volume": [8192] * 24,
        "playmode": [8192] * 24, "reverse": [8192] * 24,
        "dyna_env": [0, 8192, 0, 8192, 0, 0, 0, 0],
        "fx_active": False, "fx_type": "cwo", "fx_params": [0] * 8,
        "lfo_active": False, "lfo_type": "value", "lfo_params": [0] * 8,
    }


def synth_pcm(length, zones):
    """PCM 16 bits : zones = {debut: (fin, amplitude)}."""
    pcm = array.array("h", [0] * length)
    for a, (b, amp) in zones.items():
        for i in range(a, min(b, length)):
            pcm[i] = amp if (i // 40) % 2 else amp // 2
    return pcm


def write_raw(path, pcm):
    with open(path, "wb") as fh:
        fh.write(pcm.tobytes())


def make_content(root, slots, factory):
    """Construit un content/ synthétique (op1.db, op1_factory.db, audio/)."""
    for sub in ("audio/drum", "audio/factory_drum", "audio/preset_drum"):
        os.makedirs(os.path.join(root, sub), exist_ok=True)
    con = sqlite3.connect(os.path.join(root, "op1.db"))
    con.execute("CREATE TABLE drum_slots (id INTEGER PRIMARY KEY, patch TEXT)")
    con.execute("CREATE TABLE drum_user (id INTEGER PRIMARY KEY, patch TEXT,"
                " folder TEXT)")
    for slot, (pcm, patch) in slots.items():
        write_raw(os.path.join(root, "audio", "drum", "drum_%d.raw" % slot),
                  pcm)
        con.execute("INSERT INTO drum_slots VALUES (?, ?)",
                    (slot, json.dumps(patch)))
    con.commit()
    con.close()
    con = sqlite3.connect(os.path.join(root, "op1_factory.db"))
    con.execute("CREATE TABLE drum_presets (id INTEGER PRIMARY KEY,"
                " patch TEXT, folder TEXT)")
    for pid, (name, pcm, patch) in factory.items():
        write_raw(os.path.join(root, "audio", "factory_drum", name + ".raw"),
                  pcm)
        con.execute("INSERT INTO drum_presets VALUES (?, ?, ?)",
                    (pid, json.dumps(patch), "drum"))
    con.commit()
    con.close()


def aiff_bytes(pcm, patch, rate=RATE, avec_appl=True):
    def chunk(tag, body):
        pad = b"\x00" if len(body) & 1 else b""
        return tag + struct.pack(">I", len(body)) + body + pad

    mant, exp = math.frexp(rate)          # rate = mant * 2**exp
    ext = struct.pack(">HQ", exp + 16382, int(mant * (1 << 64)))
    comm = chunk(b"COMM", struct.pack(">hIh", 1, len(pcm), 16) + ext)
    ssnd = chunk(b"SSND", struct.pack(">II", 0, 0) + pcm.tobytes())
    parts = [comm]
    if avec_appl:
        parts.append(chunk(b"APPL", b"op-1" + json.dumps(patch).encode("utf-8")))
    parts.append(ssnd)
    body = b"".join(parts)
    return b"FORM" + struct.pack(">I", 4 + len(body)) + b"AIFF" + body


class UniteTest(unittest.TestCase):
    def test_tampon_12s(self):
        self.assertEqual(k.ticks_to_samples(k.TICKS_PER_BUFFER), 529200.0)
        self.assertEqual(k.samples_to_ticks(529200), k.TICKS_PER_BUFFER)

    def test_aller_retour(self):
        for s in (0, 1, 100, 8618, 529199):
            t = k.samples_to_ticks(s)
            self.assertAlmostEqual(k.ticks_to_samples(t), s, delta=0.51)


class NandTest(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp(prefix="op1kitdump-")
        pcm = synth_pcm(44100, {100: (1000, 12000), 2000: (3000, 9000)})
        patch = patch_of("synth", {0: (100, 1000), 1: (2000, 3000)})
        make_content(self.root, slots={0: (pcm, patch)},
                     factory={1: ("usine", pcm, patch_of("usine",
                                                        {0: (100, 1000)}))})

    def test_slot(self):
        dump = k.normalize(*self._load(("--slot", "0")))
        self.assertEqual(dump["name"], "synth")
        self.assertEqual(dump["type"], "drum")
        self.assertEqual(len(dump["slices"]), 24)
        s0, s1 = dump["slices"][0], dump["slices"][1]
        self.assertEqual(s0["start_sample"], 100)
        self.assertEqual(s0["end_sample"], 1000)
        self.assertEqual(s1["start_sample"], 2000)
        self.assertEqual(s1["end_sample"], 3000)
        self.assertFalse(s0["empty"])
        self.assertTrue(dump["slices"][2]["empty"])
        self.assertAlmostEqual(s0["length_s"], 900 / RATE, delta=1e-9)

    def test_slot_cli_et_wav(self):
        wavdir = os.path.join(self.root, "tranches")
        code = k.main(["--content", self.root, "--slot", "0",
                       "--wav", wavdir, "--json",
                       os.path.join(self.root, "kit.json")])
        self.assertEqual(code, 0)
        with wave.open(os.path.join(wavdir, "pad-01.wav")) as w:
            self.assertEqual(w.getnframes(), 900)
            self.assertEqual(w.getframerate(), RATE)
        self.assertFalse(os.path.exists(os.path.join(wavdir, "pad-03.wav")))

    def test_factory_par_nom(self):
        dump = k.normalize(*self._load(("--factory", "usine")))
        self.assertEqual(dump["name"], "usine")
        self.assertEqual(dump["source"]["place"], "factory_drum")
        with self.assertRaises(LookupError) as ctx:
            k.load_nand_factory(self.root, "inconnu")
        self.assertIn("usine", str(ctx.exception))

    def test_list(self):
        inv = k.list_kits(self.root)
        self.assertEqual(inv["slots"][0]["name"], "synth")
        self.assertEqual(inv["factory"][0]["name"], "usine")
        self.assertEqual(inv["user"], [])

    def _load(self, extra):
        if extra[0] == "--slot":
            patch, audio, source = k.load_nand_slot(self.root, int(extra[1]))
        else:
            patch, audio, source = k.load_nand_factory(self.root, extra[1])
        pcm = k.read_raw(audio)
        info = {"rate": RATE, "channels": 1, "bits": 16, "samples": len(pcm)}
        return patch, source, RATE, info


class TrancheAuBordTest(unittest.TestCase):
    """Une tranche peut dépasser le fichier (le moteur adresse 12 s entiers)."""

    def test_clip(self):
        root = tempfile.mkdtemp(prefix="op1kitdump-bord-")
        pcm = synth_pcm(50000, {})
        patch = patch_of("bord", {0: (40000, 60000)})
        make_content(root, slots={3: (pcm, patch)}, factory={})
        patch, audio, source = k.load_nand_slot(root, 3)
        dump = k.normalize(patch, source,
                           audio_info={"rate": RATE, "samples": 50000})
        written = k.write_wavs(dump, k.read_raw(audio),
                               os.path.join(root, "w"))
        with wave.open(written[0]) as w:
            self.assertEqual(w.getnframes(), 10000)


class AifTest(unittest.TestCase):
    def test_aif(self):
        root = tempfile.mkdtemp(prefix="op1kitdump-aif-")
        pcm = synth_pcm(20000, {50: (200, 10000)})
        patch = patch_of("disque", {0: (50, 200)})
        path = os.path.join(root, "kit.aif")
        with open(path, "wb") as fh:
            fh.write(aiff_bytes(pcm, patch))
        loaded = k.load_aif(path)
        p, a, rate, source = loaded
        self.assertEqual(rate, RATE)
        self.assertEqual(len(a), 20000)
        dump = k.normalize(p, source, rate=rate,
                          audio_info={"rate": rate, "channels": 1,
                                      "bits": 16, "samples": len(a)})
        self.assertEqual(dump["name"], "disque")
        self.assertEqual(dump["slices"][0]["start_sample"], 50)
        self.assertEqual(dump["slices"][0]["end_sample"], 200)

    def test_aif_sans_appl(self):
        root = tempfile.mkdtemp(prefix="op1kitdump-aif2-")
        pcm = array.array("h", [0] * 100)
        path = os.path.join(root, "sans-appl.aif")
        with open(path, "wb") as fh:
            fh.write(aiff_bytes(pcm, None, avec_appl=False))
        with self.assertRaises(ValueError):
            k.load_aif(path)


class DboxTest(unittest.TestCase):
    def test_dbox_sans_tranches(self):
        patch = {"drum_version": 2, "type": "dbox", "name": "applefly",
                 "dbox_data": [[0] * 8] * 24}
        dump = k.normalize(patch, {"form": "nand", "place": "drum",
                                   "slot": 7})
        self.assertEqual(dump["type"], "dbox")
        self.assertNotIn("slices", dump)
        self.assertEqual(len(dump["dbox_data"]), 24)
        self.assertEqual(k.write_wavs(dump, array.array("h"), "nulle-part"),
                         [])


if __name__ == "__main__":
    unittest.main()
