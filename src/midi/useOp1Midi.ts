// Branchement Web MIDI : un port d'entrée suivi (l'OP-1 en priorité) et un port de sortie.
// Le hook ne fait aucune supposition sur le canal : il relaie ce qu'il reçoit.
//
// Deux états sont tenus ici plutôt que dans l'appelant, parce que la machine dessinée les lit :
// les notes tenues (touches allumées) et la position des quatre encodeurs (CC 1..4).

import { useCallback, useEffect, useRef, useState } from 'react';
import { parseMidiMessage, type MidiEvent, ENCODER_CC } from './midiMessages';
import { defaultEncoderValues, type EncoderId } from './keyLayout';
import { createClockWindow, measureTempo } from './tempo';

export interface MidiPort { id: string; name: string; manufacturer: string }

export type MidiState = 'inactif' | 'demande' | 'prêt' | 'erreur' | 'non-supporté';

export interface MidiHistoryEntry {
  id: number;
  label: string;
  kind: MidiEvent['kind'];
  channel: number;
}

export interface MidiStatus {
  state: MidiState;
  error: string;
  inputs: MidiPort[];
  outputs: MidiPort[];
  selected: string;
  output: string;
  lastEvent: MidiEvent | null;
  count: number;
  channels: number[];
  history: MidiHistoryEntry[];
  notes: number[];
  encoders: Record<EncoderId, number>;
  /** Tempo déduit de l'horloge de l'appareil ; 0 tant qu'on n'en a pas reçu. */
  tempo: number;
}

export interface MidiHandlers {
  onNoteOn?: (note: number, velocity: number, channel: number) => void;
  onNoteOff?: (note: number, channel: number) => void;
  onControl?: (controller: number, value: number, channel: number) => void;
}

interface MidiLikePort {
  id: string; name: string | null; manufacturer: string | null; state: string;
  onmidimessage: ((event: { data: ArrayLike<number> }) => void) | null;
  send?: (data: number[] | Uint8Array) => void;
}
interface MidiLikeAccess {
  inputs: Map<string, MidiLikePort>;
  outputs: Map<string, MidiLikePort>;
  onstatechange: ((event: unknown) => void) | null;
}

const HISTORY_SIZE = 12;

const initial: MidiStatus = {
  state: 'inactif', error: '', inputs: [], outputs: [], selected: '', output: '',
  lastEvent: null, count: 0, channels: [], history: [], notes: [],
  encoders: defaultEncoderValues(), tempo: 0,
};

export function useOp1Midi(handlers: MidiHandlers = {}) {
  const [status, setStatus] = useState<MidiStatus>(initial);
  const handlersRef = useRef<MidiHandlers>(handlers);
  handlersRef.current = handlers;
  const accessRef = useRef<MidiLikeAccess | null>(null);
  const inputRef = useRef<MidiLikePort | null>(null);
  const outputRef = useRef<MidiLikePort | null>(null);
  const historyId = useRef(0);
  const clockWindow = useRef(createClockWindow());
  const tempo = useRef(0);

  const attach = useCallback((input: MidiLikePort) => {
    if (inputRef.current && inputRef.current !== input) inputRef.current.onmidimessage = null;
    inputRef.current = input;
    input.onmidimessage = (event) => {
      const parsed = parseMidiMessage(event.data);
      const encoder = parsed.kind === 'control' && parsed.controller !== null
        ? ENCODER_CC[parsed.controller]
        : undefined;
      const entry: MidiHistoryEntry = {
        id: ++historyId.current,
        label: parsed.label,
        kind: parsed.kind,
        channel: parsed.channel,
      };
      // L'horloge arrive 24 fois par noire : la garder dans la liste noierait tout le reste.
      // Elle est déjà comptée, datée et convertie en tempo.
      if (parsed.kind === 'clock') {
        const measured = measureTempo(clockWindow.current, Date.now(), tempo.current);
        clockWindow.current = measured.window;
        tempo.current = measured.bpm;
      }
      setStatus(previous => {
        const next: MidiStatus = {
          ...previous,
          lastEvent: parsed,
          count: previous.count + 1,
          channels: parsed.channel > 0 && !previous.channels.includes(parsed.channel)
            ? [...previous.channels, parsed.channel].sort((a, b) => a - b)
            : previous.channels,
          history: parsed.kind === 'clock' ? previous.history : [entry, ...previous.history].slice(0, HISTORY_SIZE),
          tempo: tempo.current,
        };
        if (encoder) {
          const scaled = Math.round((Math.max(0, Math.min(127, parsed.value ?? 0)) / 127) * 100);
          next.encoders = { ...previous.encoders, [encoder]: scaled };
        }
        if (parsed.note !== null) {
          if (parsed.kind === 'note-on' && !previous.notes.includes(parsed.note)) {
            next.notes = [...previous.notes, parsed.note].sort((a, b) => a - b);
          } else if (parsed.kind === 'note-off') {
            next.notes = previous.notes.filter(note => note !== parsed.note);
          }
        }
        return next;
      });
      const active = handlersRef.current;
      if (parsed.kind === 'note-on' && parsed.note !== null) active.onNoteOn?.(parsed.note, parsed.velocity ?? 0, parsed.channel);
      else if (parsed.kind === 'note-off' && parsed.note !== null) active.onNoteOff?.(parsed.note, parsed.channel);
      else if (parsed.kind === 'control' && parsed.controller !== null) {
        active.onControl?.(parsed.controller, parsed.value ?? 0, parsed.channel);
      }
    };
  }, []);

  const list = (map: Map<string, MidiLikePort>): MidiPort[] =>
    [...map.values()].map(port => ({ id: port.id, name: port.name || port.id, manufacturer: port.manufacturer || '' }));

  const select = useCallback((id: string) => {
    const access = accessRef.current;
    const input = access?.inputs.get(id);
    if (!input) return;
    attach(input);
    setStatus(previous => ({ ...previous, selected: id }));
  }, [attach]);

  const selectOutput = useCallback((id: string) => {
    const access = accessRef.current;
    const output = access?.outputs.get(id);
    outputRef.current = output ?? null;
    setStatus(previous => ({ ...previous, output: output ? id : '' }));
  }, []);

  /** Écrit un message sur le port de sortie. Retourne faux si aucun port n'est ouvert. */
  const send = useCallback((bytes: number[]): boolean => {
    const output = outputRef.current;
    if (!output || typeof output.send !== 'function' || bytes.length === 0) return false;
    try {
      output.send(bytes);
      return true;
    } catch {
      return false;
    }
  }, []);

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

      const inputs = list(access.inputs);
      const outputs = list(access.outputs);
      const op1 = inputs.find(port => /op-?1/i.test(port.name)) ?? inputs[0];
      const op1Out = outputs.find(port => /op-?1/i.test(port.name)) ?? outputs[0];

      access.onstatechange = () => {
        setStatus(previous => ({
          ...previous,
          inputs: list(access.inputs),
          outputs: list(access.outputs),
        }));
      };

      if (op1) {
        const input = access.inputs.get(op1.id);
        if (input) attach(input);
      }
      if (op1Out) {
        outputRef.current = access.outputs.get(op1Out.id) ?? null;
      }

      setStatus(previous => ({
        ...previous,
        state: 'prêt',
        error: '',
        inputs,
        outputs,
        selected: op1 ? op1.id : '',
        output: op1Out ? op1Out.id : '',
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

  return { status, connect, select, selectOutput, send };
}
