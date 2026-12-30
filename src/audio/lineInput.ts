// Entrée ligne : le seul chemin par lequel le son de la machine remonte vers l'atelier.
//
// Mesuré le 2026-12-30 sur l'OP-1 branché en mode MIDI : l'appareil n'expose côté PC qu'une
// **sortie** (« Haut-parleurs (OP-1) », une seule interface MI_00 en classe MEDIA). Il reçoit du
// son du PC, il n'en envoie pas par l'USB. Le son de la machine sort donc par le jack : il faut
// le câble vers l'entrée ligne du PC, et le lire ici.
//
// Ce module ne produit aucun son de lui-même : il ne fait qu'ouvrir une entrée, mesurer son
// niveau et, sur demande explicite, l'écouter ou l'enregistrer. Le son synthétisé par
// l'application reste coupé (voir audio/engine.ts).

/** Une entrée audio telle que le système la décrit. */
export interface AudioInput {
  deviceId: string;
  label: string;
}

/** Entrées dont le nom dit « ligne » : c'est là qu'on branche le jack de la machine. */
const LINE_HINTS: RegExp[] = [/entr[ée]+e?\s*ligne/i, /line[ ._-]?in\b/i, /line\s*input/i];

/** Entrées qui portent le nom de la machine, si un jour elle en expose une. */
const MACHINE_HINTS: RegExp[] = [/op[ ._-]?1\b/i];

/**
 * Choisit l'entrée à ouvrir. Un identifiant mémorisé gagne toujours — l'utilisateur a choisi.
 * Sinon on préfère l'entrée ligne, puis une entrée nommée d'après la machine, puis la première.
 */
export function pickInput(inputs: AudioInput[], preferred?: string | null): AudioInput | null {
  if (inputs.length === 0) return null;
  if (preferred) {
    const exact = inputs.find(item => item.deviceId === preferred);
    if (exact) return exact;
  }
  const byHint = (hints: RegExp[]) => inputs.find(item => hints.some(hint => hint.test(item.label)));
  return byHint(LINE_HINTS) ?? byHint(MACHINE_HINTS) ?? inputs[0];
}

/** Valeur efficace (0..1) d'un bloc d'échantillons. */
export function rms(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const value = samples[i];
    sum += value * value;
  }
  return Math.min(1, Math.sqrt(sum / samples.length));
}

/** Crête absolue (0..1) d'un bloc d'échantillons. */
export function peak(samples: ArrayLike<number>): number {
  let max = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const value = Math.abs(samples[i]);
    if (value > max) max = value;
  }
  return Math.min(1, max);
}

/** Niveau en dBFS, borné à −96 pour rester lisible. */
export function dbfs(level: number): number {
  if (!(level > 0)) return -96;
  return Math.max(-96, 20 * Math.log10(level));
}

/** Phrase courte sur ce que le niveau mesuré signifie. */
export function verdictFor(level: number): string {
  if (level <= 1e-5) return 'silence — aucun signal sur cette entrée';
  if (level < 0.004) return 'signal très faible — vérifier le câble et le volume de la machine';
  if (level >= 0.999) return 'signal saturé — baisser le volume de la machine';
  return 'signal présent';
}

/** Étiquette du niveau pour l'affichage. */
export function describeLevel(level: number): string {
  if (level <= 1e-5) return 'silence';
  return `${dbfs(level).toFixed(1)} dBFS`;
}

/** Réduit un signal à `buckets` crêtes : de quoi dessiner la forme sans transporter tout le son. */
export function waveform(samples: ArrayLike<number>, buckets = 240): number[] {
  const out: number[] = [];
  if (samples.length === 0 || buckets <= 0) return out;
  const step = samples.length / buckets;
  for (let index = 0; index < buckets; index += 1) {
    const start = Math.floor(index * step);
    const end = Math.min(samples.length, Math.max(start + 1, Math.floor((index + 1) * step)));
    let max = 0;
    for (let i = start; i < end; i += 1) {
      const value = Math.abs(samples[i]);
      if (value > max) max = value;
    }
    out.push(Number(Math.min(1, max).toFixed(4)));
  }
  return out;
}

/** Échantillons rassemblés : un seul Float32Array, dans l'ordre d'arrivée. */
export function concatSamples(chunks: Float32Array[]): Float32Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const merged = new Float32Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return merged;
}

const WAV_HEADER_BYTES = 44;

