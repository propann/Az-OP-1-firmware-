import { describe, expect, it } from 'vitest';
import { OP1_CONTROLS, OP1_ENCODERS, controlForName, controlForNote, encoderSteps } from './op1Keys';

describe('contrôles de l’émulateur', () => {
  it('reprend les 58 boutons du panneau', () => {
    expect(OP1_CONTROLS).toHaveLength(58);
  });

  it('n’a aucun GPIO en double', () => {
    const seen = new Set(OP1_CONTROLS.map(control => `${control.bank}:${control.pin}`));
    expect(seen.size).toBe(OP1_CONTROLS.length);
  });

  it('donne un GPIO plausible à chaque bouton', () => {
    OP1_CONTROLS.forEach(control => {
      expect(control.bank).toBeGreaterThanOrEqual(0);
      expect(control.bank).toBeLessThan(8);
      expect(control.pin).toBeGreaterThanOrEqual(0);
      expect(control.pin).toBeLessThan(16);
    });
  });

  it('relie une note MIDI à la bonne touche', () => {
    expect(controlForNote(53)).toMatchObject({ name: 'f3' });
    expect(controlForNote(60)).toMatchObject({ name: 'c4' });
    expect(controlForNote(76)).toMatchObject({ name: 'e5' });
    expect(controlForNote(52)).toBeNull();
    expect(controlForNote(77)).toBeNull();
    expect(controlForNote(Number.NaN)).toBeNull();
  });

  it('retrouve les boutons de fonction par leur nom', () => {
    expect(controlForName('play')).not.toBeNull();
    expect(controlForName('synth')).not.toBeNull();
    // Les encodeurs sont aussi des boutons-poussoirs (on appuie dessus), distincts de leurs
    // impulsions de rotation.
    expect(controlForName('enc1')).toMatchObject({ bank: 2, pin: 12 });
    expect(controlForName('n’importe quoi')).toBeNull();
  });

  it('lit les quatre encodeurs dans l’ordre du panneau', () => {
    expect(OP1_ENCODERS.map(encoder => encoder.id)).toEqual(['enc1', 'enc2', 'enc3', 'enc4']);
    OP1_ENCODERS.forEach(encoder => {
      expect(encoder.clockwise.bank).toBe(2);
      expect(encoder.counterClockwise.bank).toBe(2);
      expect(encoder.clockwise.pin).not.toBe(encoder.counterClockwise.pin);
    });
  });

  it('convertit un écart de CC en crans signés', () => {
    expect(encoderSteps(64, 74)).toBe(5);
    expect(encoderSteps(64, 54)).toBe(-5);
    expect(encoderSteps(64, 64)).toBe(0);
    expect(encoderSteps(0, 200)).toBe(64); // borné à 127
    expect(encoderSteps(Number.NaN, 10)).toBe(0);
  });
});
