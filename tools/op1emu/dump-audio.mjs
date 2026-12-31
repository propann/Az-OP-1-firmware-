// Boot headless de l'émulateur op1emu, hors de l'atelier.
//
// Le lanceur fourni par op1emu (`web/tools/run-node.mjs`) monte le disque hôte avec
// `/host${path.resolve(file)}`, ce qui donne `/hostC:\...` sous Windows et fait échouer l'ouverture
// du NAND. Ici on préfixe proprement et on capture la dernière frame envoyée par le module, pour
// pouvoir prouver un boot par une image et pas par une impression.
//
//   node boot.mjs [--frames N] [--guest-seconds N] [--out frame.png]
//
// Fichiers attendus à côté : op1emu-web.mjs, op1emu-web.wasm, nand.bin (553 648 128 o),
// otp.bin (8 192 o), bootrom.bin (32 768 o).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

/** NODEFS attend des chemins de l'hôte en style POSIX, même sous Windows. */
const toPosix = (value) => value.split(path.sep).join('/');

const DETERMINISTIC = 1;
const NAND_SNAPSHOT = 2;

const options = {};
for (let index = 2; index < process.argv.length; index += 2) {
  options[process.argv[index].replace(/^--/, '')] = process.argv[index + 1];
}

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const framesWanted = Number(options.frames ?? 3);
const guestSeconds = Number(options['guest-seconds'] ?? 20);
const out = path.resolve(options.out ?? path.join(here, 'frame.png'));

for (const [name, size] of [['nand.bin', 553648128], ['otp.bin', 8192], ['bootrom.bin', 32768]]) {
  const file = path.join(here, name);
  if (!fs.existsSync(file)) throw new Error(`${name} manquant`);
  const actual = fs.statSync(file).size;
  if (actual !== size) throw new Error(`${name} fait ${actual} octets, attendu ${size}`);
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'op1-boot-'));
fs.copyFileSync(path.join(here, 'otp.bin'), path.join(work, 'otp.bin'));
fs.copyFileSync(path.join(here, 'bootrom.bin'), path.join(work, 'bootrom.bin'));
// Un LDR de boot peut remplacer la lecture du NAND : le NAND de Tolsi est un firmware 2.41
// formaté vide, et le loader `te-boot` est ce que l'appareil exécute avant lui.
const ldrFile = options.ldr ?? (fs.existsSync(path.join(here, 'boot.ldr')) ? 'boot.ldr' : null);
if (ldrFile) fs.copyFileSync(path.join(here, ldrFile), path.join(work, 'prog.ldr'));

const createOp1 = (await import(pathToFileURL(path.join(here, 'op1emu-web.mjs')).href)).default;

let lastFrame = null;
const audioChunks = [];
let audioStartGuest = null;
let frameCount = 0;
let audioFrames = 0;

const op1 = await createOp1({
  print: line => console.log(line),
  printErr: line => console.error(line),
});

// Le module appelle onFrame(pointer, width, height) avec width x height pixels RGB565
// (2 octets par pixel) dans le tas wasm, valides jusqu'au prochain appel.
op1.onFrame = (pointer, width, height) => {
  frameCount += 1;
  const count = width * height;
  const source = new Uint16Array(op1.HEAPU8.buffer, pointer, count);
  const rgba = new Uint8Array(count * 4);
  for (let index = 0; index < count; index += 1) {
    const value = source[index];
    const red = (value >> 11) & 0x1f;
    const green = (value >> 5) & 0x3f;
    const blue = value & 0x1f;
    rgba[index * 4] = (red << 3) | (red >> 2);
    rgba[index * 4 + 1] = (green << 2) | (green >> 4);
    rgba[index * 4 + 2] = (blue << 3) | (blue >> 2);
    rgba[index * 4 + 3] = 255;
  }
  lastFrame = { width, height, pixels: rgba };
  if (frameCount % 25 === 0) console.log('[boot] ' + frameCount + ' frames, ' + width + 'x' + height);
};