/** WAV mono 16 bits, format 1 : ce que lisent les outils audio et l'OP-1. */
export function encodeWav(chunks: Float32Array[], sampleRate: number): Uint8Array {
  const samples = concatSamples(chunks);
  const bytes = new Uint8Array(WAV_HEADER_BYTES + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeText(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true); // taille du bloc fmt
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, Math.round(sampleRate), true);
  view.setUint32(28, Math.round(sampleRate) * 2, true); // octets par seconde
  view.setUint16(32, 2, true); // alignement d'un bloc
  view.setUint16(34, 16, true); // bits par échantillon
  writeText(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const value = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
    view.setInt16(WAV_HEADER_BYTES + i * 2, value, true);
  }
  return bytes;
}

/** Relit un WAV PCM 16 bits produit par `encodeWav` (vérifications et relectures). */
export function readWavPcm16(bytes: Uint8Array): { sampleRate: number; channels: number; samples: Int16Array } {
  if (bytes.length < WAV_HEADER_BYTES) throw new Error('fichier trop court pour un WAV');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (offset: number) => String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('ce n’est pas un WAV');
  const channels = view.getUint16(22, true);
  const sampleRate = view.getUint32(24, true);
  const bits = view.getUint16(34, true);
  if (bits !== 16) throw new Error(`WAV ${bits} bits : seul le 16 bits est lu`);
  const dataBytes = view.getUint32(40, true);
  const count = Math.min(dataBytes, bytes.length - WAV_HEADER_BYTES) / 2;
  const samples = new Int16Array(count);
  for (let i = 0; i < count; i += 1) samples[i] = view.getInt16(WAV_HEADER_BYTES + i * 2, true);
  return { sampleRate, channels, samples };
}

/** Ce que le système expose comme entrées. Les libellés sont vides avant toute autorisation. */
export async function listInputs(): Promise<AudioInput[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    .filter(device => device.kind === 'audioinput')
    .map(device => ({ deviceId: device.deviceId, label: device.label }));
}

/** Entrée ligne ouverte : mesure, écoute et enregistrement d'un même flux. */
export class LineInput {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private sink: GainNode | null = null;
  private monitor: GainNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private chunks: Float32Array[] = [];
  private reading = new Float32Array(2048);
  private chosen = '';

  get deviceId(): string { return this.chosen; }
  get sampleRate(): number { return this.ctx?.sampleRate ?? 0; }
  get isOpen(): boolean { return this.stream !== null; }
  get isRecording(): boolean { return this.processor !== null; }
  get recordedFrames(): number { return this.chunks.reduce((sum, chunk) => sum + chunk.length, 0); }

  /** Ouvre une entrée. Le flux est rééchantillonné à 44 100 Hz : le taux natif de l'appareil. */
  async open(deviceId?: string): Promise<void> {
    this.close();
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('aucune capture audio dans cet environnement');
    }
    // Aucun traitement : on veut le signal de la machine tel qu'il arrive, pas une version
    // filtrée par la réduction de bruit ou la correction automatique de gain de Windows.
    const constraints: MediaStreamConstraints = {
      audio: {
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 2,
      },
      video: false,
    };
    this.stream = await navigator.mediaDevices.getUserMedia(constraints);
    const AudioContextClass = window.AudioContext
      || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    try {
      this.ctx = new AudioContextClass({ sampleRate: 44100, latencyHint: 'playback' });
    } catch {
      this.ctx = new AudioContextClass();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();

    this.source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0;
    // Un nœud sans sortie n'est pas tiré par le moteur audio : ce gain à zéro sert de puits,
    // sans faire de bruit. L'écoute passe par un gain séparé, muet par défaut.
    this.sink = this.ctx.createGain();
    this.sink.gain.value = 0;
    this.monitor = this.ctx.createGain();
    this.monitor.gain.value = 0;

    this.source.connect(this.analyser);
    this.analyser.connect(this.sink);
    this.sink.connect(this.ctx.destination);
    this.source.connect(this.monitor);
    this.monitor.connect(this.ctx.destination);
    this.chosen = deviceId ?? '';
  }

  /** Niveau du dernier bloc lu. */
  level(): { rms: number; peak: number; dbfs: number } {
    if (!this.analyser) return { rms: 0, peak: 0, dbfs: -96 };
    if (this.reading.length !== this.analyser.fftSize) this.reading = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(this.reading);
    const value = rms(this.reading);
    return { rms: value, peak: peak(this.reading), dbfs: dbfs(value) };
  }

