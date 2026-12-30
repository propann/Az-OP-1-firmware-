// Fabrication des messages que l'atelier envoie à l'OP-1.
//
// L'appareil ne confirme rien : on ne peut prouver que l'octet a été écrit sur le port de
// sortie, pas qu'il a produit un son. Le code reste donc muet sur ce point, et l'interface
// affiche « envoyé » — jamais « joué ».

const clamp7 = (value: number) => Math.max(0, Math.min(127, Math.round(value)));

/** Canal MIDI ramené dans 1..16 ; le status porte le canal 1..16 en 0..15. */
const channelBits = (channel: number) => (Math.max(1, Math.min(16, Math.round(channel) || 1)) - 1) & 0x0f;

/** Note-on : status 0x90 + canal (0..15). */
export function buildNoteOn(note: number, velocity = 100, channel = 1): number[] {
  return [0x90 | channelBits(channel), clamp7(note), clamp7(velocity)];
}

/** Note-off : status 0x80 + canal. */
export function buildNoteOff(note: number, channel = 1): number[] {
  return [0x80 | channelBits(channel), clamp7(note), 0];
}

/** Control change : status 0xb0 + canal. */
export function buildControl(controller: number, value: number, channel = 1): number[] {
  return [0xb0 | channelBits(channel), clamp7(controller), clamp7(value)];
}

/** Demande d'identité universelle (SysEx) : l'appareil peut répondre, ou pas du tout. */
export const IDENTITY_REQUEST = [0xf0, 0x7e, 0x7f, 0x06, 0x01, 0xf7];

/** Description lisible d'un message sortant, pour le journal de l'interface. */
export function describeOutgoing(bytes: number[]): string {
  if (bytes.length === 0) return 'rien';
  const status = bytes[0];
  const type = status & 0xf0;
  const channel = (status & 0x0f) + 1;
  if (type === 0x90) return `note on ${bytes[1]} (v${bytes[2]}) · canal ${channel}`;
  if (type === 0x80) return `note off ${bytes[1]} · canal ${channel}`;
  if (type === 0xb0) return `CC ${bytes[1]} = ${bytes[2]} · canal ${channel}`;
  if (status === 0xf0) return `sysex ${Math.max(0, bytes.length - 1)} octet(s)`;
  return `0x${status.toString(16)} · ${bytes.length} octet(s)`;
}
