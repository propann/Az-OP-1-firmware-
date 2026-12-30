import { describe, expect, it } from 'vitest';
import { IDENTITY_REQUEST, buildControl, buildNoteOff, buildNoteOn, describeOutgoing } from './outgoing';

describe('messages envoyés à l’OP-1', () => {
  it('construit un note-on sur le canal demandé', () => {
    expect(buildNoteOn(60, 100)).toEqual([0x90, 60, 100]);
    expect(buildNoteOn(60, 100, 16)).toEqual([0x9f, 60, 100]);
  });

  it('construit un note-off', () => {
    expect(buildNoteOff(60)).toEqual([0x80, 60, 0]);
    expect(buildNoteOff(60, 2)).toEqual([0x81, 60, 0]);
  });

  it('construit un control change', () => {
    expect(buildControl(3, 64)).toEqual([0xb0, 3, 64]);
  });

  it('ramène toute valeur hors plage dans 0..127 et 1..16', () => {
    expect(buildNoteOn(300, 500)).toEqual([0x90, 127, 127]);
    expect(buildNoteOn(-10, -10)).toEqual([0x90, 0, 0]);
    expect(buildControl(1, 999, 0)).toEqual([0xb0, 1, 127]);
    expect(buildControl(1, 1, 99)[0]).toBe(0xbf);
  });

  it('décrit ce qui part, sans prétendre que ça a sonné', () => {
    expect(describeOutgoing(buildNoteOn(60, 100))).toBe('note on 60 (v100) · canal 1');
    expect(describeOutgoing(buildNoteOff(60))).toBe('note off 60 · canal 1');
    expect(describeOutgoing(buildControl(4, 100))).toBe('CC 4 = 100 · canal 1');
    expect(describeOutgoing(IDENTITY_REQUEST)).toBe('sysex 5 octet(s)');
    expect(describeOutgoing([])).toBe('rien');
  });

  it('envoie une demande d’identité universelle bien formée', () => {
    expect(IDENTITY_REQUEST).toEqual([0xf0, 0x7e, 0x7f, 0x06, 0x01, 0xf7]);
  });
});