  /** Écoute sur les haut-parleurs du PC. Explicitement demandé, jamais par défaut. */
  setMonitoring(on: boolean): void {
    if (this.monitor && this.ctx) this.monitor.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.02);
  }

  /** Démarre l'enregistrement en mémoire, au taux du contexte. */
  startRecording(): boolean {
    if (!this.ctx || !this.source || !this.sink) return false;
    if (this.processor) return true;
    this.chunks = [];
    const processor = this.ctx.createScriptProcessor(4096, 2, 1);
    processor.onaudioprocess = event => {
      const input = event.inputBuffer;
      const frames = input.length;
      const left = input.getChannelData(0);
      const right = input.numberOfChannels > 1 ? input.getChannelData(1) : null;
      const merged = new Float32Array(frames);
      for (let i = 0; i < frames; i += 1) {
        merged[i] = right ? (left[i] + right[i]) / 2 : left[i];
      }
      this.chunks.push(merged);
    };
    this.source.connect(processor);
    processor.connect(this.sink);
    this.processor = processor;
    return true;
  }

  /** Arrête et rend le WAV. */
  stopRecording(): Uint8Array {
    if (this.processor) {
      try {
        this.source?.disconnect(this.processor);
        this.processor.disconnect();
      } catch { /* déjà détaché */ }
      this.processor.onaudioprocess = null;
      this.processor = null;
    }
    return encodeWav(this.chunks, this.sampleRate || 44100);
  }

  close(): void {
    if (this.processor) {
      try {
        this.source?.disconnect(this.processor);
        this.processor.disconnect();
      } catch { /* déjà détaché */ }
      this.processor.onaudioprocess = null;
      this.processor = null;
    }
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.source?.disconnect();
    this.source = null;
    this.analyser?.disconnect();
    this.analyser = null;
    this.monitor?.disconnect();
    this.monitor = null;
    this.sink?.disconnect();
    this.sink = null;
    const ctx = this.ctx;
    this.ctx = null;
    void ctx?.close().catch(() => undefined);
    this.chunks = [];
    this.chosen = '';
  }
}

export interface CaptureReport {
  inputs: AudioInput[];
  chosen: AudioInput | null;
  deviceId: string;
  sampleRate: number;
  seconds: number;
  frames: number;
  rms: number;
  peak: number;
  dbfs: number;
  verdict: string;
  waveform: number[];
  wavBase64?: string;
  error?: string;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += step) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + step));
  }
  return btoa(binary);
}

/**
 * Ouvre une entrée, enregistre `ms` millisecondes et rend un relevé complet.
 * C'est le chemin utilisé par le crochet `OP1_INPUT_TEST` : il mesure avec le code de
 * production, pas avec une copie jetable qui pourrait diverger.
 */
export async function captureLineInput(options: { ms?: number; deviceId?: string } = {}): Promise<CaptureReport> {
  const ms = Math.max(200, Math.min(15000, options.ms ?? 2500));
  const inputs = await listInputs();
  const chosen = pickInput(inputs, options.deviceId);
  const report: CaptureReport = {
    inputs, chosen, deviceId: chosen?.deviceId ?? '', sampleRate: 0,
    seconds: 0, frames: 0, rms: 0, peak: 0, dbfs: -96, verdict: 'non mesuré', waveform: [],
  };
  if (!chosen) {
    report.error = 'aucune entrée audio visible';
    return report;
  }
  const line = new LineInput();
  try {
    await line.open(chosen.deviceId);
    if (!line.startRecording()) throw new Error('enregistrement refusé par le moteur audio');
    await new Promise(resolve => setTimeout(resolve, ms));
    report.sampleRate = line.sampleRate;
    const wav = line.stopRecording();
    const { samples } = readWavPcm16(wav);
    const floats = new Float32Array(samples.length);
    for (let i = 0; i < samples.length; i += 1) floats[i] = samples[i] / 0x8000;
    report.frames = floats.length;
    report.seconds = Number((floats.length / (report.sampleRate || 44100)).toFixed(2));
    report.rms = Number(rms(floats).toFixed(5));
    report.peak = Number(peak(floats).toFixed(5));
    report.dbfs = Number(dbfs(report.peak).toFixed(1));
    report.verdict = verdictFor(report.peak);
    report.waveform = waveform(floats, 240);
    report.wavBase64 = toBase64(wav);
    report.deviceId = line.deviceId || chosen.deviceId;
  } catch (error) {
    report.error = String((error as Error)?.message ?? error);
  } finally {
    line.close();
  }
  return report;
}

/**
 * Expose la capture au processus principal pour les vérifications sans fenêtre.
 * Rien n'est ouvert tant que personne n'appelle `capture`.
 */
export function installLineInputBridge(): void {
  if (typeof window === 'undefined') return;
  (window as unknown as { __op1LineInput?: unknown }).__op1LineInput = {
    listInputs, pickInput, capture: captureLineInput, encodeWav, readWavPcm16, verdictFor,
  };
}
