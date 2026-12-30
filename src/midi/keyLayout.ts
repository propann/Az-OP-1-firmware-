// Clavier physique de l'OP-1 : 24 touches, la première est un fa.
//
// Relevé sur la machine et confirmé par le panneau de op1emu, qui nomme ses 24 touches
// f3 → e5 : l'ancre est donc F3 (note MIDI 53). La touche 0 est ce fa, ce qui place C4 (60) sur
// la huitième touche et la seconde octave à partir de F4 (65), touche 12.

export const KEY_COUNT = 24;

/** Note MIDI de la première touche (F3). */
const FIRST_NOTE = 53;

/** Pitch class de la première touche (F). */
const FIRST_PITCH_CLASS = FIRST_NOTE % 12;

/** Pitch classes noires, en notation C = 0. */
const BLACK_PITCH_CLASSES = [1, 3, 6, 8, 10];

/** Position 0..23 sur le clavier pour une note MIDI, quelle que soit l'octave. */
export function keyIndexForNote(note: number): number {
  if (!Number.isFinite(note)) return 0;
  const rounded = Math.round(note);
  return (((rounded - FIRST_NOTE) % KEY_COUNT) + KEY_COUNT) % KEY_COUNT;
}

/** Vrai si la touche à cette position est une touche noire. */
export function isBlackKey(index: number): boolean {
  const normalized = ((Math.round(index) % KEY_COUNT) + KEY_COUNT) % KEY_COUNT;
  return BLACK_PITCH_CLASSES.includes((FIRST_PITCH_CLASS + normalized) % 12);
}

/** Nom de la note portée par une touche (F, F#, G… sur deux octaves). */
export function keyLabel(index: number): string {
  const normalized = ((Math.round(index) % KEY_COUNT) + KEY_COUNT) % KEY_COUNT;
  const pitch = (FIRST_PITCH_CLASS + normalized) % 12;
  return ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][pitch];
}

/** Les quatre encodeurs de l'appareil, avec la couleur imprimée sur la machine. */
export const ENCODERS = [
  { id: 'blue', label: '1', color: '#0090ff' },
  { id: 'green', label: '2', color: '#00d659' },
  { id: 'white', label: '3', color: '#f4f4f5' },
  { id: 'orange', label: '4', color: '#ff5500' },
] as const;

export type EncoderId = (typeof ENCODERS)[number]['id'];

/** Position initiale des encodeurs quand rien ne les a encore bougés. */
export function defaultEncoderValues(): Record<EncoderId, number> {
  return { blue: 50, green: 50, white: 50, orange: 50 };
}
