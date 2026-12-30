import { describe, expect, it } from 'vitest';
import { CLOCK_TICKS_PER_QUARTER, clockRate, createClockWindow, measureTempo } from './tempo';

/** Fait défiler n impulsions espacées de `interval` ms et retourne le dernier tempo. */
function play(interval: number, ticks: number, jitter: (index: number) => number = () => 0) {
  let window = createClockWindow();
  let bpm = 0;
  let time = 1000;
  for (let index = 0; index < ticks; index += 1) {
    time += interval;
    const result = measureTempo(window, time + jitter(index), bpm);
    window = result.window;
    bpm = result.bpm;
  }
  return bpm;
}

describe('tempo déduit de l’horloge', () => {
  it('mesure 120 BPM après une noire complète, soit 25 impulsions', () => {
    const interval = 60000 / (120 * CLOCK_TICKS_PER_QUARTER); // 20,83 ms
    expect(play(interval, 24)).toBe(0); // 23 intervalles : pas encore une noire
    expect(play(interval, 25)).toBeCloseTo(120, 1);
  });

  it('mesure 149 BPM, l’autre tempo observé sur l’appareil', () => {
    expect(play(60000 / (149 * CLOCK_TICKS_PER_QUARTER), 25)).toBeCloseTo(149, 0);
  });

  it('ne mesure rien avant une fenêtre complète', () => {
    expect(play(20.83, 24)).toBe(0);
  });

  it('résiste aux rafales du port USB', () => {
    // Une impulsion sur trois arrive 8 ms en retard, les autres sont groupées.
    const bpm = play(60000 / (120 * CLOCK_TICKS_PER_QUARTER), 25 * 6, index => (index % 3 === 0 ? 8 : 0));
    expect(bpm).toBeGreaterThan(116);
    expect(bpm).toBeLessThan(124);
  });

  it('ignore une fenêtre trop courte pour être un tempo plausible', () => {
    let window = createClockWindow();
    let bpm = 120;
    for (let index = 0; index < 26; index += 1) {
      const result = measureTempo(window, 1000 + index * 2, bpm);
      window = result.window;
      bpm = result.bpm;
    }
    expect(bpm).toBe(120); // 2 ms par impulsion = 1250 BPM : refusé
  });

  it('repart proprement après un silence', () => {
    let window = createClockWindow();
    let bpm = 0;
    for (let index = 0; index < 25; index += 1) {
      const result = measureTempo(window, 1000 + index * (60000 / (120 * CLOCK_TICKS_PER_QUARTER)), bpm);
      window = result.window;
      bpm = result.bpm;
    }
    expect(bpm).toBeCloseTo(120, 1);
    const afterPause = measureTempo(window, 90000, bpm);
    expect(afterPause.bpm).toBeCloseTo(120, 1);
    expect(afterPause.window.count).toBe(1);
  });

  it('donne le débit d’horloge attendu', () => {
    expect(clockRate(120)).toBe(48);
    expect(clockRate(0)).toBe(0);
  });
});
