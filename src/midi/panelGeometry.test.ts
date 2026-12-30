import { describe, expect, it } from 'vitest';
import {
  DISPLAY, ENCODER_CENTERS, PANEL_HEIGHT, PANEL_KEYS, PANEL_WIDTH,
  encoderArcPath, panelKeyForNote, toPercent,
} from './panelGeometry';

describe('géométrie du panneau', () => {
  it('couvre le clavier de f3 à e5, soit 24 notes consécutives', () => {
    expect(PANEL_KEYS).toHaveLength(24);
    expect(PANEL_KEYS[0]).toMatchObject({ name: 'f3', note: 53 });
    expect(PANEL_KEYS[23]).toMatchObject({ name: 'e5', note: 76 });
    const notes = PANEL_KEYS.map(key => key.note);
    expect(notes).toEqual(Array.from({ length: 24 }, (_, index) => 53 + index));
  });

  it('donne 14 touches blanches et 10 noires', () => {
    expect(PANEL_KEYS.filter(key => key.black)).toHaveLength(10);
  });

  it('garde les touches noires dans la largeur d’une touche', () => {
    PANEL_KEYS.filter(key => key.black).forEach(key => {
      expect(key.width).toBeCloseTo(62.3682, 3);
      expect(key.x).toBeGreaterThan(200);
      expect(key.x + key.width).toBeLessThan(PANEL_WIDTH);
    });
  });

  it('associe une note à sa touche, et rien hors clavier', () => {
    expect(panelKeyForNote(60)?.name).toBe('c4');
    expect(panelKeyForNote(61)?.name).toBe('c4#');
    expect(panelKeyForNote(52)).toBeNull();
    expect(panelKeyForNote(77)).toBeNull();
    expect(panelKeyForNote(Number.NaN)).toBeNull();
  });

  it('place l’écran en 2:1 et dans le panneau', () => {
    expect(DISPLAY.width / DISPLAY.height).toBeCloseTo(2, 2);
    expect(DISPLAY.x + DISPLAY.width).toBeLessThan(PANEL_WIDTH);
    expect(DISPLAY.y + DISPLAY.height).toBeLessThan(PANEL_HEIGHT);
    expect(toPercent(DISPLAY).width).toBe('19.186046511627907%');
  });

  it('aligne les quatre encodeurs de gauche à droite', () => {
    expect(ENCODER_CENTERS.map(encoder => encoder.id)).toEqual(['blue', 'green', 'white', 'orange']);
    const xs = ENCODER_CENTERS.map(encoder => encoder.x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    ENCODER_CENTERS.forEach(encoder => {
      expect(encoder.y).toBeCloseTo(84.2573, 3);
      expect(encoder.x).toBeLessThan(PANEL_WIDTH);
    });
  });

  it('dessine un arc de course, pas un tour complet', () => {
    const zero = encoderArcPath(100, 100, 30, 0);
    expect(zero).toMatch(/^M [\d.]+ [\d.]+ A 30 30 0 0 1 [\d.]+ [\d.]+$/);
    const middle = encoderArcPath(100, 100, 30, 0.5);
    expect(middle).toContain(' A 30 30 0 0 1 ');
    const full = encoderArcPath(100, 100, 30, 1);
    expect(full).toContain(' A 30 30 0 1 1 '); // plus d'un demi-tour : grand arc
    // Une valeur aberrante ne casse pas le chemin.
    expect(encoderArcPath(100, 100, 30, Number.NaN)).toMatch(/^M /);
    expect(encoderArcPath(100, 100, 30, 9)).toBe(full);
  });
});
