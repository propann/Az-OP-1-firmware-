import { describe, expect, it } from 'vitest';
import {
  canvasToCHeader, canvasToSvg, packRectangles, ScreenCanvas, rectPath, PANELS,
  ENCODER_COLORS, SAFE_AREA, inkOutsideSafeArea, insideSafeArea,
} from './screenModel';
import { svgSubsetErrors } from './knlFormat';

function paint(canvas: ScreenCanvas, rects: [number, number, number, number][]) {
  for (const [x0, y0, x1, y1] of rects) canvas.fillRect(x0, y0, x1, y1);
  return canvas;
}

describe('ScreenCanvas', () => {
  it('fait un aller-retour depuis un dessin texte', () => {
    const rows = ['##..', '.##.', '....'];
    const canvas = ScreenCanvas.fromRows(rows);
    expect(canvas.width).toBe(4);
    expect(canvas.height).toBe(3);
    expect(canvas.countInk()).toBe(4);
    expect(canvas.toRows()).toEqual(rows);
  });

  it('trace des segments et des rectangles', () => {
    const canvas = new ScreenCanvas(16, 16);
    canvas.line(0, 0, 15, 0);
    expect(canvas.countInk()).toBe(16);
    canvas.rect(2, 2, 5, 5);
    expect(canvas.get(2, 2)).toBe(1);
    expect(canvas.get(3, 3)).toBe(0);
    canvas.clear();
    expect(canvas.isEmpty()).toBe(true);
  });

  it('ignore ce qui sort du canevas', () => {
    const canvas = new ScreenCanvas(4, 4);
    canvas.set(-1, 2).set(9, 9).line(-5, 0, 3, 0);
    expect(canvas.get(-1, 2)).toBe(0);
    expect(canvas.countInk()).toBe(4);
  });
});

describe('packRectangles', () => {
  it('couvre exactement les pixels allumés', () => {
    const canvas = paint(new ScreenCanvas(32, 16), [[0, 0, 3, 3], [8, 4, 20, 6], [5, 10, 6, 12]]);
    const rebuilt = new ScreenCanvas(32, 16);
    for (const r of packRectangles(canvas)) rebuilt.fillRect(r.x0, r.y0, r.x1 - 1, r.y1 - 1);
    expect(rebuilt.pixels).toEqual(canvas.pixels);
  });

  it('n’émet aucun rectangle vide et reste disjoint', () => {
    const canvas = paint(new ScreenCanvas(16, 16), [[1, 1, 4, 4]]);
    const rects = packRectangles(canvas);
    expect(rects).toHaveLength(1);
    expect(rects[0]).toEqual({ x0: 1, y0: 1, x1: 5, y1: 5 });
  });
});

describe('canvasToSvg', () => {
  it('produit un SVG accepté par les règles du firmware', () => {
    const canvas = paint(new ScreenCanvas(320, 160), [[10, 10, 60, 30], [100, 100, 110, 159]]);
    const svg = canvasToSvg(canvas);
    expect(svgSubsetErrors(svg)).toEqual([]);
    expect(svg).toContain('width="320"');
    expect(svg).not.toMatch(/\d+\.\d+/);
    expect(svg).toContain('fill="#000"');
  });

  it('n’écrit aucun tracé pour un écran vide', () => {
    const svg = canvasToSvg(new ScreenCanvas(320, 160));
    expect(svg).not.toContain('<path');
    expect(svgSubsetErrors(svg)).toEqual([]);
  });

  it('un rectangle est un tracé fermé M H V Z', () => {
    expect(rectPath({ x0: 1, y0: 2, x1: 3, y1: 4 })).toBe('M 1 2 H 3 V 4 H 1 Z');
  });
});

describe('canvasToCHeader', () => {
  it('écrit une ligne par ligne de pixels, 1 bit par pixel', () => {
    const canvas = new ScreenCanvas(10, 2);
    canvas.set(0, 0).set(9, 0).set(4, 1);
    const header = canvasToCHeader(canvas, 'SCREEN_test');
    expect(header).toContain('SCREEN_test[4]');            // 2 lignes × 2 octets par ligne
    expect(header).toContain('0x80, 0x40');                // bit 0 et bit dernier de la ligne 0
    expect(header).toContain('0x08, 0x00');                // pixel 4 de la ligne 1
  });
});

describe('PANELS', () => {
  it('reprend les échelles documentées du SDK', () => {
    const byId = Object.fromEntries(PANELS.map(p => [p.id, p]));
    expect(byId.a.width).toBe(320);
    expect(byId.b.scale).toBeCloseTo(1203 / 1024);
    expect(byId.d.scale).toBe(1.25);
  });
});

describe('zone sûre et palette', () => {
  it('reconnaît l’intérieur de la zone sûre', () => {
    expect(insideSafeArea(SAFE_AREA.left, SAFE_AREA.top)).toBe(true);
    expect(insideSafeArea(0, 0)).toBe(false);
    expect(insideSafeArea(319, 159)).toBe(false);
  });

  it('compte les pixels hors zone sûre', () => {
    const canvas = new ScreenCanvas(320, 160);
    canvas.fillRect(0, 0, 2, 2);
    expect(inkOutsideSafeArea(canvas)).toBe(9);
    const inside = new ScreenCanvas(320, 160);
    inside.fillRect(10, 10, 20, 20);
    expect(inkOutsideSafeArea(inside)).toBe(0);
  });

  it('expose les quatre couleurs d’encodeur', () => {
    expect(ENCODER_COLORS).toHaveLength(4);
    expect(ENCODER_COLORS[0]).toMatch(/^#[0-9a-f]{6}$/);
  });
});
