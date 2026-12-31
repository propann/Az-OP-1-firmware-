// Ne modifier que des ressources existantes d'une copie d'étude.
'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { safeName } = require('./shared.cjs');
const { readBounded } = require('./firmware-import.cjs');
const digest = data => crypto.createHash('sha256').update(data).digest('hex');

function protectedResource(relative) {
  return relative.split('/').some(part => /^(?:te-boot\.ldr|otp(?:[._-].*)?)$/i.test(part));
}

// Windows accepte certains alias de chemins (point/espace final, périphériques).
// Le contrat est identique sur tous les OS.
function invalidPart(part) {
  return !part || part === '.' || part === '..' || part.startsWith('.')
    || part.trim() !== part || part.endsWith('.') || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part);
}

async function studyTarget(root, study, relative) {
  if (typeof study !== 'string' || safeName(study) !== study || invalidPart(study))
    throw new Error('Nom d’étude invalide.');
  if (typeof relative !== 'string' || !relative || /[\\:\x00-\x1f]/.test(relative)
      || relative.split('/').some(invalidPart))
    throw new Error('Chemin de ressource invalide.');
  if (protectedResource(relative)) throw new Error('Ressource de démarrage ou OTP protégée.');
  const parts = ['study', study, ...relative.split('/')];
  let target = root;
  for (let i=0; i<parts.length; i++) {
    target = path.join(target, parts[i]);
    const stat = await fs.lstat(target);
    if (stat.isSymbolicLink() || (i === parts.length - 1 ? !stat.isFile() : !stat.isDirectory()))
      throw new Error('Seuls les fichiers ordinaires de l’étude peuvent être modifiés.');
  }
  return target;
}

async function replaceStudyResource(root, study, relative, source) {
  const target = await studyTarget(root, study, relative);
  const before = await fs.lstat(target);
  const data = await readBounded(source);
  const stage = await fs.mkdtemp(path.join(path.dirname(target), '.edit-'));
  try {
    const staged = path.join(stage, 'resource');
    await fs.writeFile(staged, data, {flag:'wx', mode:before.mode & 0o777});
    const expected = digest(data);
    if (digest(await readBounded(staged)) !== expected) throw new Error('Copie temporaire corrompue.');
    await studyTarget(root, study, relative);
    const after = await fs.lstat(target);
    if (before.ino !== after.ino || before.mtimeMs !== after.mtimeMs || before.size !== after.size)
      throw new Error('Ressource changée depuis le début de l’opération.');
    await fs.rename(staged, target);
    return {replaced:relative, bytes:data.length, sha256:expected, source:path.basename(source)};
  } finally { await fs.rm(stage, {recursive:true,force:true}); }
}

async function deleteStudyResource(root, study, relative) {
  const target = await studyTarget(root, study, relative);
  const stat = await fs.lstat(target);
  await fs.unlink(target);
  return {removed:relative, bytes:stat.size};
}
module.exports = { protectedResource, studyTarget, replaceStudyResource, deleteStudyResource };
