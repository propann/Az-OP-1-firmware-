// Ce que l'horloge MIDI de l'OP-1 permet de déduire : le tempo.
//
// L'appareil émet 24 impulsions par noire (MIDI beat clock). Mesure faite sur l'OP-1 branché :
// ~500 messages en 8 s, soit 48 impulsions par seconde à 120 BPM.
//
// Mesurer l'intervalle entre deux impulsions ne tient pas : le port USB les livre par rafales
// (deux messages dans la même milliseconde, puis un trou), et l'estimation dérivait de 120 à
// 137 BPM sans que l'appareil change de tempo. On compte donc une fenêtre complète de 24
// impulsions et on divise : une rafale ne déplace plus la mesure.

export const CLOCK_TICKS_PER_QUARTER = 24;

/**
 * Une noire, c'est 24 impulsions — donc 24 intervalles entre la première et la vingt-cinquième.
 * Mesurer sur 24 impulsions ne donnerait que 23 intervalles, et un tempo 4 % trop rapide.
 */
const TICKS_FOR_MEASURE = CLOCK_TICKS_PER_QUARTER + 1;

/**
 * Bornes d'une noire plausible : 4 s (15 BPM) à 150 ms (400 BPM). Au-delà, ce n'est pas un
 * tempo mais un trou dans le flux — l'appareil s'est arrêté, ou le câble a bougé.
 */
const MAX_QUARTER_MS = 4000;
const MIN_QUARTER_MS = 150;

export interface ClockWindow {
  /** Date de la première impulsion de la fenêtre courante (0 = fenêtre vide). */
  start: number;
  /** Impulsions reçues depuis le début de la fenêtre. */
  count: number;
}

export function createClockWindow(): ClockWindow {
  return { start: 0, count: 0 };
}

/**
 * Ajoute une impulsion d'horloge. Retourne la fenêtre suivante et le tempo mesuré :
 * `bpm` reste à `previousBpm` tant que les 24 impulsions ne sont pas réunies.
 */
export function measureTempo(
  window: ClockWindow,
  timestamp: number,
  previousBpm = 0,
): { window: ClockWindow; bpm: number } {
  if (!Number.isFinite(timestamp)) return { window, bpm: previousBpm };

  if (window.start === 0 || timestamp < window.start || timestamp - window.start > MAX_QUARTER_MS) {
    return { window: { start: timestamp, count: 1 }, bpm: previousBpm };
  }

  const count = window.count + 1;
  if (count < TICKS_FOR_MEASURE) {
    return { window: { start: window.start, count }, bpm: previousBpm };
  }

  const elapsed = timestamp - window.start;
  if (elapsed < MIN_QUARTER_MS) return { window: { start: timestamp, count: 1 }, bpm: previousBpm };

  const bpm = Math.round((60000 / elapsed) * 10) / 10;
  return { window: { start: timestamp, count: 1 }, bpm };
}

/** Nombre de messages d'horloge attendus par seconde pour un tempo donné. */
export function clockRate(bpm: number): number {
  return (Math.max(0, bpm) / 60) * CLOCK_TICKS_PER_QUARTER;
}