const { FS } = op1;
// Monter la racine « / » de Windows ne marche pas : NODEFS ne résout pas /host/C:/…. On monte
// donc directement le dossier de travail comme racine, et le NAND s'y trouve à /store/nand.bin.
FS.mkdir('/store');
FS.mount(FS.filesystems.NODEFS, { root: toPosix(here) }, '/store');
FS.mkdir('/data');
FS.mount(FS.filesystems.NODEFS, { root: toPosix(work) }, '/data');
FS.chdir('/data');

const nandPath = '/store/nand.bin';
console.log('[boot] nand =', nandPath, '| mount =', here);
console.log('[boot] existe ?', FS.analyzePath(nandPath).exists);

const nand = op1.stringToNewUTF8(nandPath);
const ldr = op1.stringToNewUTF8(ldrFile ? '/data/prog.ldr' : '');
// L'audio de l'émulateur : on le consomme et on le jette. Sans cela, le firmware peut se bloquer
// sur un anneau audio que personne ne vide (voir web/worker.js d'op1emu).
const audioMs = Number(options.audio ?? 20);
if (audioMs > 0) {
  op1.onAudio = (pointer, count) => {
    audioChunks.push(new Float32Array(op1.HEAPU8.buffer, pointer, count * 2).slice());
    if (audioStartGuest === null) audioStartGuest = op1._op1_guest_ns() / 1e9;
    audioFrames += count;
    op1._op1_audio_report(audioFrames, 1);
  };
}
const started = op1._op1_start(nand, ldr, DETERMINISTIC | NAND_SNAPSHOT, 0, audioMs > 0 ? audioMs : 0);
op1._free(nand);
op1._free(ldr);
if (started !== 0) throw new Error("op1_start a échoué");
op1._op1_accel(100, -100, 500);
op1._op1_volume(128);

// Une touche à envoyer, par son nom du panneau (t1, synth, c4…), à un instant donné du temps invité.
let tap = null;
if (options.tap) {
  // gui/ui.json du clone amont : deploiement emu/test-XXX (deux etages) ou copie
// versionnee labo-web/tools/op1emu (trois) — on prend le premier qui existe.
const uiJsonUrl = ['../../repos/op1emu_op1emu/gui/ui.json', '../../../repos/op1emu_op1emu/gui/ui.json']
  .map(candidate => new URL(candidate, import.meta.url))
  .find(url => fs.existsSync(url));
  const ui = JSON.parse(fs.readFileSync(uiJsonUrl, 'utf8'));
  const entry = ui.buttons[options.tap];
  if (!entry) throw new Error(`bouton inconnu : ${options.tap}`);
  tap = { name: options.tap, bank: entry.gpio[0], pin: entry.gpio[1], at: Number(options['tap-at'] ?? 2) };
}
let tapDone = false;

// Une séquence de touches, une image écrite après chacune : c'est ainsi qu'on identifie la touche
// qu'un menu attend, sans deviner.
const sequence = options.seq ? String(options.seq).split(',').map(name => name.trim()).filter(Boolean) : [];
const sequenceUi = sequence.length > 0
  ? JSON.parse(fs.readFileSync(uiJsonUrl, 'utf8')).buttons
  : null;
const seqState = { index: 0, nextAt: Number(options['seq-at'] ?? 3), releasedAt: 0, step: 0 };
const seqGap = Number(options['seq-gap'] ?? 1.5);

