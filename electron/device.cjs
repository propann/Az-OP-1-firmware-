// Reconnaissance d'un OP-1 monté en disk mode et préparation d'un envoi de plugins.
//
// Le firmware lit ses plugins au démarrage dans `<racine>/plugins` et `<racine>/content`
// (`ext/kennel/synth_sdk/kennel/kn_boot.c` : DIR_PLUGINS, DIR_CONTENT). Ce fichier ne touche
// jamais au disque : il décide seulement ce qui serait écrit, pour que ce soit testable.
'use strict';

const path = require('node:path');

const PLUGIN_EXTENSIONS = ['.knl', '.op1p'];
const MAX_PLUGIN_BYTES = 512 * 1024;
const MAX_PLUGIN_COUNT = 64;
const LOADER_DIR = 'plugins';
/** Fichiers de l'arbre firmware : leur présence à côté de `content/` trahit un OP-1. */
const CONTENT_MARKERS = ['kerntable.db', 'op1.db', 'op1_factory.db', 'tape.db'];
/**
 * Ce que le disk mode expose réellement (mesuré sur un OP-1 branché) : la partition
 * utilisateur, pas `/yaffs2/content` ni `/yaffs2/plugins`.
 */
const USER_DIRS = ['album', 'drum', 'synth', 'tape'];

/** Un nom de plugin acceptable : pas de séparateur, pas de fichier caché, bonne extension. */
function isPluginFile(name) {
  if (typeof name !== 'string') return false;
  const base = name.trim();
  if (!base || base !== name || base.startsWith('.') || /[\\/\0]/.test(base)) return false;
  if (base.length > 63) return false;
  return PLUGIN_EXTENSIONS.some(ext => base.toLowerCase().endsWith(ext));
}

/** Identifiant du plugin : son nom sans extension. */
function pluginId(name) {
  return String(name).replace(/\.(knl|op1p)$/i, '');
}

/** Le chargeur n'accepte que `[a-z0-9_-]` sur 1..15 caractères : on avertit sans bloquer. */
function idIssue(name) {
  const id = pluginId(name);
  if (/^[a-z0-9_-]{1,15}$/.test(id)) return null;
  return `identifiant « ${id} » hors format (a-z 0-9 _ -, 15 max) : le firmware peut l'ignorer`;
}

/**
 * Reconnaît la racine d'un OP-1 et le type de montage.
 * - `user` : disk mode standard (album/, drum/, synth/, tape/) — pas d'accès aux plugins.
 * - `firmware` : arbre `content/` + `plugins/` — plugins joignables.
 * @param {{name: string, isDirectory: boolean}[]} entries
 */
function classifyVolume(entries) {
  const list = Array.isArray(entries) ? entries.filter(Boolean) : [];
  const dirs = new Set(list.filter(entry => entry.isDirectory).map(entry => entry.name));
  const files = new Set(list.filter(entry => !entry.isDirectory).map(entry => entry.name));
  const reasons = [];

  const contentDir = dirs.has('content') ? 'content' : null;
  const ldr = [...files].filter(name => /\.ldr$/i.test(name));
  const markers = CONTENT_MARKERS.filter(name => files.has(name));
  const userDirs = USER_DIRS.filter(name => dirs.has(name));

  const firmware = contentDir !== null && (dirs.has(LOADER_DIR) || ldr.length > 0 || markers.length > 0);
  const user = userDirs.length >= 2;

  if (firmware) {
    reasons.push('dossier content/');
    if (dirs.has(LOADER_DIR)) reasons.push('dossier plugins/');
    if (ldr.length > 0) reasons.push(`${ldr.length} fichier(s) .ldr`);
    if (markers.length > 0) reasons.push(markers.join(', '));
  }
  if (user) reasons.push(userDirs.map(name => `${name}/`).join(' '));

  let layout = null;
  if (firmware) layout = 'firmware';
  else if (user) layout = 'user';

  return { isOp1: layout !== null, layout, contentDir: firmware ? contentDir : null, userDirs, reasons };
}

/** Les plugins ne sont joignables que sur un montage qui expose l'arbre firmware. */
function canSendPlugins(classification) {
  return Boolean(classification && classification.layout === 'firmware');
}

/** Dossier où le firmware cherche les plugins, pour une racine et un `content/` donnés. */
function pluginDirectory(volumeRoot, contentDir) {
  const base = contentDir ? path.dirname(path.join(volumeRoot, contentDir)) : volumeRoot;
  return path.join(base, LOADER_DIR);
}

/**
 * Compare ce qui est déjà sur l'appareil à ce qu'on veut envoyer.
 * Rien n'est remplacé sans `allowReplace` : un envoi se relit avant de se lancer.
 * @param {{name: string, bytes?: number, sha256?: string}[]} existing
 * @param {{name: string, bytes?: number, sha256?: string}[]} incoming
 */
function planSend(existing, incoming, options = {}) {
  const allowReplace = options.allowReplace === true;
  const plan = { add: [], replace: [], skip: [], refused: [] };
  if (!Array.isArray(incoming)) return plan;
  if (incoming.length > MAX_PLUGIN_COUNT) {
    plan.refused.push({ name: '', reason: `plus de ${MAX_PLUGIN_COUNT} plugins` });
    return plan;
  }

  const device = new Map();
  for (const item of Array.isArray(existing) ? existing : []) {
    if (item && typeof item.name === 'string') device.set(item.name.toLowerCase(), item);
  }

  for (const item of incoming) {
    const name = String((item && item.name) || '');
    if (!isPluginFile(name)) {
      plan.refused.push({ name, reason: 'extension refusée (.knl ou .op1p attendu)' });
      continue;
    }
    const bytes = Number((item && item.bytes) || 0);
    if (bytes > MAX_PLUGIN_BYTES) {
      plan.refused.push({ name, reason: `${bytes} octets : au-delà de 512 Kio` });
      continue;
    }
    const known = device.get(name.toLowerCase());
    if (!known) {
      plan.add.push({ name, bytes, sha256: (item && item.sha256) || null, warning: idIssue(name) });
      continue;
    }
    if (item.sha256 && known.sha256 && item.sha256 === known.sha256) {
      plan.skip.push({ name, reason: 'déjà sur l’appareil, identique' });
      continue;
    }
    if (!allowReplace) {
      plan.refused.push({ name, reason: 'remplace un plugin déjà présent (confirmation requise)' });
      continue;
    }
    plan.replace.push({ name, bytes, sha256: (item && item.sha256) || null, previous: known.sha256 || null, warning: idIssue(name) });
  }
  return plan;
}

/** Résumé lisible d'un plan, pour le journal de l'atelier. */
function describePlan(plan) {
  const parts = [
    `${plan.add.length} ajout(s)`,
    `${plan.replace.length} remplacement(s)`,
    `${plan.skip.length} inchangé(s)`,
    `${plan.refused.length} refusé(s)`,
  ];
  return parts.join(' · ');
}

module.exports = {
  USER_DIRS,
  PLUGIN_EXTENSIONS,
  MAX_PLUGIN_BYTES,
  MAX_PLUGIN_COUNT,
  LOADER_DIR,
  CONTENT_MARKERS,
  isPluginFile,
  pluginId,
  idIssue,
  classifyVolume,
  canSendPlugins,
  pluginDirectory,
  planSend,
  describePlan,
};
