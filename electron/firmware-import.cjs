// Import local explicite. Aucun accès réseau, ni écriture sur l'instrument.
'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { safeName } = require('./shared.cjs');

const LIMIT = 64 * 1024 * 1024;
const hash = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

async function readBounded(file, max = LIMIT) {
  const stat = await fs.lstat(file);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size > max) throw new Error('Fichier ordinaire requis (64 Mio maximum).');
  const fd = await fs.open(file, 'r');
  try {
    const current = await fd.stat();
    if (!current.isFile() || current.size > max) throw new Error('Taille de fichier hors limites.');
    const data = Buffer.alloc(current.size + 1);
    let offset = 0;
    while (offset < data.length) {
      const { bytesRead } = await fd.read(data, offset, data.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    const after = await fd.stat();
    if (offset !== current.size || after.size !== current.size || after.mtimeMs !== current.mtimeMs)
      throw new Error('Fichier modifié pendant la lecture.');
    return data.subarray(0, offset);
  } finally { await fd.close(); }
}

function inspectSummary(run, identity) {
  let report;
  try { report = JSON.parse(run.stdout); } catch { throw new Error('Rapport d’inspection illisible.'); }
  if (run.code !== 0 || !report || report.schema !== 1 || report.format !== 'op1-container'
      || report.sha256 !== identity.sha256 || report.size !== identity.bytes
      || report.valid !== true || report.crc32_valid !== true || !Array.isArray(report.errors)
      || report.errors.length !== 0 || !Number.isInteger(report.member_count)
      || report.member_count < 0 || report.member_count > 10000) {
    const reason = report?.errors?.[0] ?? report?.error;
    throw new Error('Archive refusée : ' + (typeof reason === 'string' ? reason.slice(0, 300) : 'structure ou identité non vérifiée'));
  }
  return report;
}

// La copie temporaire est inspectée avant publication. Le nom est sans collision
// de contenu usuel et la publication ne remplace jamais un fichier existant.
async function importFirmware(root, source, inspect) {
  if (typeof source !== 'string' || !/\.op1$/i.test(source)) throw new Error('Choisissez un fichier .op1.');
  const folder = path.join(root, 'firmware');
  await fs.mkdir(folder, { recursive: true });
  const dir = await fs.lstat(folder);
  if (!dir.isDirectory() || dir.isSymbolicLink()) throw new Error('Dossier firmware non ordinaire.');
  const bytes = await readBounded(source);
  if (bytes.length < 17) throw new Error('Fichier .op1 trop court.');
  const identity = { bytes: bytes.length, sha256: hash(bytes) };
  const stem = safeName(path.basename(source).slice(0, -4), 52);
  const name = `${stem}-${identity.sha256.slice(0, 12)}.op1`;
  const target = path.join(folder, name);
  const stage = await fs.mkdtemp(path.join(folder, '.import-'));
  try {
    const staged = path.join(stage, 'source.op1');
    await fs.writeFile(staged, bytes, { flag: 'wx', mode: 0o600 });
    const report = inspectSummary(await inspect(staged), identity);
    let already = false;
    try {
      // Même volume : publication atomique sans écrasement.
      await fs.link(staged, target);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const previous = await readBounded(target);
      if (previous.length !== identity.bytes || hash(previous) !== identity.sha256)
        throw new Error('Nom déjà occupé par une autre copie ; rien n’a été écrasé.');
      already = true;
    }
    return { name, path: `firmware/${name}`, ...identity, member_count: report.member_count, already };
  } finally { await fs.rm(stage, { recursive: true, force: true }); }
}
module.exports = { importFirmware, inspectSummary, readBounded };
