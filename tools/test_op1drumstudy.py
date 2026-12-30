import json
import struct
import tempfile
import unittest
from pathlib import Path

from tools import op1drumstudy as d

NUL = b"\x00"


def chunk(tag, payload):
    """Bloc AIFF : taille gros-boutiste et padding pair, comme le format l'exige."""
    return tag + struct.pack(">I", len(payload)) + payload + (NUL if len(payload) % 2 else b"")


def patch_bytes(name="autotest", start=None, end=None, kind="drum", drop_ssnd=False):
    starts = start if start is not None else [0] + [0] * 23
    ends = end if end is not None else [(1000 << d.FRAME_SHIFT)] + [0] * 23
    appl = {"type": kind, "name": name, "octave": 1, "start": starts, "end": ends}
    body = b"AIFC"
    body += chunk(b"COMM", struct.pack(">HIH", 1, 1000, 16) + bytes.fromhex("400eac44000000000000"))
    body += chunk(b"APPL", b"op-1" + json.dumps(appl).encode())
    if not drop_ssnd:
        body += chunk(b"SSND", NUL * 8 + NUL * 2000)
    return b"FORM" + struct.pack(">I", len(body)) + body


class DrumStudyTest(unittest.TestCase):
    def read(self, raw, suffix=".aif"):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / ("test" + suffix)
            path.write_bytes(raw)
            return d.read_patch(path), raw

    def test_reads_slots_in_frames(self):
        start = [0, 4096 << d.FRAME_SHIFT] + [0] * 22
        end = [4096 << d.FRAME_SHIFT, 8192 << d.FRAME_SHIFT] + [0] * 22
        patch, raw = self.read(patch_bytes(start=start, end=end))
        self.assertIsNotNone(patch)
        self.assertEqual(patch.name, "autotest")
        self.assertEqual(patch.octave, 1)
        self.assertEqual([(slot.start, slot.end) for slot in patch.slots[:2]], [(0, 4096), (4096, 8192)])
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "same.aif"
            path.write_bytes(raw)
            self.assertEqual(path.read_bytes(), raw, "le fichier lu ne doit pas être modifié")

    def test_distinct_drops_pads_pointing_at_the_same_slice(self):
        start = [0, 0] + [0] * 22
        end = [1000 << d.FRAME_SHIFT] * 2 + [0] * 22
        patch, _ = self.read(patch_bytes(start=start, end=end))
        self.assertIsNotNone(patch)
        self.assertEqual([slot.pad for slot in patch.distinct()], [0])

    def test_rejects_what_is_not_a_drum_kit(self):
        self.assertIsNone(self.read(patch_bytes(kind="sampler"))[0])
        self.assertIsNone(self.read(patch_bytes(drop_ssnd=True))[0])
        self.assertIsNone(self.read(b"RIFF....")[0])

    def test_synthetic_fixture_is_labelled_from_measurements(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "auto.aif"
            path.write_bytes(d.synthetic_patch())
            patch = d.read_patch(path)
            self.assertIsNotNone(patch)
            labels = [(slot.pad + 1, d.classify(d.pad_features(patch, slot))) for slot in patch.distinct()]
        self.assertEqual(labels, [(1, "grave"), (9, "aigu court")])

    def test_silence_is_not_named(self):
        features = {"peak": 0.0, "rms": 0.0, "dbfs": -96.0, "centroid": 0.0, "low": 0.0, "high": 0.0, "ms": 10.0}
        self.assertEqual(d.classify(features), "silence")

    def test_placement_stats_votes_inside_each_kit(self):
        report = {
            "kits": [
                {"name": "a", "distinct": 3, "filled_up_to": 24, "slots": [
                    {"pad": 1, "family": "grave", "centroid": 80.0, "ms": 300.0, "low": 0.6, "high": 0.01, "dbfs": -6.0},
                    {"pad": 2, "family": "médium bruité", "centroid": 1800.0, "ms": 200.0, "low": 0.1, "high": 0.2, "dbfs": -9.0},
                    {"pad": 9, "family": "aigu court", "centroid": 9000.0, "ms": 60.0, "low": 0.0, "high": 0.7, "dbfs": -14.0},
                ]},
            ],
            "by_pad": {},
        }
        stats = d.placement_stats(report)
        self.assertEqual(stats["kits"], 1)
        self.assertEqual(stats["pads"]["grave"], {"1": 1})
        self.assertEqual(stats["pads"]["aigu"], {"9": 1})
        self.assertEqual(stats["pads"]["court"], {"9": 1})
        self.assertEqual(stats["pads"]["long"], {"1": 1})

    def test_report_numbers_come_from_the_data(self):
        slots = [
            {"pad": 1, "family": "grave", "centroid": 90.0, "ms": 400.0, "low": 0.7, "high": 0.0, "dbfs": -5.0},
            {"pad": 2, "family": "grave", "centroid": 120.0, "ms": 300.0, "low": 0.6, "high": 0.0, "dbfs": -7.0},
            {"pad": 3, "family": "aigu court", "centroid": 8000.0, "ms": 50.0, "low": 0.0, "high": 0.6, "dbfs": -12.0},
        ]
        report = {
            "kits": [{"name": "k", "distinct": 3, "filled_up_to": 3, "slots": slots}],
            "by_pad": {str(pad): {} for pad in range(1, 25)},
        }
        text = d.markdown(report, detail=1)
        self.assertIn("sur le **pad 1** dans 1 kits", text)
        self.assertIn("le plus aigu | **pad 3**", text)
        self.assertIn("### k — 3 sons", text)
        self.assertEqual(d.summary(report)["slices"], 3)


if __name__ == "__main__":
    unittest.main()