function runSequence(nowNs) {
  const seconds = nowNs / 1e9;
  if (seqState.index >= sequence.length) return;
  const name = sequence[seqState.index];
  const entry = sequenceUi[name];
  if (!entry) throw new Error(`bouton inconnu : ${name}`);
  const [bank, pin] = entry.gpio;

  if (seqState.step === 0 && seconds >= seqState.nextAt) {
    // op1_key(bank, pin, pressed, delayMs) : delayMs est RELATIF (« apres le prochain
    // regard du CPU »). On est deja au bon instant invité (seconds >= nextAt) : presser
    // maintenant, relacher 150 ms plus tard.
    op1._op1_key(bank, pin, 1, 0);
    op1._op1_key(bank, pin, 0, 150);
    seqState.step = 1;
    seqState.releasedAt = seconds + 0.05;
    return;
  }
  if (seqState.step === 1 && seconds >= seqState.releasedAt + seqGap) {
    if (lastFrame) writePng(path.join(here, `seq-${seqState.index + 1}-${name.replace('#', 'd')}.png`), lastFrame);
    console.log(`[boot] seq ${seqState.index + 1}/${sequence.length} : ${name} (bank ${bank} pin ${pin})`);
    seqState.index += 1;
    seqState.step = 0;
    seqState.nextAt = seqState.releasedAt + seqGap;
  }
}

const begin = performance.now();
let slices = 0;
while (op1._op1_frames() < framesWanted && op1._op1_guest_ns() < guestSeconds * 1e9) {
  if (op1._op1_step(100) < 0) {
    console.log('[boot] l\'émulation a rendu la main');
    break;
  }
  runSequence(op1._op1_guest_ns());
  if (tap && !tapDone && op1._op1_guest_ns() >= tap.at * 1e9) {
    // op1_key(bank, pin, pressed, delayMs) : delayMs est RELATIF (« apres le prochain
    // regard du CPU »), pas un horodatage invité. Presser maintenant, relacher 150 ms plus tard.
    op1._op1_key(tap.bank, tap.pin, 1, 0);
    op1._op1_key(tap.bank, tap.pin, 0, 150);
    tapDone = true;
    console.log(`[boot] touche ${tap.name} envoyee (bank ${tap.bank} pin ${tap.pin}) a ${tap.at} s`);
  }
  slices += 1;
  if (slices % 200 === 0) {
    console.log('[boot] ... guest_s=' + (op1._op1_guest_ns() / 1e9).toFixed(1) +
                ' frames=' + op1._op1_frames() + ' vues=' + frameCount +
                ' packets=' + op1._op1_packets() + ' audio=' + audioFrames +
                ' rss=' + Math.round(process.memoryUsage().rss / 1048576) + ' Mo');
  }
}

const totalFloats = audioChunks.reduce((n, c) => n + c.length, 0);
const pcm = new Float32Array(totalFloats);
let off = 0;
for (const c of audioChunks) { pcm.set(c, off); off += c.length; }
fs.writeFileSync(path.join(here, 'audio.f32'), Buffer.from(pcm.buffer));
fs.writeFileSync(path.join(here, 'audio-marks.json'), JSON.stringify({
  audioStartGuest, audioFrames, seq: sequence, seqAt: Number(options['seq-at'] ?? 3), seqGap,
}, null, 1));
console.log(`[audio] ${audioFrames} frames stereo float32 ecrites (debut a guest ${audioStartGuest}s)`);
const wall = (performance.now() - begin) / 1000;
console.log(`[boot] guest_s=${(op1._op1_guest_ns() / 1e9).toFixed(2)} wall_s=${wall.toFixed(2)} ` +
            `frames=${op1._op1_frames()} frames_vues=${frameCount} slices=${slices} ` +
            `finished=${op1._op1_finished()}`);

if (lastFrame) {
  writePng(out, lastFrame);
  console.log(`[boot] frame ${lastFrame.width}×${lastFrame.height} écrite dans ${out}`);
} else {
  console.log('[boot] aucune frame reçue');
}

// PNG minimal (RGBA 8 bits, filtre 0), sans dépendance.
function writePng(file, { width, height, pixels }) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    Buffer.from(pixels.buffer, pixels.byteOffset + y * width * 4, width * 4)
      .copy(raw, y * (width * 4 + 1) + 1);
  }
  const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]));
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
