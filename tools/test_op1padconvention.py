import unittest

from tools import op1padconvention as c


def slot(pad, dominant, ms, dbfs=-8.0, high=0.1, family="perc"):
    return {"pad": pad, "dominant": dominant, "ms": ms, "dbfs": dbfs, "high": high, "family": family}


class ConventionTest(unittest.TestCase):
    def test_fills_six_distinct_pads(self):
        kit = {"name": "kit", "distinct": 8, "filled_up_to": 8, "slots": [
            slot(1, 60, 300), slot(2, 120, 900), slot(3, 8000, 90, high=0.6),
            slot(4, 9000, 600, high=0.5), slot(5, 1200, 200, high=0.4),
            slot(6, 2000, 300, high=0.3), slot(7, 4000, 250), slot(8, 10000, 120, high=0.7),
        ]}
        rows = c.assign(kit)["rows"]
        pads = [rows[row] for row in c.ROWS]
        self.assertEqual(len(set(pads)), 6, f"pads distincts attendus, reçu {pads}")
        self.assertEqual(rows["kick"], 1, "le kick est le grave court, pas la note tenue")
        self.assertIn(rows["chat"], (3, 8), "charleston fermé = un aigu court")
        self.assertTrue(all(1 <= pad <= 24 for pad in pads))

    def test_missing_candidates_are_written_zero_with_a_note(self):
        kit = {"name": "mince", "distinct": 1, "filled_up_to": 1, "slots": [slot(3, 70, 400)]}
        mapped = c.assign(kit)
        self.assertEqual(mapped["rows"]["kick"], 3)
        zeros = [row for row in c.ROWS if mapped["rows"][row] == 0]
        self.assertTrue(zeros, "un kit d'un seul son ne remplit pas six lignes")
        self.assertTrue(any("aucun pad" in note for note in mapped["notes"]))

    def test_tom_differs_from_kick(self):
        kit = {"name": "k", "distinct": 2, "filled_up_to": 2,
               "slots": [slot(1, 80, 300), slot(2, 110, 350)]}
        rows = c.assign(kit)["rows"]
        self.assertNotEqual(rows["kick"], rows["tom"])

    def test_empty_kit_is_explicit(self):
        mapped = c.assign({"name": "vide", "distinct": 0, "filled_up_to": 0, "slots": []})
        self.assertEqual(mapped["rows"], {row: 0 for row in c.ROWS})
        self.assertIn("kit sans son", mapped["notes"])

    def test_markdown_keeps_the_evidence(self):
        report = {"kits": [{"name": "k", "distinct": 4, "filled_up_to": 4, "slots": [
            slot(1, 70, 300), slot(2, 5000, 100, high=0.5), slot(3, 9000, 500, high=0.4),
            slot(4, 1500, 250, high=0.3)]}]}
        table = c.convention(report)
        text = c.markdown(table)
        self.assertIn("| k |", text)
        self.assertIn("grosse caisse", text)
        self.assertIn("Hz", text)
        self.assertEqual(list(table["rows"]), list(c.ROWS))
        self.assertEqual(set(table["labels"]), set(c.ROWS))


if __name__ == "__main__":
    unittest.main()
