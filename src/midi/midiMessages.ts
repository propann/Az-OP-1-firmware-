// Lecture MIDI de l'OP-1 : décodage pur, puis branchement sur le moteur.
//
// Le message brut vient de Web MIDI (navigator.requestMIDIAccess). Rien ici ne suppose
// le canal : l'OP-1 peut envoyer sur 1..16, et le rapport affiche celui qu'on reçoit.

export type MidiEventKind =
  | 'note-on' | 'note-off' | 'control' | 'program' | 'pitch-bend'
  | 'aftertouch' | 'clock' | 'transport' | 'sysex' | 'autre';

export interface MidiEvent {
  kind: MidiEventKind;
  channel: number;      // 1..16 (0 pour les messages système)
  status: number;
  data: number[];       // octets de données bruts
  note: number | null;
  velocity: number | null;
  controller: number | null;
  value: number | null;
  label: string;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Nom lisible d'une note MIDI (60 → C4). */
export function noteName(note: number): string {
  const octave = Math.floor(note / 12) - 1;
  return `${NOTE_NAMES[((note % 12) + 12) % 12]}${octave}`;
}

/** Décode un message MIDI brut. Ne jette jamais : tout message devient un événement. */
export function parseMidiMessage(bytes: ArrayLike<number>): MidiEvent {
  const data = Array.from(bytes ?? []).map(value => value & 0xff);
  const base: MidiEvent = {
    kind: 'autre', channel: 0, status: data[0] ?? 0, data,
    note: null, velocity: null, controller: null, value: null, label: 'inconnu',
  };
  if (data.length === 0) return { ...base, label: 'vide' };

  const status = data[0];
  if (status >= 0xf0) {
    if (status === 0xf8) return { ...base, kind: 'clock', label: 'horloge' };
    if (status === 0xfa || status === 0xfb || status === 0xfc || status === 0xfe || status === 0xff) {
      return { ...base, kind: 'transport', label: `transport 0x${status.toString(16)}` };
    }
    if (status === 0xf0) return { ...base, kind: 'sysex', label: `sysex ${Math.max(0, data.length - 1)} octet(s)` };
    return { ...base, label: `système 0x${status.toString(16)}` };
  }

  const channel = (status & 0x0f) + 1;
  const type = status & 0xf0;

  if (type === 0x90 || type === 0x80) {
    const note = data[1] ?? 0;
    const velocity = data[2] ?? 0;
    const isOn = type === 0x90 && velocity > 0;
    return {
      ...base, kind: isOn ? 'note-on' : 'note-off', channel, note, velocity,
      label: `${isOn ? 'note on' : 'note off'} ${noteName(note)} (v${velocity})`,
    };
  }
  if (type === 0xb0) {
    const controller = data[1] ?? 0;
    const value = data[2] ?? 0;
    return { ...base, kind: 'control', channel, controller, value, label: `CC ${controller} = ${value}` };
  }
  if (type === 0xc0) {
    const program = data[1] ?? 0;
    return { ...base, kind: 'program', channel, value: program, label: `programme ${program}` };
  }
  if (type === 0xe0) {
    const value = ((data[2] ?? 0) << 7) | (data[1] ?? 0);
    return { ...base, kind: 'pitch-bend', channel, value, label: `pitch ${value - 8192}` };
  }
  if (type === 0xa0 || type === 0xd0) {
    return { ...base, kind: 'aftertouch', channel, value: data[1] ?? 0, label: 'aftertouch' };
  }
  return { ...base, channel, label: `0x${status.toString(16)}` };
}

/** Les quatre encodeurs de l'OP-1 sont pilotés ici par les CC 1 à 4. */
export const ENCODER_CC: Record<number, 'blue' | 'green' | 'white' | 'orange'> = {
  1: 'blue', 2: 'green', 3: 'white', 4: 'orange',
};

/** Convertit une valeur de CC (0..127) en réglage d'encodeur (0..100). */
export function ccToEncoder(value: number): number {
  const clamped = Math.max(0, Math.min(127, Math.round(value)));
  return Math.round((clamped / 127) * 100);
}
