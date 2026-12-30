// Logique pure partagée entre le processus principal Electron et les tests.
// Aucune dépendance à Electron : utilisable sous Node et sous vitest.
'use strict';

const path = require('node:path');

const ALLOWED_HOSTS = Object.freeze([
  'teenage.engineering',
  'www.teenage.engineering',
  'downloads.teenage.engineering',
  'github.com',
  'api.github.com',
  'raw.githubusercontent.com',
  'archive.org',
  'web.archive.org',
]);

const MAX_DOWNLOAD_BYTES = 96 * 1024 * 1024;
const MAX_CANDIDATES = 40;

/** URL https autorisée : hôte de la liste, sans identifiants, sans `..`. */
function isAllowedUrl(raw) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 2000) return false;
  if (raw.includes('..')) return false;
  let url;
  try { url = new URL(raw); } catch { return false; }
  if (url.protocol !== 'https:') return false;
  if (url.username || url.password) return false;
  if (url.port && url.port !== '443') return false;
  return ALLOWED_HOSTS.includes(url.hostname);
}

function safeName(name, max = 80) {
  const base = String(name || '')
    .replace(/[^A-Za-z0-9._-]/g, '_')   // separateurs et caracteres exotiques
    .replace(/\.{2,}/g, '_')            // aucune sequence de traversee ne survit
    .replace(/^[._]+/, '');              // pas de fichier cache ni de nom vide en tete
  return base.slice(0, max) || 'fichier';
}

/** Le chemin doit rester strictement sous `root`. */
function assertInsidePath(root, candidate) {
  const resolved = path.resolve(candidate);
  const relative = path.relative(path.resolve(root), resolved);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`chemin hors du dossier de travail : ${relative || '.'}`);
  }
  return resolved;
}

/** Liens de firmware plausibles trouvés dans une page officielle. */
function extractCandidates(html, pageUrl) {
  const found = new Map();
  const pattern = /href\s*=\s*["']([^"']+)["']/gi;
  let match;
  const text = String(html || '').slice(0, 2 * 1024 * 1024);
  while ((match = pattern.exec(text))) {
    const raw = match[1];
    if (!/\.(op1|zip|tar\.gz)$/i.test(raw)) continue;
    let absolute;
    try { absolute = new URL(raw, pageUrl).href; } catch { continue; }
    if (!isAllowedUrl(absolute)) continue;
    if (!found.has(absolute)) found.set(absolute, path.basename(new URL(absolute).pathname));
    if (found.size >= MAX_CANDIDATES) break;
  }
  return [...found.entries()].map(([url, name]) => ({ url, name }));
}

module.exports = { ALLOWED_HOSTS, MAX_DOWNLOAD_BYTES, MAX_CANDIDATES, isAllowedUrl, safeName, assertInsidePath, extractCandidates };
