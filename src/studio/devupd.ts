// Installation d'un plugin par USB MIDI : le protocole `devupd` du firmware Hundekraft.
//
// Référence : `ext/kennel/tools/op1push.py` du SDK 3.3.3 et `docs/inventory.md` (côté appareil).
// Ce fichier ne touche à rien : il ne fait que **fabriquer** les messages et suivre les réponses.
// L'envoi réel passe par le port MIDI de sortie, et c'est l'opérateur qui appuie sur T1.
//
// Trame, dans les deux sens : `F0 00 20 76 7D cmd seq_lo seq_hi <7 bits> F7`.
// Une réponse porte `cmd | 0x40`, le même seq, et commence par l'octet d'état.

import { crc32 } from './knlFormat';

/** En-tête commun aux deux sens (identifiant constructeur Teenage Engineering, sous-ID 0x7D). */
export const DEVUPD_HEADER = [0xf0, 0x00, 0x20, 0x76, 0x7d] as const;

/** Les commandes de l'update (celles dont on se sert ici ; la liste complète est dans le SDK). */
export const DEVUPD = {
  hello: 1,
  begin: 2,
  data: 3,
  end: 4,
  commit: 5,
  abort: 6,
} as const;

/** États renvoyés par l'appareil (`ST` de `op1push.py`). */
export const DEVUPD_STATUS = ['ok', 'format', 'state', 'path', 'size', 'offset', 'crc', 'io', 'full', 'wait key'] as const;

export function devupdStatusName(code: number): string {
  return DEVUPD_STATUS[code] ?? `état ${code}`;
}

/** Empaquette des octets 8 bits en octets 7 bits : un octet de poids forts par groupe de 7. */
export function pack7(bytes: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < bytes.length; i += 7) {
    let high = 0;
    const group: number[] = [];
    for (let k = 0; k < 7 && i + k < bytes.length; k++) {
      const value = bytes[i + k] & 0xff;
      high |= ((value >> 7) & 1) << k;
      group.push(value & 0x7f);
    }
    out.push(high, ...group);
  }
  return out;
}

/** Défait `pack7`. S'arrête proprement sur un groupe incomplet. */
export function unpack7(bytes: ArrayLike<number>): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < bytes.length; ) {
    const high = bytes[i++] & 0x7f;
    for (let k = 0; k < 7 && i < bytes.length; k++) {
      out.push((bytes[i++] & 0x7f) | (((high >> k) & 1) << 7));
    }
  }
  return Uint8Array.from(out);
}

/** Un message complet, prêt à écrire sur le port de sortie. */
export function buildDevupdMessage(cmd: number, seq: number, payload: ArrayLike<number> = []): number[] {
  return [
    ...DEVUPD_HEADER,
    cmd & 0x7f,
    seq & 0x7f,
    (seq >> 7) & 0x7f,
    ...pack7(payload),
    0xf7,
  ];
}

export interface DevupdReply {
  cmd: number;
  seq: number;
  status: number;
  payload: Uint8Array;
}

/** Lit une réponse ; `null` si ce n'est pas une réponse `devupd` (autre SysEx, message tronqué). */
export function parseDevupdReply(message: ArrayLike<number>): DevupdReply | null {
  if (message.length < 10) return null;
  for (let i = 0; i < DEVUPD_HEADER.length; i++) if (message[i] !== DEVUPD_HEADER[i]) return null;
  if (message[message.length - 1] !== 0xf7) return null;
  const cmd = message[5];
  if ((cmd & 0x40) === 0) return null;
  const payload = unpack7(Array.prototype.slice.call(message, 8, message.length - 1));
  if (payload.length === 0) return null;
  return {
    cmd: cmd & 0x3f,
    seq: (message[6] & 0x7f) | ((message[7] & 0x7f) << 7),
    status: payload[0],
    payload: payload.subarray(1),
  };
}

/** Charge utile de BEGIN : taille, CRC-32 du fichier, chemin, NUL. */
export function beginPayload(size: number, crc: number, path: string): Uint8Array {
  const name = new TextEncoder().encode(path);
  const out = new Uint8Array(8 + name.length + 1);
  const view = new DataView(out.buffer);
  view.setUint32(0, size >>> 0, true);
  view.setUint32(4, crc >>> 0, true);
  out.set(name, 8);
  return out;
}

