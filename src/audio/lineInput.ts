// Entrée ligne : le chemin par lequel le son de la machine remonte vers l'atelier.
//
// Mesuré le 2026-12-30, appareil branché : Windows expose bien **deux** nœuds pour l'OP-1 —
// « Haut-parleurs (OP-1) » en sortie et « Synthétiseur (OP-1) » (2367:0004) en entrée. L'entrée
// USB se capte donc en numérique, en stéréo, sans câble analogique ni boucle de masse ; ce qu'elle
// transporte dépend du réglage `TRACKS FROM` de l'écran `USB AUDIO` de l'appareil. Le jack reste
// le second chemin, mono, pour les firmwares qui n'envoient rien par l'USB.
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
 * Ensuite l'entrée qui porte le nom de la machine : depuis l'OS #243 l'OP-1 est une carte son
 * USB « in & out », donc son entrée est le son numérique de l'appareil — aucun câble analogique,
 * aucune boucle de masse. L'entrée ligne ne vient qu'après, pour les firmwares antérieurs.
 */
/** Vrai si ce libellé désigne la machine elle-même (ex. « Synthétiseur (OP-1) »). */
export function isMachineInput(label: string): boolean {
  return MACHINE_HINTS.some(hint => hint.test(label ?? ''));
}

export function pickInput(inputs: AudioInput[], preferred?: string | null): AudioInput | null {
  if (inputs.length === 0) return null;
  if (preferred) {
    const exact = inputs.find(item => item.deviceId === preferred);
    if (exact) return exact;
  }
  const byHint = (hints: RegExp[]) => inputs.find(item => hints.some(hint => hint.test(item.label)));
  return byHint(MACHINE_HINTS) ?? byHint(LINE_HINTS) ?? inputs[0];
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

/** Fréquences du secteur et de ses harmoniques basses : la signature d'une boucle de masse. */
export const MAINS_HZ = [50, 60, 100, 120, 150, 180];

/** Raies examinées pour désigner le bruit dominant. Grille assez dense pour ne rien manquer. */
const PROBE_HZ = [
  40, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 250, 300,
  350, 400, 440, 500, 600, 700, 800, 1000, 1200, 1500, 2000, 2500, 3000, 4000,
];

/**
 * Amplitude (0..1) de la composante à `freq` Hz, par l'algorithme de Goertzel : un seul bin de
 * DFT, sans bibliothèque. Sert à nommer un bruit, pas à faire de l'analyse spectrale fine.
 */
export function toneAmplitude(samples: ArrayLike<number>, sampleRate: number, freq: number): number {
  const count = samples.length;
  if (count === 0 || !(sampleRate > 0) || !(freq > 0) || freq >= sampleRate / 2) return 0;
  const bin = Math.round((count * freq) / sampleRate);
  if (bin <= 0) return 0;
  const omega = (2 * Math.PI * bin) / count;
  const coeff = 2 * Math.cos(omega);
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < count; i += 1) {
    const s0 = samples[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
  return Math.min(1, (2 * Math.sqrt(Math.max(0, power))) / count);
}

export interface NoiseReadout {
  dominantHz: number;
  dominantDbfs: number;
  /** Part de l'énergie totale portée par les raies du secteur (0..1). */
  mainsShare: number;
  rms: number;
  verdict: string;
}

/**
 * Nomme le bruit d'une entrée : raie dominante, part du secteur, et ce que ça veut dire.
 * Un ronflement à 50/100/150 Hz qui domine, c'est un problème de masse (USB + jack), pas un
 * réglage de volume — d'où un verdict explicite plutôt qu'un simple niveau.
 */
export function analyseNoise(samples: ArrayLike<number>, sampleRate: number): NoiseReadout {
  // Un décalage continu n'est ni audible ni utile : il gonfle le niveau et fausse les raies
  // basses. On le retire avant toute mesure.
  let mean = 0;
  for (let i = 0; i < samples.length; i += 1) mean += samples[i];
  mean = samples.length > 0 ? mean / samples.length : 0;
  const centred = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) centred[i] = samples[i] - mean;

  const level = rms(centred);
  const totalEnergy = level * level;
  if (level <= 1e-5 || totalEnergy <= 0) {
    return { dominantHz: 0, dominantDbfs: -96, mainsShare: 0, rms: 0, verdict: 'silence — aucun signal sur cette entrée' };
  }
  let mainsEnergy = 0;
  for (const freq of MAINS_HZ) {
    const amplitude = toneAmplitude(centred, sampleRate, freq);
    mainsEnergy += (amplitude * amplitude) / 2;
  }
  let dominantHz = 0;
  let dominant = 0;
  for (const freq of PROBE_HZ) {
    const amplitude = toneAmplitude(centred, sampleRate, freq);
    if (amplitude > dominant) { dominant = amplitude; dominantHz = freq; }
  }
  const mainsShare = Math.min(1, mainsEnergy / totalEnergy);
  // Sous −62 dBFS environ il n'y a rien à écouter : c'est le fond de l'entrée. Le dire évite de
  // prendre une mesure au repos pour un défaut de branchement, et inversement de crier « boucle
  // de masse » sur une prise à vide.
  const quiet = level < 8e-4;
  let verdict: string;
  if (mainsShare > 0.5) {
    verdict = quiet
      ? 'fond de bruit — ronflement du secteur capté par l’entrée (rien ne joue)'
      : 'ronflement du secteur — boucle de masse probable (USB + jack)';
  } else if (mainsShare > 0.15) {
    verdict = quiet ? 'fond de bruit — un peu de secteur' : 'bruit du secteur présent';
  } else if (dominant > 0.01) {
    verdict = `bruit concentré autour de ${dominantHz} Hz`;
  } else {
    verdict = 'bruit continu, sans raie dominante';
  }
  return {
    dominantHz, dominantDbfs: Number(dbfs(dominant).toFixed(1)),
    mainsShare: Number(mainsShare.toFixed(3)), rms: Number(level.toFixed(5)), verdict,
  };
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

/**
 * WAV 16 bits, format 1. `chunks` sont les blocs dans l'ordre d'arrivée ; avec `channels = 2` ils
 * sont entrelacés, comme la machine les envoie par l'USB. Écraser en mono perdrait le placement
 * stéréo, donc on garde ce que la source a donné.
 */
export function encodeWav(chunks: Float32Array[], sampleRate: number, channels = 1): Uint8Array {
  const block = Math.max(1, Math.min(2, Math.round(channels)));
  const samples = concatSamples(chunks);
  const frames = Math.floor(samples.length / block);
  const blockAlign = block * 2;
  const bytes = new Uint8Array(WAV_HEADER_BYTES + frames * blockAlign);
  const view = new DataView(bytes.buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeText(0, 'RIFF');
  view.setUint32(4, 36 + frames * blockAlign, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true); // taille du bloc fmt
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, block, true);
  view.setUint32(24, Math.round(sampleRate), true);
  view.setUint32(28, Math.round(sampleRate) * blockAlign, true); // octets par seconde
  view.setUint16(32, blockAlign, true); // alignement d'un bloc
  view.setUint16(34, 16, true); // bits par échantillon
  writeText(36, 'data');
  view.setUint32(40, frames * blockAlign, true);

  for (let i = 0; i < frames * block; i += 1) {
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
/**
 * Sortie de l'atelier : celle qui reçoit le son écouté. Si la sortie par défaut de Windows est la
 * machine elle-même, l'écouter la réinjecterait — boucle et larsen. On choisit donc explicitement.
 */
export function pickOutput(outputs: AudioInput[]): { output: AudioInput | null; why: string } {
  if (outputs.length === 0) return { output: null, why: 'aucune sortie audio sur ce système' };
  const preferred = outputs.find(item => item.deviceId === 'default') ?? outputs[0];
  if (!isMachineInput(preferred.label)) return { output: preferred, why: '' };
  const other = outputs.find(item => item.deviceId !== preferred.deviceId && !isMachineInput(item.label));
  if (!other) {
    return { output: null, why: 'la seule sortie est la machine : l’écouter la réinjecterait (larsen)' };
  }
  return {
    output: other,
    why: `la sortie par défaut est la machine : le son sort sur « ${other.label} » pour ne pas la réinjecter`,
  };
}

/** Sorties audio du système, mêmes règles que `listInputs`. */
export async function listOutputs(): Promise<AudioInput[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    .filter(device => device.kind === 'audiooutput')
    .map(device => ({ deviceId: device.deviceId, label: device.label }));
}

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
  private hub: GainNode | null = null;
  private notches: BiquadFilterNode[] = [];
  private humFilter = false;
  private processor: ScriptProcessorNode | null = null;
  private chunks: Float32Array[] = [];
  private sourceChannels = 0; // 0 = pas encore vu de bloc : la source décide
  private inputChannels = 1;
  private reading = new Float32Array(8192);
  private chosen = '';

  get deviceId(): string { return this.chosen; }
  get sampleRate(): number { return this.ctx?.sampleRate ?? 0; }
  get isOpen(): boolean { return this.stream !== null; }
  get isRecording(): boolean { return this.processor !== null; }
  /** Canaux que la source donne réellement : 2 pour la machine en USB, 1 pour un jack mono. */
  get channels(): number { return this.sourceChannels || this.inputChannels; }
  get recordedFrames(): number {
    return Math.floor(this.chunks.reduce((sum, chunk) => sum + chunk.length, 0) / Math.max(1, this.sourceChannels));
  }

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
    // Trois coupe-bandes sur le secteur (50, 100, 150 Hz). En allpass ils laissent tout passer :
    // le filtre s'active sans recâbler le graphe, et le signal mesuré reste le signal brut.
    this.notches = [50, 100, 150].map(freq => {
      const notch = this.ctx!.createBiquadFilter();
      notch.type = this.humFilter ? 'notch' : 'allpass';
      notch.frequency.value = freq;
      notch.Q.value = 12;
      return notch;
    });
    this.hub = this.ctx.createGain();
    let tail: AudioNode = this.source;
    for (const notch of this.notches) {
      tail.connect(notch);
      tail = notch;
    }
    tail.connect(this.hub);

    this.analyser = this.ctx.createAnalyser();
    // 8192 échantillons (~186 ms) : à 2048, le 50 Hz tombait dans le même bin que le continu.
    this.analyser.fftSize = 8192;
    this.analyser.smoothingTimeConstant = 0;
    // Un nœud sans sortie n'est pas tiré par le moteur audio : ce gain à zéro sert de puits,
    // sans faire de bruit. L'écoute passe par un gain séparé, muet par défaut.
    this.sink = this.ctx.createGain();
    this.sink.gain.value = 0;
    this.monitor = this.ctx.createGain();
    this.monitor.gain.value = 0;

    this.hub.connect(this.analyser);
    this.analyser.connect(this.sink);
    this.sink.connect(this.ctx.destination);
    this.hub.connect(this.monitor);
    this.monitor.connect(this.ctx.destination);
    this.chosen = deviceId ?? '';
    const settings = this.stream.getAudioTracks()[0]?.getSettings?.() as MediaTrackSettings | undefined;
    this.inputChannels = Math.max(1, Math.min(2, Number(settings?.channelCount) || 1));
  }

  /** Niveau du dernier bloc lu. */
  level(): { rms: number; peak: number; dbfs: number } {
    if (!this.analyser) return { rms: 0, peak: 0, dbfs: -96 };
    if (this.reading.length !== this.analyser.fftSize) this.reading = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(this.reading);
    const value = rms(this.reading);
    return { rms: value, peak: peak(this.reading), dbfs: dbfs(value) };
  }

  /** Coupe le ronflement du secteur sur le signal écouté et enregistré. */
  setHumFilter(on: boolean): void {
    this.humFilter = on;
    for (const notch of this.notches) notch.type = on ? 'notch' : 'allpass';
  }

  isHumFilter(): boolean { return this.humFilter; }

  /** Nomme le bruit de l'entrée : raie dominante et part du secteur. */
  readNoise(): NoiseReadout {
    if (!this.analyser) {
      return { dominantHz: 0, dominantDbfs: -96, mainsShare: 0, rms: 0, verdict: 'entrée non ouverte' };
    }
    if (this.reading.length !== this.analyser.fftSize) this.reading = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(this.reading);
    return analyseNoise(this.reading, this.sampleRate);
  }

  /** Écoute sur les haut-parleurs du PC. Explicitement demandé, jamais par défaut. */
  /** Dirige l'écoute vers une sortie précise. Rend la raison si le système refuse. */
  async setOutput(deviceId: string): Promise<{ ok: boolean; reason?: string }> {
    const ctx = this.ctx as (AudioContext & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (!ctx) return { ok: false, reason: 'entrée non ouverte' };
    if (typeof ctx.setSinkId !== 'function') return { ok: false, reason: 'ce système ne sait pas choisir la sortie' };
    try {
      await ctx.setSinkId(deviceId);
      return { ok: true };
    } catch (error) {
      return { ok: false, reason: (error as Error).message };
    }
  }

  setMonitoring(on: boolean): void {
    if (this.monitor && this.ctx) this.monitor.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.02);
  }

  /** Démarre l'enregistrement en mémoire, au taux du contexte. */
  startRecording(): boolean {
    if (!this.ctx || !this.hub || !this.sink) return false;
    if (this.processor) return true;
    this.chunks = [];
    const processor = this.ctx.createScriptProcessor(4096, 2, 1);
    this.sourceChannels = 0;
    processor.onaudioprocess = event => {
      const input = event.inputBuffer;
      // On garde les canaux séparés dans un bloc entrelacé de 1 ou 2 pistes : le mélange en mono
      // se décide à l'écriture, pas à la capture.
      const frames = input.length;
      this.sourceChannels = Math.max(1, Math.min(2, input.numberOfChannels));
      const merged = new Float32Array(frames * this.sourceChannels);
      const left = input.getChannelData(0);
      const right = input.numberOfChannels > 1 ? input.getChannelData(1) : null;
      for (let i = 0; i < frames; i += 1) {
        merged[i * this.sourceChannels] = left[i];
        if (this.sourceChannels > 1) merged[i * this.sourceChannels + 1] = right ? right[i] : left[i];
      }
      this.chunks.push(merged);
    };
    this.hub.connect(processor);
    processor.connect(this.sink);
    this.processor = processor;
    return true;
  }

  /** Arrête et rend le WAV, en gardant la stéréo si la source en a. */
  stopRecording(): Uint8Array {
    if (this.processor) {
      try {
        this.hub?.disconnect(this.processor);
        this.processor.disconnect();
      } catch { /* déjà détaché */ }
      this.processor.onaudioprocess = null;
      this.processor = null;
    }
    return encodeWav(this.chunks, this.sampleRate || 44100, this.sourceChannels);
  }

  close(): void {
    if (this.processor) {
      try {
        this.hub?.disconnect(this.processor);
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
    this.hub?.disconnect();
    this.hub = null;
    this.notches = [];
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
  channels: number;
  rms: number;
  peak: number;
  dbfs: number;
  verdict: string;
  waveform: number[];
  noise?: NoiseReadout;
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
    seconds: 0, frames: 0, channels: 1, rms: 0, peak: 0, dbfs: -96, verdict: 'non mesuré', waveform: [],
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
    const { samples, channels } = readWavPcm16(wav);
    // L'analyse se fait sur un mélange des canaux : en stéréo, lire le flux entrelacé comme une
    // seule piste doublerait la fréquence et fausserait le spectre.
    const frames = Math.floor(samples.length / Math.max(1, channels));
    const floats = new Float32Array(frames);
    for (let i = 0; i < frames; i += 1) {
      let sum = 0;
      for (let channel = 0; channel < channels; channel += 1) sum += samples[i * channels + channel] / 0x8000;
      floats[i] = sum / channels;
    }
    report.frames = frames;
    report.channels = channels;
    report.seconds = Number((floats.length / (report.sampleRate || 44100)).toFixed(2));
    report.rms = Number(rms(floats).toFixed(5));
    report.peak = Number(peak(floats).toFixed(5));
    report.dbfs = Number(dbfs(report.peak).toFixed(1));
    report.verdict = verdictFor(report.peak);
    report.waveform = waveform(floats, 240);
    report.noise = analyseNoise(floats, report.sampleRate || 44100);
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
 * Mesure toutes les entrées, l'une après l'autre : c'est ce qui dit sur quelle prise on est
 * branché et laquelle est la moins bruitée. Sans fenêtre, c'est le seul moyen de comparer.
 */
export async function scanInputs(options: { ms?: number } = {}): Promise<{
  total: number;
  results: Array<{ deviceId: string; label: string; dbfs: number; verdict: string; noise: NoiseReadout | null; error?: string }>;
}> {
  const ms = Math.max(300, Math.min(4000, options.ms ?? 1200));
  const inputs = await listInputs();
  const results = [];
  for (const input of inputs) {
    const report = await captureLineInput({ ms, deviceId: input.deviceId });
    results.push({
      deviceId: input.deviceId,
      label: input.label,
      dbfs: report.dbfs,
      verdict: report.error ? `erreur : ${report.error}` : report.verdict,
      noise: report.noise ?? null,
    });
  }
  return { total: results.length, results };
}

/**
 * Bip de sortie : 440 Hz puis 880 Hz, 300 ms chacun, en fondu. Il passe par la **même** chaîne
 * que le son de la machine (contexte audio puis haut-parleur par défaut). S'il s'entend, le chemin
 * de sortie du PC est bon et ce qui manque est le signal de l'appareil, pas la route.
 * Il ne dure qu'une seconde et ne laisse rien derrière lui.
 */
export async function playTestTone(): Promise<{ ok: boolean; reason?: string }> {
  if (typeof window === 'undefined') return { ok: false, reason: 'aucun moteur audio ici' };
  const AudioContextClass = window.AudioContext
    || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return { ok: false, reason: 'AudioContext absent' };
  const ctx = new AudioContextClass();
  try {
    if (ctx.state === 'suspended') await ctx.resume();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    const start = ctx.currentTime + 0.02;
    [440, 880].forEach((freq, index) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const at = start + index * 0.3;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.18, at + 0.02);
      gain.gain.linearRampToValueAtTime(0, at + 0.26);
      osc.connect(gain);
      osc.start(at);
      osc.stop(at + 0.28);
    });
    await new Promise(resolve => setTimeout(resolve, 800));
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: String((error as Error)?.message ?? error) };
  } finally {
    void ctx.close().catch(() => undefined);
  }
}

/**
 * Expose la capture au processus principal pour les vérifications sans fenêtre.
 * Rien n'est ouvert tant que personne n'appelle `capture`.
 */
export function installLineInputBridge(): void {
  if (typeof window === 'undefined') return;
  (window as unknown as { __op1LineInput?: unknown }).__op1LineInput = {
    listInputs, pickInput, capture: captureLineInput, scan: scanInputs,
    encodeWav, readWavPcm16, verdictFor, analyseNoise, playTestTone,
  };
}
