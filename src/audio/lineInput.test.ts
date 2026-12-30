import { describe, expect, it } from 'vitest';
import {
  concatSamples, dbfs, describeLevel, encodeWav, peak, pickInput, readWavPcm16, rms,
  verdictFor, waveform, type AudioInput,
} from './lineInput';

const inputs: AudioInput[] = [
  { deviceId: 'mic-1', label: 'Microphone (Razer Barracuda X 2.4)' },
  { deviceId: 'line-1', label: 'Entrée ligne (2- High Definition Audio Device)' },
  { deviceId: 'spdif', label: 'Audio numérique (SPDIF) (2- High Definition Audio Device)' },
];

describe('choix de l’entrée', () => {
  it('préfère l’entrée ligne, c’est là que se branche le jack de la machine', () => {
    expect(pickInput(inputs)?.deviceId).toBe('line-1');
  });

  it('respecte l’entrée mémorisée par l’utilisateur', () => {
    expect(pickInput(inputs, 'mic-1')?.deviceId).toBe('mic-1');
  });

  it('ignore une entrée mémorisée qui n’existe plus', () => {
    expect(pickInput(inputs, 'disparue')?.deviceId).toBe('line-1');
  });

  it('reconnaît « Line In » à l’anglaise', () => {
    const english: AudioInput[] = [
      { deviceId: 'a', label: 'Microphone Array' },
      { deviceId: 'b', label: 'Line In (Realtek)' },
    ];
    expect(pickInput(english)?.deviceId).toBe('b');
  });

  it('retombe sur la première entrée quand aucun nom ne parle', () => {
    const anonymous: AudioInput[] = [
      { deviceId: 'x', label: '' },
      { deviceId: 'y', label: '' },
    ];
    expect(pickInput(anonymous)?.deviceId).toBe('x');
  });

  it('ne rend rien quand le système n’expose aucune entrée', () => {
    expect(pickInput([])).toBeNull();
  });
});

describe('niveaux', () => {
  it('mesure la valeur efficace d’une sinusoïde pleine échelle à 0,5 : 0,354', () => {
    const samples = new Float32Array(1000);
    for (let i = 0; i < samples.length; i += 1) samples[i] = 0.5 * Math.sin((2 * Math.PI * i) / 100);
    expect(rms(samples)).toBeCloseTo(0.3536, 3);
  });

  it('trouve la crête d’un signal asymétrique', () => {
    expect(peak([0.1, -0.8, 0.3, 0])).toBeCloseTo(0.8, 6);
  });

  it('rend zéro sur un bloc vide plutôt que NaN', () => {
    expect(rms([])).toBe(0);
    expect(peak([])).toBe(0);
  });

  it('traduit le niveau en dBFS', () => {
    expect(dbfs(1)).toBe(0);
    expect(dbfs(0.5)).toBeCloseTo(-6.02, 1);
    expect(dbfs(0)).toBe(-96);
  });

  it('nomme ce que le niveau veut dire', () => {
    expect(verdictFor(0)).toContain('silence');
    expect(verdictFor(0.001)).toContain('très faible');
    expect(verdictFor(0.2)).toBe('signal présent');
    expect(verdictFor(1)).toContain('saturé');
    expect(describeLevel(0)).toBe('silence');
    expect(describeLevel(1)).toBe('0.0 dBFS');
  });
});

describe('WAV', () => {
  const chunks = [
    new Float32Array([0, 0.5, -0.5, 1]),
    new Float32Array([-1, 0.25]),
  ];

  it('écrit un en-tête PCM 16 bits mono lisible par un autre outil', () => {
    const bytes = encodeWav(chunks, 44100);
    expect(bytes.length).toBe(44 + 6 * 2);
    const view = new DataView(bytes.buffer);
    const tag = (offset: number) => String.fromCharCode(...bytes.subarray(offset, offset + 4));
    expect(tag(0)).toBe('RIFF');
    expect(tag(8)).toBe('WAVE');
    expect(tag(12)).toBe('fmt ');
    expect(tag(36)).toBe('data');
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(44100);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(12);
    expect(view.getUint32(4, true)).toBe(bytes.length - 8);
  });

  it('conserve les échantillons et borne les dépassements', () => {
    const { sampleRate, channels, samples } = readWavPcm16(encodeWav(chunks, 48000));
    expect(sampleRate).toBe(48000);
    expect(channels).toBe(1);
    expect(Array.from(samples)).toEqual([0, 16384, -16384, 32767, -32768, 8192]);
  });

  it('refuse ce qui n’est pas un WAV au lieu de deviner', () => {
    expect(() => readWavPcm16(new Uint8Array(8))).toThrow();
    expect(() => readWavPcm16(new Uint8Array(60))).toThrow();
  });

  it('rassemble les blocs dans l’ordre d’arrivée', () => {
    expect(Array.from(concatSamples(chunks))).toEqual([0, 0.5, -0.5, 1, -1, 0.25]);
  });
});

describe('forme d’onde', () => {
  it('résume un signal constant en crêtes égales', () => {
    const samples = new Float32Array(480);
    samples.fill(0.5);
    const shape = waveform(samples, 4);
    expect(shape).toEqual([0.5, 0.5, 0.5, 0.5]);
  });

  it('garde le silence à zéro', () => {
    expect(waveform(new Float32Array(100), 4)).toEqual([0, 0, 0, 0]);
    expect(waveform(new Float32Array(0), 4)).toEqual([]);
  });

  it('donne le nombre de points demandé, même sur un signal plus court', () => {
    expect(waveform(new Float32Array(3), 5)).toHaveLength(5);
  });
});
