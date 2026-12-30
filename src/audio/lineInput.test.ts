import { describe, expect, it } from 'vitest';
import {
  analyseNoise, concatSamples, dbfs, describeLevel, encodeWav, isMachineInput, peak, pickInput, readWavPcm16, rms,
  pickOutput, toneAmplitude, verdictFor, waveform, type AudioInput,
} from './lineInput';

/** Sinusoïde de test : amplitude et fréquence choisies, une seconde au taux demandé. */
function tone(freq: number, amplitude = 0.25, sampleRate = 44100, seconds = 1): Float32Array {
  const samples = new Float32Array(Math.round(sampleRate * seconds));
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = amplitude * Math.sin((2 * Math.PI * freq * i) / sampleRate);
  }
  return samples;
}

const inputs: AudioInput[] = [
  { deviceId: 'mic-1', label: 'Microphone (Razer Barracuda X 2.4)' },
  { deviceId: 'line-1', label: 'Entrée ligne (2- High Definition Audio Device)' },
  { deviceId: 'spdif', label: 'Audio numérique (SPDIF) (2- High Definition Audio Device)' },
];

describe('reconnaître la machine', () => {
  it('reconnaît le nom que Windows lui donne', () => {
    expect(isMachineInput('Synthétiseur (OP-1) (2367:0004)')).toBe(true);
    expect(isMachineInput('Haut-parleurs (OP-1)')).toBe(true);
    expect(isMachineInput('OP-1')).toBe(true);
  });

  it('ne confond pas un micro avec la machine', () => {
    expect(isMachineInput('Microphone (Razer Barracuda X 2.4)')).toBe(false);
    expect(isMachineInput('Entrée ligne (2- High Definition Audio Device)')).toBe(false);
    expect(isMachineInput('')).toBe(false);
  });
});

describe('choix de l’entrée', () => {
  it('préfère l’entrée ligne, c’est là que se branche le jack de la machine', () => {
    expect(pickInput(inputs)?.deviceId).toBe('line-1');
  });

  it('préfère le son numérique de la machine quand elle est carte son USB', () => {
    const withMachine: AudioInput[] = [
      { deviceId: 'line-1', label: 'Entrée ligne (2- High Definition Audio Device)' },
      { deviceId: 'op1', label: 'Microphone (OP-1)' },
    ];
    expect(pickInput(withMachine)?.deviceId).toBe('op1');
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

describe('sortie d’écoute', () => {
  const speakers = { deviceId: 'default', label: 'Haut-parleurs (Realtek)' };
  const op1 = { deviceId: 'op1-out', label: 'Haut-parleurs (OP-1)' };
  const headset = { deviceId: 'headset', label: 'Casque (Razer Barracuda X)' };

  it('garde la sortie par défaut quand ce n’est pas la machine', () => {
    const { output, why } = pickOutput([speakers, op1]);
    expect(output?.deviceId).toBe('default');
    expect(why).toBe('');
  });

  it('évite la machine quand elle est la sortie par défaut', () => {
    const { output, why } = pickOutput([{ ...op1, deviceId: 'default' }, headset]);
    expect(output?.deviceId).toBe('headset');
    expect(why).toContain('par défaut est la machine');
  });

  it('refuse l’écoute quand la machine est la seule sortie', () => {
    const { output, why } = pickOutput([{ ...op1, deviceId: 'default' }]);
    expect(output).toBeNull();
    expect(why).toContain('larsen');
  });

  it('ne propose rien quand le système n’a aucune sortie', () => {
    const { output, why } = pickOutput([]);
    expect(output).toBeNull();
    expect(why).toContain('aucune sortie');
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

  it('garde deux pistes quand la source est stéréo', () => {
    const block = new Float32Array([0.5, -0.5, 0.25, 0.75]); // gauche, droite, gauche, droite
    const bytes = encodeWav([block], 44100, 2);
    const view = new DataView(bytes.buffer);
    expect(view.getUint16(22, true)).toBe(2); // canaux
    expect(view.getUint16(32, true)).toBe(4); // alignement d'un bloc
    expect(view.getUint32(40, true)).toBe(8); // octets de donnees
    const { sampleRate, channels, samples } = readWavPcm16(bytes);
    expect(sampleRate).toBe(44100);
    expect(channels).toBe(2);
    expect(Array.from(samples)).toEqual([16384, -16384, 8192, 24575]);
  });

  it('refuse ce qui n’est pas un WAV au lieu de deviner', () => {
    expect(() => readWavPcm16(new Uint8Array(8))).toThrow();
    expect(() => readWavPcm16(new Uint8Array(60))).toThrow();
  });

  it('rassemble les blocs dans l’ordre d’arrivée', () => {
    expect(Array.from(concatSamples(chunks))).toEqual([0, 0.5, -0.5, 1, -1, 0.25]);
  });
});

describe('nommer le bruit', () => {
  it('mesure l’amplitude d’une raie à sa fréquence', () => {
    expect(toneAmplitude(tone(100, 0.25), 44100, 100)).toBeCloseTo(0.25, 2);
  });

  it('ne voit rien là où il n’y a pas de raie', () => {
    expect(toneAmplitude(tone(100, 0.25), 44100, 1000)).toBeLessThan(0.01);
  });

  it('désigne le ronflement du secteur et le nomme', () => {
    const hum = tone(50, 0.3);
    const readout = analyseNoise(hum, 44100);
    expect(readout.dominantHz).toBe(50);
    expect(readout.mainsShare).toBeGreaterThan(0.9);
    expect(readout.verdict).toContain('boucle de masse');
    expect(readout.dominantDbfs).toBeCloseTo(-10.5, 0);
  });

  it('reconnaît aussi le 60 Hz et ses harmoniques', () => {
    expect(analyseNoise(tone(120, 0.2), 44100).dominantHz).toBe(120);
    expect(analyseNoise(tone(120, 0.2), 44100).mainsShare).toBeGreaterThan(0.5);
  });

  it('ne crie pas au secteur sur un la 440 pur', () => {
    const readout = analyseNoise(tone(440, 0.3), 44100);
    expect(readout.mainsShare).toBeLessThan(0.15);
    expect(readout.verdict).toContain('440');
  });

  it('ignore un décalage continu qui masquerait le 50 Hz', () => {
    const samples = tone(50, 0.2);
    for (let i = 0; i < samples.length; i += 1) samples[i] += 0.4; // Offset DC franc
    const readout = analyseNoise(samples, 44100);
    expect(readout.dominantHz).toBe(50);
    expect(readout.mainsShare).toBeGreaterThan(0.9);
  });

  it('annonce le silence quand il n’y a rien', () => {
    const readout = analyseNoise(new Float32Array(2048), 44100);
    expect(readout.verdict).toContain('silence');
    expect(readout.mainsShare).toBe(0);
  });

  it('trouve le secteur même noyé sous du signal utile', () => {
    const mixed = tone(220, 0.2);
    const hum = tone(50, 0.12);
    for (let i = 0; i < mixed.length; i += 1) mixed[i] += hum[i];
    const readout = analyseNoise(mixed, 44100);
    expect(readout.mainsShare).toBeGreaterThan(0.1);
    expect(readout.mainsShare).toBeLessThan(0.9);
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
