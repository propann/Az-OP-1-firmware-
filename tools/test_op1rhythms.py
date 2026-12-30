import unittest

from tools import op1rhythms as r


class GridTest(unittest.TestCase):
    def test_forty_two_styles_and_twenty_four_variations(self):
        self.assertEqual(len(r.STYLES), 42)
        self.assertEqual(r.VARIATIONS, 24)
        self.assertEqual(len({s['name'] for s in r.STYLES}), 42, "noms de styles tous différents")
        for style in r.STYLES:
            self.assertEqual(len(r.bars_of(style)), 24, style['name'])

    def test_every_bar_is_sixteen_steps_on_six_rows(self):
        for style in r.STYLES:
            for variation, rows in enumerate(r.bars_of(style)):
                self.assertEqual(len(rows), 6, f"{style['name']}/{variation}")
                for row in rows:
                    self.assertEqual(len(row), 16, f"{style['name']}/{variation} : {row!r}")
                    self.assertTrue(set(row) <= set('.oxX'), row)

    def test_every_bar_has_a_kick_on_the_first_beat(self):
        for style in r.STYLES:
            for variation, rows in enumerate(r.bars_of(style)):
                self.assertIn(rows[r.KICK][0], 'xX', f"{style['name']}/{variation} : pas de kick au temps 1")

    def test_variations_of_one_style_are_all_different(self):
        for style in r.STYLES:
            seen = {tuple(rows) for rows in r.bars_of(style)}
            self.assertEqual(len(seen), 24, f"{style['name']} : des variations se répètent")

    def test_layers_stack_the_way_they_are_named(self):
        style = r.STYLES[0]
        cage = r.bars_of(style)[:6]          # le premier squelette, ses six couches
        sec, chat, doubles, ouvert, clap, fill = cage
        self.assertNotIn('x', sec[r.CHAT] + sec[r.OHAT] + sec[r.CLAP], "la couche « sec » n'a que le squelette")
        self.assertIn('x', chat[r.CHAT], "la couche « charleston » ajoute le charleston")
        self.assertNotEqual(chat[r.CHAT], doubles[r.CHAT], "« doubles » change la ligne de charleston")
        self.assertIn('x', ouvert[r.OHAT], "« ouvert » ajoute le charleston ouvert")
        self.assertIn('X', clap[r.CLAP], "« clap » pose le clap accentué sur les contretemps")
        self.assertIn('x', fill[r.TOM], "« tom et fill » remplit le dernier temps")

    def test_kick_and_backbeat_are_accented(self):
        for style in r.STYLES:
            for variation, rows in enumerate(r.bars_of(style)):
                self.assertEqual(rows[r.KICK][0], 'X', f"{style['name']}/{variation} : temps 1 non accentué")
                for step in (4, 12):
                    if rows[r.CLAP][step] in 'xX':
                        self.assertEqual(rows[r.CLAP][step], 'X', f"{style['name']}/{variation} : clap mou")
                    if rows[r.SNARE][step] in 'xX':
                        self.assertEqual(rows[r.SNARE][step], 'X', f"{style['name']}/{variation} : snare molle")

    def test_tempo_is_in_a_plausible_range(self):
        for style in r.STYLES:
            self.assertTrue(80 <= style['bpm'] <= 200, f"{style['name']} : {style['bpm']} BPM")
            self.assertTrue(style['family'] and style['note'], style['name'])

    def test_no_problem_is_reported(self):
        self.assertEqual(r.problems(), [])

    def test_masks_round_trip(self):
        for style in r.STYLES:
            for rows in r.bars_of(style):
                for row in rows:
                    mask = r.mask_of(row)
                    back = ''.join(r.GLYPH[(mask >> (step * 2)) & 3] for step in range(16))
                    self.assertEqual(back, row)

    def test_header_is_in_sync_with_the_description(self):
        expected = r.header_text()
        self.assertIn('static const uint32_t rg_bars[RG_STYLES][RG_VARS][RG_ROWS]', expected)
        self.assertEqual(expected.count('u },'), 1008, "une ligne de masques par barre")
        for style in r.STYLES:
            self.assertIn(f"/* {style['name']} {style['bpm']}", expected)

    def test_problems_catches_a_broken_style(self):
        broken = dict(r.STYLES[0])
        broken['kicks'] = ['................'] + r.STYLES[0]['kicks'][1:]
        saved = r.STYLES
        try:
            r.STYLES = [broken] + saved[1:]
            issues = r.problems()
            self.assertTrue(any('temps 1' in issue for issue in issues), issues)
        finally:
            r.STYLES = saved


if __name__ == '__main__':
    unittest.main()
