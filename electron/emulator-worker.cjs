// Worker d'émulation : le module WebAssembly d'op1emu tourne ici, pas dans le processus principal.
//
// Pourquoi un worker : un slice `op1_step(100)` peut durer plusieurs secondes quand l'émulateur
// compile un bloc. Dans le processus principal, la fenêtre se figerait à chaque fois.
//
// Ce que le worker reçoit : {type:'start'}, {type:'stop'}, {type:'key'}, {type:'pause'}.
// Ce qu'il envoie : {type:'status'}, {type:'frame', width, height, pixels} (RGB565, transféré),
// {type:'log'}, {type:'error'}.

const { parentPort, workerData } = require('node:worker_threads');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const DETERMINISTIC = 1;
const NAND_SNAPSHOT = 2;
const FRAME_INTERVAL_MS = 80; // ~12 images par seconde suffisent pour un écran de 320 × 160

const NAND_BYTES = 553648128;
const OTP_BYTES = 8192;

let op1 = null;
let running = false;
let lastFrameAt = 0;
let frames = 0;

const say = (message) => parentPort.postMessage({ type: 'log', message: String(message) });

function send(type, extra = {}) {
  parentPort.postMessage({ type, ...extra });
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
    ldr: path.join(dir, 'boot.ldr'),
  };

  for (const [name, file] of Object.entries(files)) {
    if (!fs.existsSync(file)) throw new Error(`${name} manquant dans ${dir}`);
  }
  const nandSize = fs.statSync(files.nand).size;
  if (nandSize !== NAND_BYTES) throw new Error(`nand.bin fait ${nandSize} octets, attendu ${NAND_BYTES}`);
  if (fs.statSync(files.otp).size !== OTP_BYTES) throw new Error('otp.bin doit faire 8 192 octets');

  send('status', { state: 'chargement', dir });
  const createOp1 = (await import(pathToFileURL(files.module).href)).default;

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
    send('frame', { width, height, pixels: bytes.buffer }, [bytes.buffer]);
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

  const nand = op1.stringToNewUTF8('/store/nand.bin');
  const ldr = op1.stringToNewUTF8('/data/prog.ldr');
  const started = op1._op1_start(nand, ldr, DETERMINISTIC | NAND_SNAPSHOT, 0, 0);
  op1._free(nand);
  op1._free(ldr);
  if (started !== 0) throw new Error("op1_start a échoué");

  op1._op1_accel(100, -100, 500);
  op1._op1_volume(128);

  running = true;
  send('status', { state: 'en marche', dir });
  pump();
}

/** Un slice à la fois, en rendant la main entre deux : le worker reste réactif aux touches. */
function pump() {
  if (!running || !op1) return;
  setImmediate(() => {
    try {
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

parentPort.on('message', (message) => {
  if (!message || typeof message !== 'object') return;
  try {
    if (message.type === 'start') {
      start().catch(error => send('error', { message: String(error && error.message ? error.message : error) }));
    } else if (message.type === 'stop') {
      stop();
    } else if (message.type === 'key') {
      if (!op1 || !running) return;
      const { bank, pin, pressed, delayMs } = message;
      op1._op1_key(Number(bank), Number(pin), pressed ? 1 : 0, Number(delayMs ?? 0));
    } else if (message.type === 'frames') {
      send('status', { state: running ? 'en marche' : 'arrêté', frames, guestSeconds: op1 ? op1._op1_guest_ns() / 1e9 : 0 });
    }
  } catch (error) {
    send('error', { message: String(error && error.message ? error.message : error) });
  }
});