/** Charge utile d'un bloc DATA : décalage absolu dans le fichier, puis les octets. */
export function dataPayload(offset: number, chunk: Uint8Array): Uint8Array {
  const out = new Uint8Array(4 + chunk.length);
  new DataView(out.buffer).setUint32(0, offset >>> 0, true);
  out.set(chunk, 4);
  return out;
}

/**
 * Un chemin accepté par l'appareil pour un plugin : `plugins/<fichier>.knl` ou `.op1p`, un seul
 * niveau, pas de nom caché, pas de `te-boot` (le marqueur d'échec de démarrage), au plus 63
 * caractères (la limite de STAT ; BEGIN en tolère 67 avec `.knp`).
 */
export function pluginPathAllowed(path: string): boolean {
  if (path.length === 0 || path.length > 63) return false;
  if (!path.startsWith('plugins/')) return false;
  const name = path.slice('plugins/'.length);
  if (name.length === 0 || name.startsWith('.')) return false;
  if (!/^[A-Za-z0-9_.-]+\.(knl|op1p)$/.test(name)) return false;
  const low = path.toLowerCase();
  return !low.includes('te-boot') && !low.includes('te_boot') && !low.includes('teboot');
}

export interface DevupdFile {
  path: string;
  data: Uint8Array;
}

export type DevupdPhase = 'hello' | 'abort' | 'begin' | 'data' | 'end' | 'commit' | 'done' | 'failed';

export interface DevupdState {
  phase: DevupdPhase;
  fileIndex: number;
  files: number;
  bytesAcked: number;
  bytesTotal: number;
  /** Version du protocole annoncée par l'appareil (0 tant qu'il n'a pas répondu). */
  protocol: number;
  /** Capacités annoncées par l'appareil ; 0 si le cœur est plus ancien et n'en envoie pas. */
  capabilities: number;
  /** Dernier événement lisible, pour le journal. */
  message: string;
  /** Raison de l'échec, vide sinon. */
  failure: string;
}

export interface DevupdOptions {
  /** Messages DATA en vol (l'appareil en file 16 ; le SDK en garde 8). */
  window?: number;
  /** Octets par message DATA (192 dans `op1push.py`). */
  maxData?: number;
  /** Tentatives avant d'abandonner une commande sans réponse. */
  tries?: number;
}

/**
 * La session d'envoi, sans horloge ni port : on lui donne les réponses reçues, elle rend les
 * messages à envoyer. `onTimeout()` dit quoi renvoyer quand rien n'arrive. Tout est donc
 * vérifiable hors matériel, et l'interface n'a qu'à brancher un port MIDI et un minuteur.
 */
export class DevupdSession {
  private readonly files: DevupdFile[];
  private readonly window: number;
  private readonly maxData: number;
  private readonly maxTries: number;
  private seq = 0;
  private tries = 0;
  private pending: { cmd: number; seq: number } | null = null;
  private inflight = new Map<number, number>();
  private nextOffset = 0;
  private acked = 0;
  private waitedForKey = false;
  private state: DevupdState;

  constructor(files: DevupdFile[], options: DevupdOptions = {}) {
    this.files = files;
    this.window = Math.max(1, options.window ?? 8);
    this.maxData = Math.max(1, options.maxData ?? 192);
    this.maxTries = Math.max(1, options.tries ?? 8);
    for (const file of files) {
      if (!pluginPathAllowed(file.path)) throw new Error(`chemin refusé par l'appareil : ${file.path}`);
    }
    this.state = {
      phase: 'hello',
      fileIndex: 0,
      files: files.length,
      bytesAcked: 0,
      bytesTotal: files.reduce((sum, file) => sum + file.data.length, 0),
      protocol: 0,
      capabilities: 0,
      message: 'rien envoyé',
      failure: '',
    };
  }

  get status(): DevupdState {
    return { ...this.state };
  }

  get finished(): boolean {
    return this.state.phase === 'done' || this.state.phase === 'failed';
  }

