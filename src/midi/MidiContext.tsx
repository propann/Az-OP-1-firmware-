// L'état MIDI est créé une seule fois (dans App) et lu partout ailleurs.
// Sans ce contexte, la machine dessinée de l'onglet Écran serait une seconde écoute, avec
// son propre compteur et ses propres notes tenues — donc un affichage qui mentirait.

import React, { createContext, useContext } from 'react';
import type { MidiHandlers, MidiStatus } from './useOp1Midi';

export interface MidiContextValue {
  status: MidiStatus;
  connect: () => Promise<void>;
  select: (id: string) => void;
  selectOutput: (id: string) => void;
  send: (bytes: number[]) => boolean;
  /** Joue une note sur le moteur de synthèse de l'atelier (clavier dessiné). */
  playNote: (note: number) => void;
}

const MidiContext = createContext<MidiContextValue | null>(null);

export const MidiProvider: React.FC<{ value: MidiContextValue; children: React.ReactNode }> = ({ value, children }) => (
  <MidiContext.Provider value={value}>{children}</MidiContext.Provider>
);

/** Retourne null hors application de bureau : les panneaux concernés affichent alors leur repli. */
export function useMidi(): MidiContextValue | null {
  return useContext(MidiContext);
}

export type { MidiHandlers, MidiStatus };
