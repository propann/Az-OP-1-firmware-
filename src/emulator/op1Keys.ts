// Table des contrôles de l'OP-1, telle que l'émulateur op1emu la lit.
//
// Source : `gui/ui.json` du projet op1emu (MIT), qui donne le GPIO de chaque bouton. L'API
// d'entrée du module est `op1_key(bank, pin, pressed, delayMs)` : c'est par là que le MIDI de
// l'appareil entre dans le cœur émulé, et non par l'interface.
//
// Les noms sont ceux du panneau (f3 → e5 pour le clavier), donc `panelKeyForNote` suffit à passer
// d'une note MIDI à une touche.

import { panelKeyForNote } from '../midi/panelGeometry';

export interface Op1Control {
  name: string;
  /** Banque GPIO du clavier matriciel émulé. */
  bank: number;
  /** Broche dans la banque. */
  pin: number;
}

/** Les 58 boutons du panneau, avec leur GPIO. */
export const OP1_CONTROLS: Op1Control[] = [
  { name: 'a3', bank: 5, pin: 9 },
  { name: 'a3#', bank: 3, pin: 15 },
  { name: 'a4', bank: 6, pin: 1 },
  { name: 'a4#', bank: 4, pin: 9 },
  { name: 'b3', bank: 5, pin: 10 },
  { name: 'b4', bank: 6, pin: 2 },
  { name: 'c4', bank: 4, pin: 12 },
  { name: 'c4#', bank: 5, pin: 0 },
  { name: 'c5', bank: 6, pin: 3 },
  { name: 'c5#', bank: 4, pin: 10 },
  { name: 'd4', bank: 4, pin: 13 },
  { name: 'd4#', bank: 4, pin: 6 },
  { name: 'd5', bank: 6, pin: 4 },
  { name: 'd5#', bank: 4, pin: 11 },
  { name: 'drop', bank: 3, pin: 11 },
  { name: 'drum', bank: 3, pin: 3 },
  { name: 'e4', bank: 4, pin: 14 },
  { name: 'e5', bank: 6, pin: 5 },
  { name: 'enc1', bank: 2, pin: 12 },
  { name: 'enc2', bank: 2, pin: 13 },
  { name: 'enc3', bank: 2, pin: 14 },
  { name: 'enc4', bank: 2, pin: 15 },
  { name: 'f3', bank: 5, pin: 7 },
  { name: 'f3#', bank: 3, pin: 13 },
  { name: 'f4', bank: 4, pin: 15 },
  { name: 'f4#', bank: 4, pin: 7 },
  { name: 'g3', bank: 5, pin: 8 },
  { name: 'g3#', bank: 3, pin: 14 },
  { name: 'g4', bank: 6, pin: 0 },
  { name: 'g4#', bank: 4, pin: 8 },
  { name: 'help', bank: 3, pin: 0 },
  { name: 'left', bank: 5, pin: 4 },
  { name: 'lift', bank: 3, pin: 10 },
  { name: 'mic', bank: 5, pin: 11 },
  { name: 'mixer', bank: 3, pin: 5 },
  { name: 'play', bank: 5, pin: 2 },
  { name: 'rec', bank: 5, pin: 1 },
  { name: 'right', bank: 5, pin: 5 },
  { name: 's1', bank: 5, pin: 13 },
  { name: 's2', bank: 5, pin: 14 },
  { name: 's3', bank: 5, pin: 15 },
  { name: 's4', bank: 4, pin: 0 },
  { name: 's5', bank: 4, pin: 1 },
  { name: 's6', bank: 4, pin: 2 },
  { name: 's7', bank: 4, pin: 3 },
  { name: 's8', bank: 4, pin: 4 },
  { name: 'seq', bank: 4, pin: 5 },
  { name: 'shift', bank: 5, pin: 6 },
  { name: 'split', bank: 3, pin: 12 },
  { name: 'stop', bank: 5, pin: 3 },
  { name: 'synth', bank: 3, pin: 2 },
  { name: 't1', bank: 3, pin: 6 },
  { name: 't2', bank: 3, pin: 7 },
  { name: 't3', bank: 3, pin: 8 },
  { name: 't4', bank: 3, pin: 9 },
  { name: 'tape', bank: 3, pin: 4 },
  { name: 'tempo', bank: 3, pin: 1 },
  { name: 'usb', bank: 5, pin: 12 },
];

const BY_NAME = new Map(OP1_CONTROLS.map(control => [control.name, control]));

/** Contrôle portant ce nom (f3, synth, play…), ou null. */
export function controlForName(name: string): Op1Control | null {
  return BY_NAME.get(name) ?? null;
}

/**
 * Contrôle correspondant à une note MIDI, en passant par le clavier du panneau : F3 (53) tombe sur
 * la touche f3, F5 hors clavier ne donne rien.
 */
export function controlForNote(note: number): Op1Control | null {
  const key = panelKeyForNote(note);
  return key ? BY_NAME.get(key.name) ?? null : null;
}

export interface Op1Encoder {
  id: 'enc1' | 'enc2' | 'enc3' | 'enc4';
  /** Impulsion « on tourne à droite ». */
  clockwise: { bank: number; pin: number };
  /** Impulsion « on tourne à gauche ». */
  counterClockwise: { bank: number; pin: number };
}

/** Les quatre encodeurs, avec leurs deux broches d'impulsion. */
export const OP1_ENCODERS: Op1Encoder[] = [
  { id: 'enc1', clockwise: { bank: 2, pin: 8 }, counterClockwise: { bank: 2, pin: 9 } },
  { id: 'enc2', clockwise: { bank: 2, pin: 10 }, counterClockwise: { bank: 2, pin: 11 } },
  { id: 'enc3', clockwise: { bank: 2, pin: 4 }, counterClockwise: { bank: 2, pin: 5 } },
  { id: 'enc4', clockwise: { bank: 2, pin: 6 }, counterClockwise: { bank: 2, pin: 7 } },
];

/**
 * Pour un CC 1..4 et une valeur 0..127, ce qu'il faut envoyer à l'encodeur : combien de crans et
 * dans quel sens. L'émulateur ne connaît pas de position absolue, seulement des impulsions.
 */
export function encoderTurns(controller: number, value: number, previous?: number): Op1Encoder | null {
  const encoder = OP1_ENCODERS[controller - 1];
  if (!encoder) return null;
  if (!Number.isFinite(value)) return null;
  return encoder;
}

/** Nombre de crans (signé) entre deux positions de CC, arrondi à l'entier. */
export function encoderSteps(previous: number, next: number): number {
  if (!Number.isFinite(previous) || !Number.isFinite(next)) return 0;
  return Math.round((Math.max(0, Math.min(127, next)) - Math.max(0, Math.min(127, previous))) / 2);
}
