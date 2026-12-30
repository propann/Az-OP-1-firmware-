// Géométrie du panneau OP-1, relevée dans le panneau SVG de op1emu (MIT).
//
// Source : https://github.com/op1emu/op1emu — `web/panel/op1.svg` (1204 × 434) et
// `web/panel/layout.json`, copiés dans `public/op1/` avec leur licence. Ce sont les positions
// réelles des contrôles, pas une estimation : le fichier d'origine les donne au pixel pour un
// écran tactile, et nomme les 24 touches f3 → e5.

export const PANEL_WIDTH = 1204;
export const PANEL_HEIGHT = 434;

/** Fenêtre de l'écran, mesurée sur le panneau : 231 × 115,5 pour un écran 320 × 160. */
export const DISPLAY = { x: 295.5, y: 32, width: 231, height: 115.5 };

/** Centres des quatre encodeurs (cercles de rayon 38,2 dans le panneau). */
export const ENCODER_CENTERS = [
  { id: 'blue', x: 607.542, y: 84.2573 },
  { id: 'green', x: 738.49, y: 84.2573 },
  { id: 'white', x: 869.419, y: 84.2573 },
  { id: 'orange', x: 1000.37, y: 84.2573 },
] as const;

export const ENCODER_RADIUS = 34;

export interface PanelKey {
  name: string;   // f3, f3#, g3… comme dans le layout d'origine
  note: number;   // note MIDI correspondante
  x: number;
  y: number;
  width: number;
  height: number;
  black: boolean;
}

/** Une entrée par touche, dans l'ordre du clavier (f3 → e5). */
const KEY_GEOMETRY: Array<[string, number, number, number, number, number, boolean]> = [
  ['f3', 53, 216.7553, 282.229, 62.3682, 127.8412, false],
  ['f3#', 54, 216.7553, 216.756, 95.1047, 62.3682, true],
  ['g3', 55, 282.2283, 282.229, 62.3682, 127.8412, false],
  ['g3#', 56, 314.9648, 216.756, 62.3682, 62.3682, true],
  ['a3', 57, 347.7013, 282.229, 62.3682, 127.8412, false],
  ['a3#', 58, 380.4378, 216.756, 95.1047, 62.3682, true],
  ['b3', 59, 413.1743, 282.229, 62.3682, 127.8412, false],
  ['c4', 60, 478.6473, 282.229, 62.3682, 127.8412, false],
  ['c4#', 61, 478.6473, 216.756, 95.1047, 62.3682, true],
  ['d4', 62, 544.1203, 282.229, 62.3682, 127.8412, false],
  ['d4#', 63, 576.8568, 216.756, 95.1047, 62.3682, true],
  ['e4', 64, 609.5933, 282.229, 62.3682, 127.8412, false],
  ['f4', 65, 675.0663, 282.229, 62.3682, 127.8412, false],
  ['f4#', 66, 675.0663, 216.756, 95.1047, 62.3682, true],
  ['g4', 67, 740.5393, 282.229, 62.3682, 127.8412, false],
  ['g4#', 68, 773.2758, 216.756, 62.3682, 62.3682, true],
  ['a4', 69, 806.0123, 282.229, 62.3682, 127.8412, false],
  ['a4#', 70, 838.7488, 216.756, 95.1047, 62.3682, true],
  ['b4', 71, 871.4853, 282.229, 62.3682, 127.8412, false],
  ['c5', 72, 936.9583, 282.229, 62.3682, 127.8412, false],
  ['c5#', 73, 936.9583, 216.756, 95.1047, 62.3682, true],
  ['d5', 74, 1002.4313, 282.229, 62.3682, 127.8412, false],
  ['d5#', 75, 1035.1678, 216.756, 95.1047, 62.3682, true],
  ['e5', 76, 1067.9043, 282.229, 62.3682, 127.8412, false],
];

/**
 * Les zones tactiles des touches noires sont élargies dans le layout d'origine (95 au lieu de 62)
 * pour être faciles à viser. Pour allumer la touche dessinée, on recentre une largeur de touche
 * noire sur cette zone : sinon le halo déborderait sur les touches voisines.
 */
const BLACK_VISUAL_WIDTH = 62.3682;

export const PANEL_KEYS: PanelKey[] = KEY_GEOMETRY.map(([name, note, x, y, width, height, black]) => {
  if (!black || width <= BLACK_VISUAL_WIDTH + 1) return { name, note, x, y, width, height, black };
  const shift = (width - BLACK_VISUAL_WIDTH) / 2;
  return { name, note, x: x + shift, y, width: BLACK_VISUAL_WIDTH, height, black };
});

/** La touche du panneau qui correspond à une note MIDI, ou null hors du clavier affiché. */
export function panelKeyForNote(note: number): PanelKey | null {
  if (!Number.isFinite(note)) return null;
  const rounded = Math.round(note);
  return PANEL_KEYS.find(key => key.note === rounded) ?? null;
}

/** Convertit un rectangle du panneau (1204 × 434) en pourcentages, pour un positionnement CSS. */
export function toPercent(rect: { x: number; y: number; width: number; height: number }) {
  return {
    left: `${(rect.x / PANEL_WIDTH) * 100}%`,
    top: `${(rect.y / PANEL_HEIGHT) * 100}%`,
    width: `${(rect.width / PANEL_WIDTH) * 100}%`,
    height: `${(rect.height / PANEL_HEIGHT) * 100}%`,
  };
}

/** Angle des encodeurs : butée à gauche en bas, course de 270° vers la droite. */
export const ENCODER_SWEEP = 270;

/**
 * Chemin SVG d'un arc d'encodeur : part du bas-gauche (0 %) et finit bas-droite (100 %),
 * en passant par le haut. `value` est ramené dans 0..1.
 */
export function encoderArcPath(cx: number, cy: number, radius: number, value: number): string {
  const ratio = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const start = -135;
  const end = start + ENCODER_SWEEP * ratio;
  const point = (degrees: number) => {
    const radians = (degrees * Math.PI) / 180;
    return [cx + radius * Math.sin(radians), cy - radius * Math.cos(radians)] as const;
  };
  const [x0, y0] = point(start);
  const [x1, y1] = point(end);
  const largeArc = ENCODER_SWEEP * ratio > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
