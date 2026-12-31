// Preuve directe du worker : boot 2.45 → tap synth → les salves SPORT doivent couler.
//   node tools/test-worker-audio.mjs
// Envoie start, attend ~60 images (l'interface), tape synth (bank 3, pin 2),
// puis compte les messages {type:'audio'} sur stdout jusqu'à 5 minutes.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const dir = process.env.OP1_EMU_DIR || 'C:/Users/azoth/PROJETS/OP1/emu/test-050';
const ldr = process.env.OP1_EMU_LDR || 'boot245.ldr';
const child = spawn(process.execPath, [path.join(__dirname, '..', 'electron', 'emulator-worker.cjs')], {
  env: { ...process.env, OP1_EMU_TRANSPORT: 'stdio', OP1_EMU_DIR: dir, OP1_EMU_LDR: ldr },
  stdio: ['pipe', 'pipe', 'pipe'],
});

let counts = { status: 0, frame: 0, audio: 0, log: 0, error: 0 };
let audioFrames = 0;
let tapped = false;
let frames = 0;
const begin = Date.now();

child.stdout.setEncoding('utf8');
let buffer = '';
child.stdout.on('data', chunk => {
  buffer += chunk;
  let cut = buffer.indexOf('\n');
  while (cut >= 0) {
    const line = buffer.slice(0, cut);
    buffer = buffer.slice(cut + 1);
    if (!line.trim()) { cut = buffer.indexOf('\n'); continue; }
    try {
      const msg = JSON.parse(line);
      counts[msg.type] = (counts[msg.type] ?? 0) + 1;
      if (msg.type === 'frame') frames += 1;
      if (msg.type === 'audio') audioFrames = msg.frames;
      if (msg.type === 'status' && msg.frames) frames = Math.max(frames, msg.frames);
      if (msg.type === 'error') console.log('[erreur worker]', msg.message);
    } catch { /* ligne partielle */ }
    cut = buffer.indexOf('\n');
  }
});
child.stderr.setEncoding('utf8');
child.stderr.on('data', () => { /* le worker logge aussi là, on ignore */ });

const send = obj => child.stdin.write(JSON.stringify(obj) + '\n');
send({ type: 'start' });

const timer = setInterval(() => {
  if (!tapped && frames >= 60) {
    tapped = true;
    send({ type: 'tap', bank: 3, pin: 2, holdMs: 200 });
    console.log(`[pilote] tap synth envoyé à ${frames} images (${((Date.now() - begin) / 1000).toFixed(0)} s réelles)`);
  }
  const elapsed = (Date.now() - begin) / 1000;
  if ((tapped && counts.audio >= 10) || elapsed > 300) {
    clearInterval(timer);
    console.log(`[pilote] fini : ${JSON.stringify(counts)} | images=${frames} | SPORT cumulé=${audioFrames} frames`);
    child.kill();
    process.exit(counts.audio > 0 ? 0 : 1);
  }
}, 500);