  /** Premier envoi : HELLO, pour savoir si l'appareil parle ce protocole. */
  start(): number[][] {
    this.state.phase = 'hello';
    return [this.ask(DEVUPD.hello)];
  }

  onReply(reply: DevupdReply): number[][] {
    // Pendant l'envoi des DATA il n'y a pas de commande en attente : chaque bloc est suivi à part.
    if (this.state.phase === 'data' && reply.cmd === DEVUPD.data && this.inflight.has(reply.seq)) {
      this.tries = 0;
      return this.onData(reply);
    }
    const pending = this.pending;
    if (!pending || reply.cmd !== pending.cmd || reply.seq !== pending.seq) {
      // Réponse tardive (renvoi précédent, autre commande) : on l'ignore, la boucle continue.
      return [];
    }
    this.tries = 0;
    switch (this.state.phase) {
      case 'hello':
        return this.onHello(reply);
      case 'abort':
        return this.onAbort(reply);
      case 'begin':
        return this.onBegin(reply);
      case 'data':
        return this.onData(reply);
      case 'end':
        return this.onEnd(reply);
      case 'commit':
        return this.onCommit(reply);
      default:
        return [];
    }
  }

  /** Rien reçu dans le délai : on renvoie ce qui n'est pas confirmé. */
  onTimeout(): number[][] {
    if (this.finished) return [];
    this.tries += 1;
    if (this.tries > this.maxTries) {
      this.fail(`pas de réponse de l'appareil (${this.state.phase})`);
      return [];
    }
    if (this.state.phase === 'data') {
      // Comme `op1push.py` : tout ce qui n'est pas confirmé repart depuis `acked`.
      this.inflight.clear();
      this.nextOffset = this.acked;
      return this.pump();
    }
    const pending = this.pending;
    if (!pending) return [];
    this.pending = { cmd: pending.cmd, seq: this.nextSeq() };
    this.state.message = `renvoi de ${pending.cmd} (essai ${this.tries})`;
    return [buildDevupdMessage(this.pending.cmd, this.pending.seq, this.pendingPayload)];
  }

  private pendingPayload: Uint8Array = new Uint8Array(0);

  private nextSeq(): number {
    this.seq = (this.seq + 1) & 0x3fff;
    return this.seq;
  }

  private ask(cmd: number, payload: Uint8Array = new Uint8Array(0)): number[] {
    this.pending = { cmd, seq: this.nextSeq() };
    this.pendingPayload = payload;
    this.tries = 0;
    return buildDevupdMessage(cmd, this.pending.seq, payload);
  }

  private fail(reason: string): void {
    this.state.phase = 'failed';
    this.state.failure = reason;
    this.state.message = reason;
  }

  private onHello(reply: DevupdReply): number[][] {
    if (reply.status !== 0) {
      this.fail(`HELLO refusé : ${devupdStatusName(reply.status)} (cœur sans update par SysEx ?)`);
      return [];
    }
    const view = new DataView(reply.payload.buffer, reply.payload.byteOffset, reply.payload.byteLength);
    this.state.protocol = reply.payload.length >= 4 ? view.getUint32(0, true) : 0;
    this.state.capabilities = reply.payload.length >= 5 ? reply.payload[4] : 0;
    this.state.message = `protocole ${this.state.protocol}, capacités 0x${this.state.capabilities.toString(16)}`;
    this.state.phase = 'abort';
    return [this.ask(DEVUPD.abort)];   // staging vidé avant d'envoyer, comme le SDK
  }

  private onAbort(reply: DevupdReply): number[][] {
    // Le SDK ne teste pas cet état ; on le note sans s'arrêter, l'appareil est peut-être déjà propre.
    if (reply.status !== 0) this.state.message = `ABORT : ${devupdStatusName(reply.status)}`;
    return this.startFile(0);
  }

  private startFile(index: number): number[][] {
    if (index >= this.files.length) {
      this.state.phase = 'commit';
      this.state.message = 'fichiers déposés, attente de la confirmation sur l\'appareil';
      return [this.ask(DEVUPD.commit)];
    }
    this.state.phase = 'begin';
    this.state.fileIndex = index;
    this.acked = 0;
    this.nextOffset = 0;
    this.inflight.clear();
    const file = this.files[index];
    this.state.message = `${file.path} : ${file.data.length} octets`;
    return [this.ask(DEVUPD.begin, beginPayload(file.data.length, crc32(file.data), file.path))];
  }

