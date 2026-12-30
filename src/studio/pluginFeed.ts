// Flux de plugins : conversion du catalogue local, lecture d'un flux JSON
// distant borné, et vérification d'empreintes. Rien n'est téléchargé ni exécuté
// sans passer par ces garde-fous ; aucune URL arbitraire n'est acceptée.

import { catalogueRows, type CatalogueRow } from '../editor/communityCatalogue';

export const FEED_SCHEMA = 1;
export const FEED_KIND = 'op1-plugin-feed';
export const MAX_FEED_BYTES = 256 * 1024;
export const MAX_FEED_ENTRIES = 400;
export const MAX_TEXT = 200;

/** Hôtes autorisés pour un flux ou un paquet de plugin. */
export const FEED_HOSTS: readonly string[] = ['api.github.com', 'raw.githubusercontent.com', 'github.com', 'oplug1.dev'];

export interface FeedEntry {
  id: string;
  name: string;
  source: string;
  channel: 'stable' | 'beta' | 'inconnu';
  version: string | null;
  kind: 'synth' | 'fx' | 'feature' | 'inconnu';
  displayCategory?: string;
  format: string;
  bytes: number | null;
  arenaBytes: number | null;
  sha256: string | null;
  requires: string[];
  conflicts: string[];
  pageUrl: string | null;
  packageUrl: string | null;
}

export interface PluginFeed {
  schema: number;
  kind: string;
  generatedAt: string | null;
  entries: FeedEntry[];
  rejected: { index: number; reason: string }[];
}

function text(value: unknown, max = MAX_TEXT): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
}

function positiveInt(value: unknown, max: number): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= max ? value : null;
}

/**
 * URL autorisée : https, hôte de la liste, pas d'identifiants, pas de port
 * exotique, et un chemin qui ne tente pas de sortir du dépôt.
 */
export function safeFeedUrl(value: unknown): URL | null {
  const raw = text(value, 500);
  if (!raw) return null;
  // refus AVANT toute normalisation : le constructeur URL résoudrait « .. » silencieusement
  if (raw.includes('..') || /%2e/i.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return null;
    if (url.username || url.password) return null;
    if (url.port && url.port !== '443') return null;
    if (!FEED_HOSTS.includes(url.hostname)) return null;
    const path = decodeURIComponent(url.pathname);
    if (path.includes('..') || path.includes('\\')) return null;
    return url;
  } catch {
    return null;
  }
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length <= MAX_TEXT).slice(0, 64);
}

export function normalizeEntry(raw: unknown): { entry?: FeedEntry; reason?: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { reason: 'entrée non objet' };
  const r = raw as Record<string, unknown>;
  const id = text(r.id, 15);
  if (!id) return { reason: 'id manquant ou trop long (15 caractères max)' };
  if (!/^[a-z0-9_-]{1,15}$/.test(id)) return { reason: `id invalide : ${id}` };
  const name = text(r.name) ?? id;
  const source = text(r.source) ?? 'inconnu';
  const channel = r.channel === 'stable' || r.channel === 'beta' ? r.channel : 'inconnu';
  const kind = r.kind === 'synth' || r.kind === 'fx' || r.kind === 'feature' ? r.kind : 'inconnu';
  const sha = typeof r.sha256 === 'string' && /^[0-9a-f]{64}$/i.test(r.sha256) ? r.sha256.toLowerCase() : null;
  const packageUrl = safeFeedUrl(r.packageUrl)?.href ?? null;
  const pageUrl = safeFeedUrl(r.pageUrl)?.href ?? null;
  return {
    entry: {
      id, name, source, channel,
      version: text(r.version, 32),
      kind,
      displayCategory: kind,
      format: text(r.format, 32) ?? 'inconnu',
      bytes: positiveInt(r.bytes, 64 * 1024 * 1024),
      arenaBytes: positiveInt(r.arenaBytes, 64 * 1024 * 1024),
      sha256: sha,
      requires: strings(r.requires),
      conflicts: strings(r.conflicts),
      pageUrl, packageUrl,
    },
  };
}

/** Analyse un flux JSON déjà lu ; ne jette jamais, renvoie les rejets motivés. */
export function parseFeed(payload: unknown): PluginFeed {
  const rejected: { index: number; reason: string }[] = [];
  const empty: PluginFeed = { schema: 0, kind: '', generatedAt: null, entries: [], rejected };
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    rejected.push({ index: -1, reason: 'flux non objet' });
    return empty;
  }
  const root = payload as Record<string, unknown>;
  if (root.schema !== FEED_SCHEMA) { rejected.push({ index: -1, reason: `schéma ${String(root.schema)} au lieu de ${FEED_SCHEMA}` }); return empty; }
  if (root.kind !== FEED_KIND) { rejected.push({ index: -1, reason: `kind ${String(root.kind)} inattendu` }); return empty; }
  if (!Array.isArray(root.entries)) { rejected.push({ index: -1, reason: 'entries absent' }); return empty; }

  const entries: FeedEntry[] = [];
  const seen = new Set<string>();
  root.entries.slice(0, MAX_FEED_ENTRIES).forEach((raw, index) => {
    const { entry, reason } = normalizeEntry(raw);
    if (!entry) { rejected.push({ index, reason: reason ?? 'inconnu' }); return; }
    const key = `${entry.source}/${entry.channel}/${entry.id}`;
    if (seen.has(key)) { rejected.push({ index, reason: `doublon ${key}` }); return; }
    seen.add(key);
    entries.push(entry);
  });
  if (root.entries.length > MAX_FEED_ENTRIES) rejected.push({ index: -1, reason: `plus de ${MAX_FEED_ENTRIES} entrées, le reste est ignoré` });
  return { schema: FEED_SCHEMA, kind: FEED_KIND, generatedAt: text(root.generatedAt, 40), entries, rejected };
}

