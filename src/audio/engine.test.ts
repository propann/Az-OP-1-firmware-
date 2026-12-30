import { describe, expect, it } from 'vitest';
import { audioEngine } from './engine';

describe('son produit par l’application', () => {
  it('est coupé par défaut', () => {
    // L'atelier écoute la machine ; il ne fabrique pas un doublon de son.
    expect(audioEngine.isSilent()).toBe(true);
  });

  it('peut être rétabli puis recoupé', () => {
    audioEngine.setSilent(false);
    expect(audioEngine.isSilent()).toBe(false);
    audioEngine.setSilent(true);
    expect(audioEngine.isSilent()).toBe(true);
  });

  it('ne joue rien quand il est coupé', () => {
    audioEngine.setSilent(true);
    // Sans contexte audio, ces appels ne doivent pas lever : ils sont inertes.
    expect(() => {
      audioEngine.init();
      audioEngine.noteOn(60, 100);
      audioEngine.noteOff(60);
    }).not.toThrow();
  });
});
