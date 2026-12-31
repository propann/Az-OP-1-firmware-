import { describe, expect, it } from 'vitest';
import {
  DEVUPD,
  DevupdSession,
  beginPayload,
  buildDevupdMessage,
  devupdStatusName,
  pack7,
  parseDevupdReply,
  pluginPathAllowed,
  unpack7,
  type DevupdReply,
} from './devupd';

const hex = (bytes: ArrayLike<number>) => Array.from(bytes, byte => (byte & 0xff).toString(16).padStart(2, '0')).join('').toUpperCase();

function bytes(count: number, seed = 1): Uint8Array {
  const out = new Uint8Array(count);
  let value = seed;
  for (let i = 0; i < count; i++) {
    value = (value * 1103515245 + 12345) & 0x7fffffff;
    out[i] = (value >> 16) & 0xff;
  }
  return out;
}

/** Réponse de l'appareil : même trame, `cmd | 0x40`, état puis charge utile. */
function replyMessage(cmd: number, seq: number, status: number, payload: ArrayLike<number> = []): number[] {
  return buildDevupdMessage(cmd | 0x40, seq, [status, ...Array.from(payload)]);
}

function u32(value: number): number[] {
  return [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >> 24) & 0xff];
}

function readU32(bytes: ArrayLike<number>, offset = 0): number {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

/**
 * L'appareil, simulé d'après `op1push.py` et `docs/inventory.md` : il compte les octets écrits,
 * répond 5 quand un bloc arrive après un trou, et ne redémarre qu'après une confirmation.
 */
class FakeOp1 {
  written = 0;
  staged = new Map<string, { size: number; crc: number; data: Uint8Array }>();
  started: { path: string; size: number; crc: number } | null = null;
  buffer = new Uint8Array(0);
  commitWaits = 2;
  beginStatus = 0;
  dropOffset: number | null = null;
  dropped = false;

  constructor(readonly options: { capabilities?: number } = {}) {}

  receive(message: number[]): DevupdReply[] {
    const cmd = message[5] & 0x3f;
    const seq = (message[6] & 0x7f) | ((message[7] & 0x7f) << 7);
    const payload = unpack7(message.slice(8, message.length - 1));
    if (cmd === DEVUPD.hello) return [this.parse(replyMessage(cmd, seq, 0, [...u32(1), this.options.capabilities ?? 0x03]))];
    if (cmd === DEVUPD.abort) {
      this.started = null;
      this.staged.clear();
      return [this.parse(replyMessage(cmd, seq, 0))];
    }
    if (cmd === DEVUPD.begin) {
      if (this.beginStatus !== 0) return [this.parse(replyMessage(cmd, seq, this.beginStatus))];
      const size = readU32(payload, 0);
      const crc = readU32(payload, 4);
      const path = new TextDecoder().decode(payload.slice(8)).replace(/\u0000+$/, '');
      this.started = { path, size, crc };
      this.written = 0;
      this.buffer = new Uint8Array(size);
      return [this.parse(replyMessage(cmd, seq, 0))];
    }
    if (cmd === DEVUPD.data) {
      const offset = readU32(payload, 0);
      if (this.dropOffset !== null && offset === this.dropOffset && !this.dropped) {
        this.dropped = true;
        return [];   // message perdu : aucune réponse, comme sur un câble qui hoquette
      }
      if (!this.started) return [this.parse(replyMessage(cmd, seq, 2))];
      const chunk = payload.slice(4);
      if (offset > this.written) return [this.parse(replyMessage(cmd, seq, 5, u32(this.written)))];
      if (offset + chunk.length <= this.written) return [this.parse(replyMessage(cmd, seq, 0, u32(this.written)))];
      this.buffer.set(chunk, offset);
      this.written = offset + chunk.length;
      return [this.parse(replyMessage(cmd, seq, 0, u32(this.written)))];
    }
    if (cmd === DEVUPD.end) {
      if (!this.started) return [this.parse(replyMessage(cmd, seq, 2))];
      const file = this.started;
      this.staged.set(file.path, { size: file.size, crc: file.crc, data: this.buffer.slice(0, this.written) });
      this.started = null;
      return [this.parse(replyMessage(cmd, seq, 0))];
    }
    if (cmd === DEVUPD.commit) {
      if (this.commitWaits > 0) {
        this.commitWaits -= 1;
        return [this.parse(replyMessage(cmd, seq, 9))];
      }
      return [this.parse(replyMessage(cmd, seq, 0))];
    }
    return [this.parse(replyMessage(cmd, seq, 1))];
  }

  private parse(message: number[]): DevupdReply {
    const parsed = parseDevupdReply(message);
    if (!parsed) throw new Error('réponse fabriquée illisible');
    return parsed;
  }
}

/** Fait tourner la session contre l'appareil simulé, comme le fera l'interface avec un port MIDI. */
function run(session: DevupdSession, op1: FakeOp1, maxSteps = 4000): void {
  let outgoing = session.start();
  for (let step = 0; step < maxSteps && !session.finished; step++) {
    if (outgoing.length === 0) {
      outgoing = session.onTimeout();
      continue;
    }
    const messages = outgoing;
    outgoing = [];
    for (const message of messages) {
      for (const reply of op1.receive(message)) outgoing.push(...session.onReply(reply));
    }
  }
}

describe('trame devupd', () => {
  it('empaquette les 8 bits en 7 bits comme le SDK', () => {
    // Vecteur calculé avec tools/op1push.py du SDK 3.3.3 : pack7(bytes(range(10))).
    expect(hex(pack7([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]))).toBe('000001020304050600070809');
    expect(Array.from(unpack7(pack7([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('allonge un octet sur huit et replie les groupes incomplets', () => {
    expect(pack7([])).toEqual([]);
    expect(pack7([0xff])).toEqual([0x01, 0x7f]);
    expect(pack7([0x00, 0x80])).toEqual([0x02, 0x00, 0x00]);
    expect(Array.from(unpack7([0x02, 0x00]))).toEqual([0x00]);
  });

  it('écrit les mêmes messages que le host de référence', () => {
    expect(hex(buildDevupdMessage(DEVUPD.hello, 0))).toBe('F00020767D010000F7');
    expect(hex(buildDevupdMessage(DEVUPD.abort, 7))).toBe('F00020767D060700F7');
    // Vecteur réel : le .knl du plugin rythmes (47 336 octets, CRC-32 0xC83AA83C).
    const begin = buildDevupdMessage(DEVUPD.begin, 5, beginPayload(47336, 0xc83aa83c, 'plugins/rythmes.knl'));
    expect(begin.length).toBe(41);
    expect(hex(begin)).toBe('F00020767D02050023683800003C283A0148706C7567696E00732F727974686D0065732E6B6E6C00F7');
  });

  it('relit une réponse et refuse le reste', () => {
    const reply = parseDevupdReply(replyMessage(DEVUPD.hello, 300, 0, [...u32(1), 0x03]));
    expect(reply).not.toBeNull();
    expect(reply?.cmd).toBe(DEVUPD.hello);
    expect(reply?.seq).toBe(300);
    expect(reply?.status).toBe(0);
    expect(Array.from(reply?.payload ?? [])).toEqual([1, 0, 0, 0, 3]);
    expect(parseDevupdReply([0xf0, 0x7e, 0x7f, 0x06, 0x01, 0xf7])).toBeNull();   // demande d'identité
    expect(parseDevupdReply([])).toBeNull();
    expect(parseDevupdReply(buildDevupdMessage(DEVUPD.hello, 0))).toBeNull();      // requête, pas réponse
    expect(devupdStatusName(9)).toBe('wait key');
    expect(devupdStatusName(42)).toBe('état 42');
  });

  it('n\'accepte que les chemins de plugin que l\'appareil prend', () => {
    expect(pluginPathAllowed('plugins/rythmes.knl')).toBe(true);
    expect(pluginPathAllowed('plugins/mon_plugin.op1p')).toBe(true);
    for (const refused of ['content/x.knl', 'plugins/.boot.knl', 'plugins/../x.knl', 'plugins/x.txt', 'plugins/x.knl/', 'plugins/te-boot.knl', '']) {
      expect(pluginPathAllowed(refused), refused).toBe(false);
    }
    expect(pluginPathAllowed(`plugins/${'a'.repeat(60)}.knl`)).toBe(false);   // au-delà de 63 caractères
  });
});

describe('session d\'installation', () => {
  it('dépose deux fichiers entiers et attend la confirmation', () => {
    const knl = { path: 'plugins/rythmes.knl', data: bytes(47336, 7) };
    const small = { path: 'plugins/mini.knl', data: bytes(500, 11) };
    const session = new DevupdSession([knl, small]);
    const op1 = new FakeOp1();
    run(session, op1);
    const state = session.status;
    expect(state.failure).toBe('');
    expect(state.phase).toBe('done');
    expect(state.protocol).toBe(1);
    expect(state.capabilities).toBe(0x03);
    expect(state.bytesTotal).toBe(47836);
    expect(state.bytesAcked).toBe(47836);
    // Chaque fichier est arrivé chez l'appareil tel qu'il a été envoyé, taille et CRC compris.
    for (const file of [knl, small]) {
      const staged = op1.staged.get(file.path);
      expect(staged, file.path).toBeDefined();
      expect(staged?.size).toBe(file.data.length);
      expect(Array.from(staged?.data ?? [])).toEqual(Array.from(file.data));
    }
  });

  it('repart de l\'octet confirmé quand un bloc se perd', () => {
    const file = { path: 'plugins/gros.knl', data: bytes(2000, 3) };
    const session = new DevupdSession([file]);
    const op1 = new FakeOp1();
    op1.dropOffset = 192;                 // le deuxième bloc disparaît
    run(session, op1);
    expect(op1.dropped).toBe(true);
    expect(session.status.phase).toBe('done');
    expect(Array.from(op1.staged.get(file.path)?.data ?? [])).toEqual(Array.from(file.data));
  });

  it('ne renvoie pas la fenêtre entière mais seulement ce qui manque', () => {
    const file = { path: 'plugins/gros.knl', data: bytes(2000, 5) };
    const session = new DevupdSession([file], { window: 4 });
    const op1 = new FakeOp1();
    op1.dropOffset = 768;                 // cinquième bloc perdu : la fenêtre a déjà avancé
    run(session, op1);
    expect(session.status.phase).toBe('done');
    expect(session.status.failure).toBe('');
  });

  it('s\'arrête net quand l\'appareil refuse un chemin', () => {
    const session = new DevupdSession([{ path: 'plugins/inconnu.knl', data: bytes(64) }]);
    const op1 = new FakeOp1();
    op1.beginStatus = 3;                  // path
    run(session, op1);
    const state = session.status;
    expect(state.phase).toBe('failed');
    expect(state.failure).toContain('BEGIN refusé');
    expect(state.failure).toContain('path');
  });

  it('abandonne après huit essais sans réponse', () => {
    const session = new DevupdSession([{ path: 'plugins/x.knl', data: bytes(64) }]);
    session.start();
    let outgoing: number[][] = [];
    for (let attempt = 0; attempt < 9; attempt++) outgoing = session.onTimeout();
    expect(outgoing).toEqual([]);
    expect(session.status.phase).toBe('failed');
    expect(session.status.failure).toContain('pas de réponse');
  });

  it('note une annulation sur l\'appareil, sans prétendre que c\'est passé', () => {
    const session = new DevupdSession([{ path: 'plugins/x.knl', data: bytes(64) }]);
    const seqOf = (message: number[]) => (message[6] & 0x7f) | ((message[7] & 0x7f) << 7);
    const answer = (cmd: number, outgoing: number[][], status: number, payload: number[] = []): DevupdReply => ({
      cmd,
      seq: seqOf(outgoing[0]),
      status,
      payload: Uint8Array.from(payload),
    });

    let outgoing = session.start();                                      // HELLO
    outgoing = session.onReply(answer(DEVUPD.hello, outgoing, 0, [1, 0, 0, 0, 3]));
    expect(outgoing.length).toBe(1);                                     // ABORT
    outgoing = session.onReply(answer(DEVUPD.abort, outgoing, 0, [0]));
    expect(outgoing.length).toBe(1);                                     // BEGIN
    outgoing = session.onReply(answer(DEVUPD.begin, outgoing, 0, [0]));
    expect(outgoing.length).toBe(1);                                     // premier DATA
    outgoing = session.onReply(answer(DEVUPD.data, outgoing, 0, u32(64)));   // tout le fichier d'un coup
    expect(outgoing.length).toBe(1);                                     // END
    outgoing = session.onReply(answer(DEVUPD.end, outgoing, 0, [0]));
    expect(outgoing.length).toBe(1);                                     // COMMIT
    expect(session.status.phase).toBe('commit');
    outgoing = session.onReply(answer(DEVUPD.commit, outgoing, 9));
    expect(session.status.message).toContain('T1');                      // il attend la touche
    session.onReply(answer(DEVUPD.commit, outgoing, 2));                 // T2
    expect(session.status.phase).toBe('failed');
    expect(session.status.failure).toContain('annulé');
  });
});
