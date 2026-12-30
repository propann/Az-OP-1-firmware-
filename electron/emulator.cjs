// Contrôleur de l'émulateur côté processus principal : un worker, des messages, rien de plus.
//
// L'émulateur pèse lourd (module wasm de 45 Mo, NAND de 528 Mo, ~350 Mo de tas). Il ne démarre donc
// que sur demande explicite, jamais au lancement de l'application, et il se met en pause quand la
// fenêtre le demande.

const { Worker } = require('node:worker_threads');
const path = require('node:path');
const fs = require('node:fs');
const { app } = require('electron');

const NAND_BYTES = 553648128;

/** Dossier des fichiers d'émulation : variable d'environnement, sinon l'espace de l'application. */
function emulatorDirectory() {
  const fromEnv = process.env.OP1_EMU_DIR;
  if (fromEnv && fromEnv.trim()) return path.resolve(fromEnv.trim());
  return path.join(app.getPath('userData'), 'emu');
}

/** Ce qui manque pour démarrer : liste lisible, sans lancer l'émulateur. */
function emulatorFiles() {
  const dir = emulatorDirectory();
  const wanted = [
    { name: 'op1emu-web.mjs', role: 'module de l’émulateur' },
    { name: 'op1emu-web.wasm', role: 'code de l’émulateur' },
    { name: 'nand.bin', role: 'image NAND (553 648 128 o)' },
    { name: 'otp.bin', role: 'OTP (8 192 o)' },
    { name: 'bootrom.bin', role: 'boot ROM BF526 (32 768 o)' },
    { name: 'boot.ldr', role: 'loader de boot' },
  ];
  return {
    dir,
    files: wanted.map(item => {
      const file = path.join(dir, item.name);
      let bytes = 0;
      try { bytes = fs.statSync(file).size; } catch { bytes = 0; }
      return { ...item, bytes, present: bytes > 0 };
    }),
    ready: wanted.every(item => {
      try { return fs.statSync(path.join(dir, item.name)).size > 0; } catch { return false; }
    }),
  };
}

let worker = null;
let state = { state: 'arrêté', frames: 0, guestSeconds: 0 };
const listeners = new Set();
const frameListeners = new Set();

/** Abonnement aux images : chaque frame est transmise telle quelle (RGB565). */
function onFrame(listener) {
  frameListeners.add(listener);
  return () => frameListeners.delete(listener);
}

function broadcast(event) {
  state = { ...state, ...event };
  for (const listener of listeners) {
    try { listener(state); } catch { /* un abonné mort ne bloque pas les autres */ }
  }
}

function onState(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function start() {
  if (worker) return { ok: true, already: true };
  const info = emulatorFiles();
  if (!info.ready) return { ok: false, reason: 'fichiers manquants', info };
  const nand = info.files.find(file => file.name === 'nand.bin');
  if (nand.bytes !== NAND_BYTES) {
    return { ok: false, reason: `nand.bin fait ${nand.bytes} octets, attendu ${NAND_BYTES}`, info };
  }

  worker = new Worker(path.join(__dirname, 'emulator-worker.cjs'), {
    workerData: { dir: info.dir },
  });

  worker.on('message', message => {
    if (!message) return;
    if (message.type === 'frame') {
      for (const listener of frameListeners) {
        try { listener({ width: message.width, height: message.height, pixels: message.pixels }); } catch { /* idem */ }
      }
      broadcast({ frames: (state.frames ?? 0) + 1 });
    } else if (message.type === 'status') {
      broadcast({ state: message.state, frames: message.frames ?? state.frames, guestSeconds: message.guestSeconds ?? state.guestSeconds });
    } else if (message.type === 'log') {
      broadcast({ log: message.message });
    } else if (message.type === 'error') {
      broadcast({ state: 'erreur', error: message.message });
    }
  });
  worker.on('error', error => broadcast({ state: 'erreur', error: String(error && error.message ? error.message : error) }));
  worker.on('exit', () => { worker = null; broadcast({ state: 'arrêté' }); });

  worker.postMessage({ type: 'start' });
  broadcast({ state: 'démarrage', frames: 0 });
  return { ok: true, info };
}

function stop() {
  if (!worker) return { ok: true };
  try { worker.postMessage({ type: 'stop' }); } catch { /* déjà mort */ }
  try { worker.terminate(); } catch { /* déjà mort */ }
  worker = null;
  broadcast({ state: 'arrêté' });
  return { ok: true };
}

function key(bank, pin, pressed, delayMs = 0) {
  if (!worker) return { ok: false, reason: 'émulateur arrêté' };
  worker.postMessage({ type: 'key', bank, pin, pressed, delayMs });
  return { ok: true };
}

function status() {
  return { ...state, running: Boolean(worker), ...emulatorFiles() };
}

module.exports = { start, stop, key, status, onState, onFrame, emulatorFiles, emulatorDirectory };
