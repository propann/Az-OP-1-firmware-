import { describe, expect, it } from 'vitest';
import { ccToEncoder, noteName, parseMidiMessage } from './midiMessages';

describe('parseMidiMessage', () => {
  it('lit une note on sur le canal 1', () => {
    const event = parseMidiMessage([0x90, 60, 100]);
    expect(event.kind).toBe('note-on');
    expect(event.channel).toBe(1);
    expect(event.note).toBe(60);
    expect(event.velocity).toBe(100);
    expect(event.label).toBe('note on C4 (v100)');
  });

  it('traite une note on de vélocité nulle comme un relâchement', () => {
    expect(parseMidiMessage([0x90, 64, 0]).kind).toBe('note-off');
  });

  it('lit une note off explicite et le bon canal', () => {
    const event = parseMidiMessage([0x85, 64, 0]);
    expect(event.kind).toBe('note-off');
    expect(event.channel).toBe(6);
  });

  it('lit un contrôleur continu', () => {
    const event = parseMidiMessage([0xb3, 2, 127]);
    expect(event).toMatchObject({ kind: 'control', channel: 4, controller: 2, value: 127 });
  });

  it('lit le pitch bend signé', () => {
    expect(parseMidiMessage([0xe0, 0x00, 0x40]).value).toBe(8192);
    expect(parseMidiMessage([0xe0, 0x00, 0x00]).value).toBe(0);
  });

  it('reconnaît horloge, transport et sysex', () => {
    expect(parseMidiMessage([0xf8]).kind).toBe('clock');
    expect(parseMidiMessage([0xfa]).kind).toBe('transport');
    expect(parseMidiMessage([0xf0, 1, 2, 0xf7]).label).toContain('sysex 3');
  });

  it('ne jette jamais sur une entrée inattendue', () => {
    expect(parseMidiMessage([]).label).toBe('vide');
    expect(parseMidiMessage([0x42]).kind).toBe('autre');
  });
});

describe('noteName', () => {
  it('nomme les notes usuelles', () => {
    expect(noteName(60)).toBe('C4');
    expect(noteName(69)).toBe('A4');
    expect(noteName(0)).toBe('C-1');
  });
});

describe('ccToEncoder', () => {
  it('ramène un CC 0..127 sur 0..100', () => {
    expect(ccToEncoder(0)).toBe(0);
    expect(ccToEncoder(127)).toBe(100);
    expect(ccToEncoder(64)).toBe(50);
    expect(ccToEncoder(999)).toBe(100);
    expect(ccToEncoder(-5)).toBe(0);
  });
});
