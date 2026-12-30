// Branchement Web MIDI : un seul port d'entrée suivi, typé OP-1 en priorité.
// Le hook ne fait aucune supposition sur le canal : il relaie ce qu'il reçoit.

import { useCallback, useEffect, useRef, useState } from 'react';
import { parseMidiMessage, type MidiEvent } from './midiMessages';

export interface MidiPort { id: string; name: string; manufacturer: string }

export type MidiState = 'inactif' | 'demande' | 'prêt' | 'erreur' | 'non-supporté';

export interface MidiStatus {
  state: MidiState;
  error: string;
  inputs: MidiPort[];
  outputs: MidiPort[];
  selected: string;
  lastEvent: MidiEvent | null;
  count: number;
  channels: number[];
}

export interface MidiHandlers {
  onNoteOn?: (note: number, velocity: number, channel: number) => void;
  onNoteOff?: (note: number, channel: number) => void;
  onControl?: (controller: number, value: number, channel: number) => void;
}

interface MidiLikeInput {
  id: string; name: string | null; manufacturer: string | null; state: string;
  onmidimessage: ((event: { data: ArrayLike<number> }) => void) | null;
}
interface MidiLikeAccess {
  inputs: Map<string, MidiLikeInput>;
  outputs: Map<string, MidiLikeInput>;
  onstatechange: ((event: unknown) => void) | null;
}

const initial: MidiStatus = {
  state: 'inactif', error: '', inputs: [], outputs: [], selected: '', lastEvent: null, count: 0, channels: [],
};

export function useOp1Midi(handlers: MidiHandlers = {}) {
  const [status, setStatus] = useState<MidiStatus>(initial);
  const handlersRef = useRef<MidiHandlers>(handlers);
  handlersRef.current = handlers;
  const accessRef = useRef<MidiLikeAccess | null>(null);
  const inputRef = useRef<MidiLikeInput | null>(null);

  const attach = useCallback((input: MidiLikeInput) => {
    if (inputRef.current && inputRef.current !== input) inputRef.current.onmidimessage = null;
    inputRef.current = input;
    input.onmidimessage = (event) => {
      const parsed = parseMidiMessage(event.data);
      setStatus(previous => ({
        ...previous,
        lastEvent: parsed,
        count: previous.count + 1,
        channels: parsed.channel > 0 && !previous.channels.includes(parsed.channel)
          ? [...previous.channels, parsed.channel].sort((a, b) => a - b)
          : previous.channels,
      }));
      const active = handlersRef.current;
      if (parsed.kind === 'note-on' && parsed.note !== null) active.onNoteOn?.(parsed.note, parsed.velocity ?? 0, parsed.channel);
      else if (parsed.kind === 'note-off' && parsed.note !== null) active.onNoteOff?.(parsed.note, parsed.channel);
      else if (parsed.kind === 'control' && parsed.controller !== null) {
        active.onControl?.(parsed.controller, parsed.value ?? 0, parsed.channel);
      }
    };
  }, []);

  const select = useCallback((id: string) => {
    const access = accessRef.current;
    const input = access?.inputs.get(id);
    if (!input) return;
    attach(input);
    setStatus(previous => ({ ...previous, selected: id }));
  }, [attach]);

  const connect = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('requestMIDIAccess' in navigator)) {
      setStatus(previous => ({ ...previous, state: 'non-supporté', error: 'Web MIDI absent de ce moteur' }));
      return;
    }
    setStatus(previous => ({ ...previous, state: 'demande', error: '' }));
    try {
      const access = await (navigator as unknown as {
        requestMIDIAccess(options?: { sysex?: boolean }): Promise<MidiLikeAccess>;
      }).requestMIDIAccess({ sysex: true });
      accessRef.current = access;

      const list = (map: Map<string, MidiLikeInput>): MidiPort[] =>
        [...map.values()].map(port => ({ id: port.id, name: port.name || port.id, manufacturer: port.manufacturer || '' }));

      const inputs = list(access.inputs);
      const outputs = list(access.outputs);
      const op1 = inputs.find(port => /op-?1/i.test(port.name)) ?? inputs[0];

      access.onstatechange = () => {
        const next = list(access.inputs);
        setStatus(previous => ({ ...previous, inputs: next }));
      };

      if (op1) {
        const input = access.inputs.get(op1.id);
        if (input) attach(input);
      }

      setStatus(previous => ({
        ...previous,
        state: 'prêt',
        error: '',
        inputs,
        outputs,
        selected: op1 ? op1.id : '',
      }));
    } catch (error) {
      setStatus(previous => ({
        ...previous,
        state: 'erreur',
        error: (error as Error).message || 'accès MIDI refusé',
      }));
    }
  }, [attach]);

  useEffect(() => () => { if (inputRef.current) inputRef.current.onmidimessage = null; }, []);

  return { status, connect, select };
}