/** Convertit les lignes du catalogue local (déjà versionné) en entrées de flux. */
export function feedFromCatalogue(rows: readonly CatalogueRow[] = catalogueRows): PluginFeed {
  const entries: FeedEntry[] = [];
  const rejected: { index: number; reason: string }[] = [];
  rows.forEach((row, index) => {
    const kind = row.category === 'fx' ? 'fx' : row.category === 'synth' ? 'synth' : row.category === 'feature' ? 'feature' : 'inconnu';
    const id = row.id;
    if (!/^[a-z0-9_-]{1,15}$/.test(id)) { rejected.push({ index, reason: `id catalogue non conforme : ${row.id}` }); return; }
    entries.push({
      id,
      name: row.name,
      source: row.source,
      channel: row.channel === 'stable' || row.channel === 'beta' ? row.channel : 'inconnu',
      version: row.version,
      kind,
      displayCategory: row.category,
      format: row.format,
      bytes: row.packageBytes,
      arenaBytes: row.memoryBytes,
      sha256: row.packageSha && /^[0-9a-f]{64}$/i.test(row.packageSha) ? row.packageSha.toLowerCase() : null,
      requires: row.requires ?? [],
      conflicts: row.conflicts ?? [],
      pageUrl: safeFeedUrl(row.itemLink)?.href ?? safeFeedUrl(row.sourceLink)?.href ?? null,
      packageUrl: null,
    });
  });
  return { schema: FEED_SCHEMA, kind: FEED_KIND, generatedAt: null, entries, rejected };
}

export const DISPLAY_CATEGORIES = [
  ['synth', 'Synthés'], ['fx', 'Effets'], ['seq', 'Séquenceurs'],
  ['drum', 'Batteries'], ['sampler', 'Samplers'], ['feature', 'Fonctions'],
  ['other', 'Autres / non classés'],
] as const;
export type DisplayCategory = typeof DISPLAY_CATEGORIES[number][0];
export function entryCategory(entry: FeedEntry): DisplayCategory {
  const cat = entry.displayCategory ?? entry.kind;
  return DISPLAY_CATEGORIES.some(([key]) => key === cat) ? cat as DisplayCategory : 'other';
}
export function filterStudioFeed(entries: readonly FeedEntry[], filter: {query:string; category:DisplayCategory|''; channel:string; source:string}) {
  const q = filter.query.trim().toLowerCase();
  return entries.filter(e => (!q || [e.id,e.name,e.source].some(value => value.toLowerCase().includes(q)))
    && (!filter.category || entryCategory(e) === filter.category)
    && (!filter.channel || e.channel === filter.channel)
    && (!filter.source || e.source === filter.source));
}
export interface FetchFeedOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxBytes?: number;
}

/** Lit un flux borné ; refuse tout ce qui sort de la liste d'hôtes. */
export async function fetchFeed(url: string, options: FetchFeedOptions = {}): Promise<PluginFeed> {
  const safe = safeFeedUrl(url);
  if (!safe) throw new Error('URL de flux refusée (https, hôte connu, sans identifiants)');
  const impl = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!impl) throw new Error('fetch indisponible dans cet environnement');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 8000);
  try {
    const response = await impl(safe.href, { signal: controller.signal, credentials: 'omit', redirect: 'error' });
    if (!response.ok) throw new Error(`flux refusé par le serveur (${response.status})`);
    const declared = Number(response.headers.get('content-length') ?? '0');
    const maxBytes = options.maxBytes ?? MAX_FEED_BYTES;
    if (declared > maxBytes) throw new Error(`flux annoncé trop gros (${declared} octets)`);
    const raw = await response.text();
    if (raw.length > maxBytes) throw new Error(`flux plus gros que ${maxBytes} octets`);
    return parseFeed(JSON.parse(raw));
  } finally {
    clearTimeout(timeout);
  }
}

/** SHA-256 hexadécimal via WebCrypto, pour vérifier un paquet avant usage. */
export async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) throw new Error('WebCrypto indisponible');
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function feedStats(feed: PluginFeed) {
  const arena = feed.entries.reduce((n, e) => n + (e.arenaBytes ?? 0), 0);
  return {
    count: feed.entries.length,
    withPackage: feed.entries.filter(e => e.packageUrl).length,
    withSha: feed.entries.filter(e => e.sha256).length,
    unknownArena: feed.entries.filter(e => e.arenaBytes === null).length,
    knownArenaBytes: arena,
    sources: [...new Set(feed.entries.map(e => e.source))].sort(),
  };
}
