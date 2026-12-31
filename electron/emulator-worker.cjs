// Worker d'émulation : le module WebAssembly d'op1emu tourne ici, pas dans le processus principal.
//
// Deux transports, une seule logique d'émulation :
// - fil d'exécution (worker_threads) : OP1_EMU_TRANSPORT absent ;
// - processus Node fils (stdio JSON) : OP1_EMU_TRANSPORT=stdio — le mode que l'atelier utilise.
//   Le tas du V8 d'Electron explose sur le module wasm scindé (crash natif mesuré à ~1,1 Go de
//   tas vif, deux fois le RSS total du même boot sous Node 26) : le processus fils donne à
//   l'émulateur le V8 de Node, et un crash de l'émulateur ne tue plus l'atelier.
//
// Ce que le worker reçoit : {type:'start'}, {type:'stop'}, {type:'key'}, {type:'pause'}.
// Ce qu'il envoie : {type:'status'}, {type:'frame', width, height, pixels} (RGB565, transféré),
// {type:'log'}, {type:'error'}.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const IN_CHILD = process.env.OP1_EMU_TRANSPORT === 'stdio';
const parentPort = IN_CHILD ? null : require('node:worker_threads').parentPort;
const workerData = IN_CHILD
  ? { dir: process.env.OP1_EMU_DIR, ldr: process.env.OP1_EMU_LDR || 'boot.ldr' }
  : require('node:worker_threads').workerData;

const DETERMINISTIC = 1;
const NAND_SNAPSHOT = 2;
const FRAME_INTERVAL_MS = 80; // ~12 images par seconde suffisent pour un écran de 320 × 160

const NAND_BYTES = 553648128;
const OTP_BYTES = 8192;

let op1 = null;
let running = false;
let lastFrameAt = 0;
let frames = 0;

const say = (message) => send('log', { message: String(message) });

/** Envoyer un message au parent : postMessage (fil) ou ligne JSON sur stdout (processus fils). */
function send(type, extra = {}) {
  if (IN_CHILD) {
    const payload = { type, ...extra };
    if (payload.pixels) payload.pixels = Buffer.from(payload.pixels).toString('base64');
    process.stdout.write(`${JSON.stringify(payload)}\n`);
  } else {
    parentPort.postMessage({ type, ...extra });
  }
}

// Journal fichier de diagnostic (OP1_EMU_DIAG) : survit à un crash du processus.
const diagPath = process.env.OP1_EMU_DIAG ? path.resolve(process.env.OP1_EMU_DIAG) : null;
function diag(step) {
  if (!diagPath) return;
  try {
    const v8 = require('node:v8');
    const h = v8.getHeapStatistics();
    const mu = process.memoryUsage();
    fs.appendFileSync(diagPath,
      `${new Date().toISOString()} ${step} limite=${Math.round(h.heap_size_limit / 1048576)}Mo ` +
      `heap=${Math.round(mu.heapUsed / 1048576)}Mo rss=${Math.round(mu.rss / 1048576)}Mo externe=${Math.round(mu.external / 1048576)}Mo\n`);
  } catch { /* le diagnostic ne doit jamais casser le worker */ }
}

/** Monter le dossier de travail comme racine du FS émulé (NODEFS ne résout pas /hostC:/…). */
function mountDirectory(FS, hostPath, target) {
  FS.mkdir(target);
  FS.mount(FS.filesystems.NODEFS, { root: hostPath.split(path.sep).join('/') }, target);
}

