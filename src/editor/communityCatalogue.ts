import catalogue from '../../docs/catalogue/OP1-COMMUNAUTE-2026-12-29.json';

export interface CatalogueRow {
  key: string;
  source: string;
  channel: string;
  sourceVersion: string | null;
  sourceRef: string;
  sourceLink: string | null;
  id: string;
  name: string;
  category: string;
  categoryOriginal: string | null;
  format: string;
  formatBasis: string;
  author: string | null;
  version: string | null;
  licenseDeclared: string | null;
  sourceLicense: string | null;
  authorStatus: string | null;
  packageName: string | null;
  packageSha: string | null;
  packageBytes: number | null;
  memoryBytes: number | null;
  requires: string[] | null;
  conflicts: string[] | null;
  claims: unknown[] | null;
  manifest: string | null;
  manifestBlob: string | null;
  sourceFiles: string[] | null;
  tests: string[] | null;
  targets: string[] | null;
  compatibility: string | null;
  replacement: string | null;
  itemLink: string | null;
}
type RecordValue = Record<string, unknown>;
const isRecord = (x: unknown): x is RecordValue => !!x && typeof x === 'object' && !Array.isArray(x);
const record = (x: unknown): RecordValue => isRecord(x) ? x : {};
const string = (x: unknown): string | null => typeof x === 'string' && x.length > 0 ? x : null;
const number = (x: unknown): number | null => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0 ? x : null;
const strings = (x: unknown): string[] | null => Array.isArray(x) && x.every(y => typeof y === 'string') ? x : null;
const unknownCategory = 'Non renseignée';
const labels: Record<string, string> = { synths: 'synth', effects: 'fx' };
export const catalogueInfo = { asOf: catalogue.as_of, target: catalogue.target, status: catalogue.status };

// Catalogue source links only. No raw file, asset download, or arbitrary protocol.
export function safeSourceUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port
      || !['github.com', 'oplug1.dev'].includes(url.hostname)) return null;
    const path = decodeURIComponent(url.pathname);
    if (/\/(?:raw|download|archive)(?:\/|$)/i.test(path)
      || /\.(?:knl|opmod|op1p|op1|zip|bin|ldr|elf|gz|7z)$/i.test(path)
      || url.search || path.includes('\\')) return null;
    return url.href;
  } catch { return null; }
}

export function normalizeCatalogue(value: unknown): CatalogueRow[] {
  const sources = record(value).sources;
  if (!Array.isArray(sources)) return [];
  return sources.flatMap((sourceValue, sourceIndex) => {
    const s = record(sourceValue);
    const source = string(s.name);
    const sourceRef = string(s.source_ref);
    if (!source || !sourceRef || !Array.isArray(s.items)) return [];
    return s.items.flatMap((itemValue, itemIndex): CatalogueRow[] => {
      const item = record(itemValue), m = record(item.metadata);
      const id = string(item.id), name = string(item.name);
      if (!id || !name) return [];
      const packageName = string(item.package);
      const explicitFormat = string(item.format);
      const match = packageName?.match(/\.(knl|opmod|op1p)$/i);
      // Source-only SDK entries are not packaged binaries.
      const format = explicitFormat ?? (match ? match[1].toLowerCase() : source === 'op1r source SDK' ? 'op1p (SDK)' : 'source SDK');
      const formatBasis = explicitFormat ? 'déclaré' : match ? 'extension cataloguée' :
        source === 'op1r source SDK' ? 'format du SDK source, aucun paquet recensé' : 'source, aucun paquet recensé';
      const categoryOriginal = string(item.category);
      const claims = Array.isArray(m.claims) && m.claims_known === true ? m.claims :
        Array.isArray(item.claims) ? item.claims : null;
      return [{
        key: `${sourceIndex}:${itemIndex}:${id}`, source, channel: string(s.channel) ?? 'Non renseigné',
        sourceVersion: string(s.version), sourceRef, sourceLink: safeSourceUrl(s.manifest ?? s.source_url),
        id, name, category: categoryOriginal ? (labels[categoryOriginal] ?? categoryOriginal) : unknownCategory,
        categoryOriginal, format, formatBasis, author: string(item.author), version: string(item.version),
        licenseDeclared: string(item.license_declared), sourceLicense: string(s.license),
        authorStatus: string(item.status_declared), packageName, packageSha: string(item.package_sha256),
        packageBytes: number(item.package_size) ?? number(m.packed_bytes),
        memoryBytes: number(item.arena_bytes) ?? number(m.arena_bytes),
        requires: strings(item.requires), conflicts: strings(item.conflicts), claims,
        manifest: string(item.manifest), manifestBlob: string(item.manifest_blob),
        sourceFiles: strings(item.source_files), tests: strings(item.tests), targets: strings(item.targets),
        compatibility: string(item.compatibility_declared), replacement: string(item.replacement),
        itemLink: safeSourceUrl(item.page),
      }];
    });
  });
}
export const catalogueRows = normalizeCatalogue(catalogue);
export interface CatalogueFilter { query: string; source: string; channel: string; category: string; format: string; }
export const emptyCatalogueFilter: CatalogueFilter = { query: '', source: '', channel: '', category: '', format: '' };
export function filterCatalogue(rows: CatalogueRow[], filter: CatalogueFilter): CatalogueRow[] {
  const query = filter.query.trim().toLocaleLowerCase();
  return rows.filter(r => (!query || [r.name, r.id, r.author ?? ''].some(x => x.toLocaleLowerCase().includes(query)))
    && (!filter.source || r.source === filter.source) && (!filter.channel || r.channel === filter.channel)
    && (!filter.category || r.category === filter.category) && (!filter.format || r.format === filter.format));
}
export function catalogueOptions(rows: CatalogueRow[], field: 'source' | 'channel' | 'category' | 'format'): string[] {
  return [...new Set(rows.map(r => r[field]))].sort((a, b) => a.localeCompare(b));
}