  private currentFile(): DevupdFile {
    return this.files[this.state.fileIndex];
  }

  private onBegin(reply: DevupdReply): number[][] {
    if (reply.status !== 0) {
      this.fail(`${this.currentFile().path} : BEGIN refusé (${devupdStatusName(reply.status)})`);
      return [];
    }
    this.state.phase = 'data';
    return this.pump();
  }

  /** Remplit la fenêtre : autant de DATA que la fenêtre le permet, depuis `nextOffset`. */
  private pump(): number[][] {
    const file = this.currentFile();
    const out: number[][] = [];
    while (this.nextOffset < file.data.length && this.inflight.size < this.window) {
      const size = Math.min(this.maxData, file.data.length - this.nextOffset);
      const chunk = file.data.subarray(this.nextOffset, this.nextOffset + size);
      const seq = this.nextSeq();
      this.inflight.set(seq, this.nextOffset);
      this.nextOffset += size;
      out.push(buildDevupdMessage(DEVUPD.data, seq, dataPayload(this.inflight.get(seq) ?? 0, chunk)));
    }
    this.pending = null;
    this.pendingPayload = new Uint8Array(0);
    return out;
  }

  private onData(reply: DevupdReply): number[][] {
    if (!this.inflight.has(reply.seq)) return this.pump();   // réponse d'avant une reprise
    this.inflight.delete(reply.seq);
    const file = this.currentFile();
    if (reply.status === 0 || reply.status === 5) {
      const view = new DataView(reply.payload.buffer, reply.payload.byteOffset, reply.payload.byteLength);
      const written = reply.payload.length >= 4 ? view.getUint32(0, true) : this.acked;
      if (reply.status === 5) {
        // Trou : l'appareil dit où il en est ; on repart de là.
        this.inflight.clear();
        this.nextOffset = Math.min(written, file.data.length);
      }
      this.acked = Math.max(this.acked, Math.min(written, file.data.length));
      this.state.bytesAcked = this.bytesAckedSoFar();
      this.state.message = `${file.path} : ${this.acked}/${file.data.length}`;
    } else {
      this.fail(`${file.path} : DATA refusé (${devupdStatusName(reply.status)})`);
      return [];
    }
    if (this.acked >= file.data.length) {
      this.inflight.clear();
      this.state.phase = 'end';
      return [this.ask(DEVUPD.end)];
    }
    return this.pump();
  }

  private bytesAckedSoFar(): number {
    let total = 0;
    for (let i = 0; i < this.state.fileIndex; i++) total += this.files[i].data.length;
    return total + this.acked;
  }

  private onEnd(reply: DevupdReply): number[][] {
    if (reply.status !== 0) {
      this.fail(`${this.currentFile().path} : END refusé (${devupdStatusName(reply.status)})`);
      return [];
    }
    this.state.message = `${this.currentFile().path} : déposé (${this.currentFile().data.length} octets)`;
    return this.startFile(this.state.fileIndex + 1);
  }

  private onCommit(reply: DevupdReply): number[][] {
    if (reply.status === 0) {
      this.state.phase = 'done';
      this.state.bytesAcked = this.state.bytesTotal;
      this.state.message = `envoyé : ${this.files.length} fichier(s), ${this.state.bytesTotal} octets — T1 a redémarré l'appareil`;
      return [];
    }
    if (reply.status === 9) {
      // L'appareil attend T1 (appliquer) ou T2 (annuler) : on redemande, sans harceler.
      this.waitedForKey = true;
      this.state.message = 'sur l\'appareil : T1 pour appliquer, T2 pour annuler';
      this.state.phase = 'commit';
      return [this.ask(DEVUPD.commit)];
    }
    if (reply.status === 2 && this.waitedForKey) {
      this.fail('annulé sur l\'appareil (T2), rien n\'a été appliqué');
      return [];
    }
    this.fail(`COMMIT refusé (${devupdStatusName(reply.status)})`);
    return [];
  }
}
