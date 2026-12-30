import { describe, expect, it } from 'vitest';
import { KEY_COUNT, defaultEncoderValues, isBlackKey, keyIndexForNote, keyLabel } from './keyLayout';

describe('clavier de l’OP-1', () => {
  it('commence par un fa et boucle sur 24 touches', () => {
    expect(keyLabel(0)).toBe('F');
    expect(keyIndexForNote(53)).toBe(0); // F3, première touche du panneau
    expect(keyIndexForNote(60)).toBe(7); // C4 sur la huitième touche
    expect(keyIndexForNote(65)).toBe(12); // F4, début de la seconde octave
    expect(keyIndexForNote(76)).toBe(23); // E5, dernière touche
    expect(keyIndexForNote(77)).toBe(0); // F5 hors clavier : retombe sur la première
  });

  it('reste dans 0..23 même pour une note hors plage', () => {
    [-5, 0, 127, 500].forEach(note => {
      const index = keyIndexForNote(note);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(KEY_COUNT);
    });
    expect(keyIndexForNote(Number.NaN)).toBe(0);
  });

  it('compte 14 touches blanches et 10 noires', () => {
    const all = Array.from({ length: KEY_COUNT }, (_, index) => index);
    const black = all.filter(isBlackKey);
    expect(black).toHaveLength(10);
    expect(all.length - black.length).toBe(14);
  });

  it('place les touches noires comme sur l’appareil', () => {
    // Fa dièse, sol dièse, la dièse juste après le fa de départ.
    expect(isBlackKey(1)).toBe(true);
    expect(isBlackKey(2)).toBe(false);
    expect(isBlackKey(3)).toBe(true);
    expect(isBlackKey(4)).toBe(false); // la
    expect(isBlackKey(5)).toBe(true); // la dièse
    expect(isBlackKey(6)).toBe(false); // si
    // La suite de l'octave : après le do (touche 7), pas de noire sur mi/fa.
    expect(keyLabel(7)).toBe('C');
    expect(isBlackKey(12)).toBe(false); // le second fa
    expect(isBlackKey(13)).toBe(true);
  });

  it('donne une position neutre aux encodeurs', () => {
    expect(defaultEncoderValues()).toEqual({ blue: 50, green: 50, white: 50, orange: 50 });
  });
});