async function start() {
  if (running) return;

  const dir = workerData.dir;
  const files = {
    module: path.join(dir, 'op1emu-web.mjs'),
    nand: path.join(dir, 'nand.bin'),
    otp: path.join(dir, 'otp.bin'),
    bootrom: path.join(dir, 'bootrom.bin'),
    ldr: path.join(dir, workerData.ldr || 'boot.ldr'),
  };

  for (const [name, file] of Object.entries(files)) {
    if (!fs.existsSync(file)) throw new Error(`${name} manquant dans ${dir}`);
  }
  const nandSize = fs.statSync(files.nand).size;
  if (nandSize !== NAND_BYTES) throw new Error(`nand.bin fait ${nandSize} octets, attendu ${NAND_BYTES}`);
  if (fs.statSync(files.otp).size !== OTP_BYTES) throw new Error('otp.bin doit faire 8 192 octets');

  diag('start');
  send('status', { state: 'chargement', dir });
  const createOp1 = (await import(pathToFileURL(files.module).href)).default;

  diag('module importe');
  op1 = await createOp1({
    print: line => say(line),
    printErr: line => say(line),
  });

  op1.onFrame = (pointer, width, height) => {
    const now = Date.now();
    if (now - lastFrameAt < FRAME_INTERVAL_MS) return;
    lastFrameAt = now;
    frames += 1;
    // RGB565 : on transmet tel quel, le rendu convertit. Copie, car le tampon est réutilisé.
    const bytes = new Uint8Array(op1.HEAPU8.subarray(pointer, pointer + width * height * 2));
    send('frame', { width, height, pixels: bytes.buffer });
    if (frames === 1) say(`première frame ${width}×${height}`);
  };

  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'op1-atelier-'));
  fs.copyFileSync(files.otp, path.join(work, 'otp.bin'));
  fs.copyFileSync(files.bootrom, path.join(work, 'bootrom.bin'));
  fs.copyFileSync(files.ldr, path.join(work, 'prog.ldr'));

  const { FS } = op1;
  mountDirectory(FS, dir, '/store');
  mountDirectory(FS, work, '/data');
  FS.chdir('/data');

  diag('createOp1 ok');
  const nand = op1.stringToNewUTF8('/store/nand.bin');
  const ldr = op1.stringToNewUTF8('/data/prog.ldr');
  // Anneau audio de 20 ms : le firmware peut se bloquer sur un anneau que personne ne
  // vide (voir boot.mjs de l'émulateur). onAudio accumule le SPORT float32 stéréo et
  // l'expédie au panneau par salves (~100 ms invité) ; la consommation est rapportée
  // au module pour que l'anneau tourne.
  let audioTotal = 0;
  let audioSalvo = [];
  op1.onAudio = (pointer, count) => {
    audioSalvo.push(new Float32Array(op1.HEAPU8.buffer, pointer, count * 2).slice());
    audioTotal += count;
    op1._op1_audio_report(audioTotal, 1);
    if (audioSalvo.reduce((n, c) => n + c.length, 0) >= 4410 * 2) {
      const floats = audioSalvo.reduce((n, c) => n + c.length, 0);
      const pcm = new Float32Array(floats);
      let off = 0;
      for (const c of audioSalvo) { pcm.set(c, off); off += c.length; }
      audioSalvo = [];
      send('audio', { frames: audioTotal, pcm: Buffer.from(pcm.buffer).toString('base64') });
    }
  };
  const started = op1._op1_start(nand, ldr, DETERMINISTIC | NAND_SNAPSHOT, 0, 20);
  op1._free(nand);
  op1._free(ldr);
  if (started !== 0) throw new Error("op1_start a échoué");

  diag('op1_start ok');
  op1._op1_accel(100, -100, 500);
  op1._op1_volume(128);
  // Tier chaud : les blocs démarrés 100 fois passent au pipeline optimisé (léger) —
  // ~10 % plus vite en régime établi (mesuré 2026-12-30 : 1,38× du temps réel contre
  // 1,54× sans), au prix d'un boot un peu plus long.
  op1._op1_tiering(100, 0);
  op1._op1_light_tier1(1);

  running = true;
  send('status', { state: 'en marche', dir });
  pump();
}

/** Un slice à la fois, en rendant la main entre deux : le worker reste réactif aux touches. */
function pump() {
  if (!running || !op1) return;
  setImmediate(() => {
    try {
      if (frames > 0 && frames % 20 === 0) diag(`pump frame=${frames}`);
      if (op1._op1_step(100) < 0) {
        running = false;
        send('status', { state: 'terminé', frames });
        return;
      }
    } catch (error) {
      running = false;
      send('error', { message: `slice : ${error && error.message ? error.message : error}` });
      return;
    }
    pump();
  });
}

function stop() {
  running = false;
  op1 = null;
  send('status', { state: 'arrêté', frames });
}

function onMessage(message) {
  if (!message || typeof message !== 'object') return;
  try {
    if (message.type === 'start') {
      start().catch(error => send('error', { message: String(error && error.message ? error.message : error) }));
    } else if (message.type === 'stop') {
      stop();
      if (IN_CHILD) process.exit(0);
    } else if (message.type === 'key') {
      if (!op1 || !running) return;
      const { bank, pin, pressed, delayMs } = message;
      op1._op1_key(Number(bank), Number(pin), pressed ? 1 : 0, Number(delayMs ?? 0));
    } else if (message.type === 'tap') {
      // Impulsion : pressée maintenant, relâchée holdMs plus tard en temps invité — la recette
      // prouvée en headless (boot.mjs) : un appui-relâchement instantané peut être manqué par le
      // balayage TWI du firmware, il faut tenir la touche un peu.
      // op1_key(bank, pin, pressed, delayMs) : delayMs est RELATIF (« après le prochain
      // regard du CPU »), pas un horodatage invité — lui passer l'horloge invité repoussait
      // le tap après la fin du run (la touche n'atterrissait jamais).
      if (!op1 || !running) return;
      const nowMs = op1._op1_guest_ns() / 1e6;
      const hold = Number(message.holdMs ?? 150);
      op1._op1_key(Number(message.bank), Number(message.pin), 1, 0);
      op1._op1_key(Number(message.bank), Number(message.pin), 0, hold);
      say(`tap bank=${message.bank} pin=${message.pin} a ${(nowMs / 1000).toFixed(2)} s invitees (relache a +${hold} ms)`);
    } else if (message.type === 'frames') {
      send('status', { state: running ? 'en marche' : 'arrêté', frames, guestSeconds: op1 ? op1._op1_guest_ns() / 1e9 : 0 });
    }
  } catch (error) {
    send('error', { message: String(error && error.message ? error.message : error) });
  }
}

if (IN_CHILD) {
  // Processus fils : lignes JSON sur stdin, une commande par ligne.
  process.stdin.setEncoding('utf8');
  let buffer = '';
  process.stdin.on('data', chunk => {
    buffer += chunk;
    let cut = buffer.indexOf('\n');
    while (cut >= 0) {
      const line = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 1);
      if (line.trim()) {
        try { onMessage(JSON.parse(line)); } catch { /* ligne illisible : ignorée */ }
      }
      cut = buffer.indexOf('\n');
    }
  });
  process.stdin.on('end', () => process.exit(0));
  process.on('disconnect', () => process.exit(0));
} else {
  parentPort.on('message', onMessage);
}
