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
function emulatorFiles(dirOverride, ldrOverride) {
  const dir = dirOverride ? path.resolve(dirOverride) : emulatorDirectory();
  const ldr = ldrOverride ? path.basename(ldrOverride) : ldrName();
  // op1emu-web.deferred.wasm n'existe que dans les builds scindés (wasm-split) : facultatif.
  const wanted = [
    { name: 'op1emu-web.mjs', role: 'module de l’émulateur' },
    { name: 'op1emu-web.wasm', role: 'code de l’émulateur' },
    { name: 'nand.bin', role: 'image NAND (553 648 128 o)' },
    { name: 'otp.bin', role: 'OTP (8 192 o)' },
    { name: 'bootrom.bin', role: 'boot ROM BF526 (32 768 o)' },
    { name: ldr, role: 'loader de boot' },
    { name: 'op1emu-web.deferred.wasm', role: 'partie différée du module scindé (facultative)', required: false },
  ];
  return {
    dir,
    ldr,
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

/**
 * Le banc de firmwares : la liste de ce qu'on peut booter, lue depuis `profiles.json`
 * dans le dossier d'émulation (hors dépôt, propre à la machine). Chaque profil :
 * { id, label, note, dir, ldr } — `dir` relatif au dossier d'émulation. La disponibilité
 * (fichiers présents, NAND à la bonne taille) est vérifiée avant affichage.
 */
function emulatorProfiles() {
  const base = emulatorDirectory();
  const file = path.join(base, 'profiles.json');
  let entries = [];
  try {
    entries = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(entries)) entries = [];
  } catch { /* pas de profiles.json : banc vide, l'onglet l'explique */ }
  return entries
    .filter(entry => entry && typeof entry.id === 'string' && entry.dir && entry.ldr)
    .map(entry => {
      const dir = path.isAbsolute(entry.dir) ? entry.dir : path.join(base, entry.dir);
      const info = emulatorFiles(dir, entry.ldr);
      return {
        id: entry.id,
        label: typeof entry.label === 'string' ? entry.label : entry.id,
        note: typeof entry.note === 'string' ? entry.note : '',
        dir,
        ldr: info.ldr,
        ready: info.ready,
        missing: info.files.filter(f => !f.present && f.required !== false).map(f => f.name),
      };
    });
}

let child = null;
let runningInfo = null; // ce qui tourne vraiment (profil ou variables d'env)
let state = { state: 'arrêté', frames: 0, guestSeconds: 0 };
const listeners = new Set();
const frameListeners = new Set();
const audioListeners = new Set();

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
  } else if (message.type === 'audio') {
    // SPORT float32 stéréo en base64 : on transmet tel quel au panneau qui le joue,
    // et le compteur de salves rend le flux audible visible dans l'état.
    for (const listener of audioListeners) {
      try { listener({ frames: message.frames, pcm: message.pcm }); } catch { /* idem */ }
    }
    broadcast({ audioSalves: (state.audioSalves ?? 0) + 1, audioFrames: message.frames });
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

/** Abonnement au SPORT (float32 stéréo, base64) : le panneau le joue. */
function onAudio(listener) {
  audioListeners.add(listener);
  return () => audioListeners.delete(listener);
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

/** Départ : un profil du banc ({profileId}), un couple {dir, ldr}, ou les variables d'environnement. */
function start(overrides = {}) {
  if (child) return { ok: true, already: true };
  let dir = null;
  let ldr = null;
  if (overrides.profileId) {
    const profile = emulatorProfiles().find(p => p.id === overrides.profileId);
    if (!profile) return { ok: false, reason: `profil inconnu : ${overrides.profileId}` };
    dir = profile.dir;
    ldr = profile.ldr;
  } else if (overrides.dir) {
    dir = overrides.dir;
    ldr = overrides.ldr;
  }
  const info = emulatorFiles(dir, ldr);
  if (!info.ready) return { ok: false, reason: 'fichiers manquants', info };
  runningInfo = info; // dossier, LDR, files, ready : tout ce qui tourne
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
    runningInfo = null;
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
  // Quand l'émulateur tourne, le dossier et le LDR viennent du profil réellement démarré ;
  // arrêté, on décrit ce que les variables d'environnement donneraient au prochain départ.
  const info = runningInfo ?? emulatorFiles();
  return { ...state, running: Boolean(child), dir: info.dir, ldr: info.ldr, files: info.files, ready: info.ready };
}

module.exports = { start, stop, key, tap, status, onState, onFrame, onAudio, emulatorFiles, emulatorDirectory, emulatorProfiles };
