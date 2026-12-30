// Contrôleur de l'émulateur côté processus principal : un processus Node fils, des messages, rien de plus.
//
// L'émulateur pèse lourd (module wasm de 45 Mo, NAND de 528 Mo, ~350 Mo de tas). Il ne démarre donc
// que sur demande explicite, jamais au lancement de l'application, et il se met en pause quand la
// fenêtre le demande.
//
// Pourquoi un processus fils et non un fil d'exécution : le V8 d'Electron 33 crashe en natif
// (tas à ~1,1 Go, « JavaScript heap out of memory ») sur le boot du firmware avec le module
// recompilé — le même boot tient en 539 Mo de RSS sous le Node 26 de la machine. Le fils
// donne à l'émulateur ce V8-là, et un crash de l'émulateur ne tue plus l'atelier.

const { spawn } = require('node:child_process');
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

/** Nom du LDR à booter : OP1_EMU_LDR (ex. boot245.ldr pour le firmware 2.45), sinon boot.ldr. */
function ldrName() {
  const fromEnv = process.env.OP1_EMU_LDR;
  if (fromEnv && fromEnv.trim()) return path.basename(fromEnv.trim());
  return 'boot.ldr';
}

/** Ce qui manque pour démarrer : liste lisible, sans lancer l'émulateur. */
function emulatorFiles() {
  const dir = emulatorDirectory();
  // op1emu-web.deferred.wasm n'existe que dans les builds scindés (wasm-split) : facultatif.
  const wanted = [
    { name: 'op1emu-web.mjs', role: 'module de l’émulateur' },
    { name: 'op1emu-web.wasm', role: 'code de l’émulateur' },
    { name: 'nand.bin', role: 'image NAND (553 648 128 o)' },
    { name: 'otp.bin', role: 'OTP (8 192 o)' },
    { name: 'bootrom.bin', role: 'boot ROM BF526 (32 768 o)' },
    { name: ldrName(), role: 'loader de boot' },
    { name: 'op1emu-web.deferred.wasm', role: 'partie différée du module scindé (facultative)', required: false },
  ];
  return {
    dir,
    ldr: ldrName(),
    files: wanted.map(item => {
      const file = path.join(dir, item.name);
      let bytes = 0;
      try { bytes = fs.statSync(file).size; } catch { bytes = 0; }
      return { ...item, bytes, present: bytes > 0 };
    }),
    ready: wanted.filter(item => item.required !== false).every(item => {
      try { return fs.statSync(path.join(dir, item.name)).size > 0; } catch { return false; }
    }),
  };
}

let child = null;
let state = { state: 'arrêté', frames: 0, guestSeconds: 0 };
const listeners = new Set();
const frameListeners = new Set();

/** Un message venant du processus fils : mêmes types que l'ancien fil d'exécution. */
function handle(message) {
  if (!message) return;
  if (message.type === 'frame') {
    let pixels = message.pixels;
    if (typeof pixels === 'string') {
      const buf = Buffer.from(pixels, 'base64');
      pixels = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    }
    for (const listener of frameListeners) {
      try { listener({ width: message.width, height: message.height, pixels }); } catch { /* idem */ }
    }
    broadcast({ frames: (state.frames ?? 0) + 1 });
  } else if (message.type === 'status') {
    broadcast({ state: message.state, frames: message.frames ?? state.frames, guestSeconds: message.guestSeconds ?? state.guestSeconds });
  } else if (message.type === 'log') {
    broadcast({ log: message.message });
  } else if (message.type === 'error') {
    broadcast({ state: 'erreur', error: message.message });
  }
}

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
  if (child) return { ok: true, already: true };
  const info = emulatorFiles();
  if (!info.ready) return { ok: false, reason: 'fichiers manquants', info };
  const nand = info.files.find(file => file.name === 'nand.bin');
  if (nand.bytes !== NAND_BYTES) {
    return { ok: false, reason: `nand.bin fait ${nand.bytes} octets, attendu ${NAND_BYTES}`, info };
  }

  const nodeBin = process.env.OP1_EMU_NODE && process.env.OP1_EMU_NODE.trim()
    ? process.env.OP1_EMU_NODE.trim()
    : 'node';
  try {
    child = spawn(nodeBin, [path.join(__dirname, 'emulator-worker.cjs')], {
      env: {
        ...process.env,
        OP1_EMU_TRANSPORT: 'stdio',
        OP1_EMU_DIR: info.dir,
        OP1_EMU_LDR: info.ldr,
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  } catch (error) {
    child = null;
    return { ok: false, reason: `node introuvable (${nodeBin}) : ${error.message}`, info };
  }

  let buffer = '';
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', chunk => {
    buffer += chunk;
    let cut = buffer.indexOf('\n');
    while (cut >= 0) {
      const line = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 1);
      if (line.trim()) {
        try { handle(JSON.parse(line)); } catch { /* ligne illisible : ignorée */ }
      }
      cut = buffer.indexOf('\n');
    }
  });
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', chunk => broadcast({ log: String(chunk).trim() }));
  child.on('error', error => {
    child = null;
    broadcast({ state: 'erreur', error: `node introuvable : ${error.message}` });
  });
  child.on('exit', (code) => {
    child = null;
    broadcast({ state: 'arrêté', exitCode: code });
  });

  child.stdin.write(`${JSON.stringify({ type: 'start' })}\n`);
  broadcast({ state: 'démarrage', frames: 0 });
  return { ok: true, info };
}

function stop() {
  if (!child) return { ok: true };
  try { child.stdin.write(`${JSON.stringify({ type: 'stop' })}\n`); } catch { /* déjà mort */ }
  try { child.kill(); } catch { /* déjà mort */ }
  child = null;
  broadcast({ state: 'arrêté' });
  return { ok: true };
}

function key(bank, pin, pressed, delayMs = 0) {
  if (!child) return { ok: false, reason: 'émulateur arrêté' };
  try { child.stdin.write(`${JSON.stringify({ type: 'key', bank, pin, pressed, delayMs })}\n`); }
  catch { return { ok: false, reason: 'émulateur arrêté' }; }
  return { ok: true };
}

/** Impulsion clavier : pressée maintenant, relâchée holdMs plus tard (temps invité). */
function tap(bank, pin, holdMs = 150) {
  if (!child) return { ok: false, reason: 'émulateur arrêté' };
  try { child.stdin.write(`${JSON.stringify({ type: 'tap', bank, pin, holdMs })}\n`); }
  catch { return { ok: false, reason: 'émulateur arrêté' }; }
  return { ok: true };
}

function status() {
  return { ...state, running: Boolean(child), ...emulatorFiles() };
}

module.exports = { start, stop, key, tap, status, onState, onFrame, emulatorFiles, emulatorDirectory };
