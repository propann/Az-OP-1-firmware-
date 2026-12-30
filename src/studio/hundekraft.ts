// Compatibilité avec l'atelier Hundekraft (hundekraft.github.io/op1-workshop).
//
// Leur format n'est pas celui qu'on croit en lisant les extensions : les `.knl` de `variants/`
// et les `.op1p` de op1r sont des SVG d'écran 320 × 160 ; le vrai contrat est `catalog.json`
// (schéma 1) plus `base/manifest.json` (fichiers patchés et ajoutés, avec SHA-256).
// Ce fichier ne lit pas le disque : il valide et compare, pour rester testable.

export const CATALOG_SCHEMA = 1;

export interface CatalogControl { name: string; description: string }

export interface CatalogEntry {
  id: string;
  kind: 'synth' | 'fx' | 'util' | 'op1r';
  name: string;
  file: string | null;
  marker: number | null;
  type: string | null;
  color: string | null;
  needs: string[];
  controls: CatalogControl[];
}

export interface CatalogReport {
  schema: number | null;
  base: string | null;
  entries: CatalogEntry[];
  counts: Record<string, number>;
  issues: string[];
}

const str = (value: unknown): string => (typeof value === 'string' ? value : '');
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const ID_PATTERN = /^[a-z0-9_-]{1,15}$/;
const FILE_PATTERN = /^[a-z0-9_-]{1,15}\.(knl|op1p)$/i;

function readEntry(raw: unknown, kind: CatalogEntry['kind']): CatalogEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const id = str(item.id).trim();
  if (!id) return null;
  const controls = arr(item.controls).flatMap(control => {
    if (!control || typeof control !== 'object') return [];
    const entry = control as Record<string, unknown>;
    const name = str(entry.name).trim();
    return name ? [{ name, description: str(entry.description).trim() }] : [];
  });
  return {
    id,
    kind,
    name: str(item.name).trim() || id,
    file: str(item.file).trim() || null,
    marker: num(item.marker),
    type: str(item.type).trim() || null,
    color: str(item.color).trim() || null,
    needs: arr(item.needs).map(need => str(need).trim()).filter(Boolean),
    controls,
  };
}

/** Valide un `catalog.json` de l'atelier Hundekraft (schéma 1). */
export function parseCatalog(text: string): CatalogReport {
  const issues: string[] = [];
  const entries: CatalogEntry[] = [];
  let schema: number | null = null;
  let base: string | null = null;

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { schema: null, base: null, entries: [], counts: {}, issues: ['JSON illisible'] };
  }
  if (!raw || typeof raw !== 'object') {
    return { schema: null, base: null, entries: [], counts: {}, issues: ['racine inattendue'] };
  }
  const root = raw as Record<string, unknown>;
  schema = num(root.schema);
  base = str(root.base) || null;

  if (schema !== CATALOG_SCHEMA) issues.push(`schéma ${schema ?? 'absent'} : attendu ${CATALOG_SCHEMA}`);
  if (!base) issues.push('champ « base » absent');

  const groups: [string, CatalogEntry['kind']][] = [
    ['synths', 'synth'], ['effects', 'fx'], ['utilities', 'util'], ['op1r_plugins', 'op1r'],
  ];
  const counts: Record<string, number> = {};
  for (const [key, kind] of groups) {
    const list = arr(root[key]);
    counts[kind] = list.length;
    for (const item of list) {
      const entry = readEntry(item, kind);
      if (entry) entries.push(entry);
    }
  }

  const seen = new Set<string>();
  for (const entry of entries) {
    if (!ID_PATTERN.test(entry.id)) issues.push(`id « ${entry.id} » hors format (a-z 0-9 _ -, 15 max)`);
    if (seen.has(entry.id)) issues.push(`id dupliqué : ${entry.id}`);
    seen.add(entry.id);
    if (entry.file && !FILE_PATTERN.test(entry.file)) issues.push(`${entry.id} : fichier « ${entry.file} » inattendu`);
    if (entry.file && !entry.file.toLowerCase().startsWith(entry.id.toLowerCase())) {
      issues.push(`${entry.id} : le fichier « ${entry.file} » ne porte pas l’identifiant`);
    }
    if (entry.marker !== null && (entry.marker < 0x5300 || entry.marker > 0x531f)) {
      issues.push(`${entry.id} : marqueur 0x${entry.marker.toString(16)} hors 0x5300..0x531f`);
    }
  }
  for (const entry of entries) {
    for (const need of entry.needs) {
      if (!seen.has(need)) issues.push(`${entry.id} dépend de « ${need} » absent du catalogue`);
    }
  }

  return { schema, base, entries, counts, issues };
}

export interface ManifestFile { path: string; sha256: string; origin: 'patch' | 'ajout' }

export interface ManifestReport {
  title: string | null;
  originalName: string | null;
  originalSha256: string | null;
  files: ManifestFile[];
  issues: string[];
}

/** Valide un `base/manifest.json` (firmware R246 reconstruit avec insertions). */
export function parseManifest(text: string): ManifestReport {
  const issues: string[] = [];
  let raw: unknown;
  try { raw = JSON.parse(text); } catch {
    return { title: null, originalName: null, originalSha256: null, files: [], issues: ['JSON illisible'] };
  }
  const root = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const original = (root.original && typeof root.original === 'object' ? root.original : {}) as Record<string, unknown>;

  const files: ManifestFile[] = [];
  for (const item of arr(root.patched_files)) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    const path = str(entry.path);
    const sha256 = str(entry.result_sha256);
    if (!path || !sha256) { issues.push('fichier patché sans chemin ou sans SHA-256'); continue; }
    files.push({ path, sha256, origin: 'patch' });
  }
  for (const item of arr(root.added_files)) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    const path = str(entry.path);
    const sha256 = str(entry.sha256);
    if (!path || !sha256) { issues.push('fichier ajouté sans chemin ou sans SHA-256'); continue; }
    files.push({ path, sha256, origin: 'ajout' });
  }

  const seen = new Set<string>();
  for (const file of files) {
    if (seen.has(file.path)) issues.push(`chemin dupliqué : ${file.path}`);
    seen.add(file.path);
    if (!/^[0-9a-f]{64}$/i.test(file.sha256)) issues.push(`${file.path} : SHA-256 mal formé`);
    if (file.path.startsWith('/') || file.path.includes('..')) issues.push(`${file.path} : chemin non relatif`);
  }

  return {
    title: str(root.title) || null,
    originalName: str(original.name) || null,
    originalSha256: str(original.sha256) || null,
    files,
    issues,
  };
}

export interface MemberHash { path: string; sha256: string }

export interface ManifestComparison {
  conform: string[];
  mismatch: { path: string; expected: string; got: string | null }[];
  total: number;
  summary: string;
}

/** Compare un firmware déballé (chemin -> SHA-256) au manifest Hundekraft. */
export function compareToManifest(manifest: ManifestReport, members: MemberHash[]): ManifestComparison {
  const byPath = new Map(members.map(member => [member.path, member.sha256.toLowerCase()]));
  const conform: string[] = [];
  const mismatch: ManifestComparison['mismatch'] = [];
  for (const file of manifest.files) {
    const got = byPath.get(file.path) ?? null;
    if (got && got === file.sha256.toLowerCase()) conform.push(file.path);
    else mismatch.push({ path: file.path, expected: file.sha256.toLowerCase(), got });
  }
  const total = manifest.files.length;
  const summary = total === 0
    ? 'manifest vide'
    : `${conform.length}/${total} fichier(s) conformes · ${mismatch.length} écart(s)`;
  return { conform, mismatch, total, summary };
}

/** Fichiers du catalogue attendus mais absents du dossier de plugins fourni. */
export function missingFromCatalog(report: CatalogReport, present: string[]): string[] {
  const have = new Set(present.map(name => name.toLowerCase()));
  const missing: string[] = [];
  for (const entry of report.entries) {
    if (!entry.file) continue;
    if (!have.has(entry.file.toLowerCase())) missing.push(entry.file);
  }
  return missing;
}

// --- build.json : ce que l'atelier Hundekraft produit quand on assemble un firmware ---

export interface BuildReport {
  schema: number | null;
  product: { name: string | null; version: string | null; label: string | null; slug: string | null };
  release: { id: string | null; op1rCommit: string | null; compiler: string | null; experimental: boolean };
  config: {
    base: string | null;
    synths: string[];
    effects: string[];
    utilities: string[];
    presetCap: number | null;
    hidden: string[];
  };
  upstream: { stock: string | null; op1r: string | null; maiko: string | null };
  filename: string | null;
  inputSha256: string | null;
  outputSha256: string | null;
  bytes: number | null;
  configId: string | null;
  presets: { count: number | null; byEngine: Record<string, number>; exceedsCap: boolean };
  issues: string[];
}

/** Valide un `*.build.json` produit par l'atelier Hundekraft. */
export function parseBuild(text: string): BuildReport {
  const issues: string[] = [];
  let raw: unknown;
  try { raw = JSON.parse(text); } catch {
    return {
      schema: null,
      product: { name: null, version: null, label: null, slug: null },
      release: { id: null, op1rCommit: null, compiler: null, experimental: false },
      config: { base: null, synths: [], effects: [], utilities: [], presetCap: null, hidden: [] },
      upstream: { stock: null, op1r: null, maiko: null },
      filename: null, inputSha256: null, outputSha256: null, bytes: null, configId: null,
      presets: { count: null, byEngine: {}, exceedsCap: false },
      issues: ['JSON illisible'],
    };
  }
  const root = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const obj = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' ? value as Record<string, unknown> : {});
  const flags = (value: unknown): string[] => arr(value).map(item => str(item)).filter(Boolean);

  const product = obj(root.product);
  const release = obj(root.release);
  const config = obj(root.config);
  const upstream = obj(root.upstream);
  const presets = obj(root.presets);
  const byEngineRaw = obj(presets.by_engine ?? presets.byEngine);
  const byEngine: Record<string, number> = {};
  for (const [key, value] of Object.entries(byEngineRaw)) {
    const count = num(value);
    if (count !== null) byEngine[key] = count;
  }

  const schema = num(root.schema);
  if (schema !== CATALOG_SCHEMA) issues.push(`schéma ${schema ?? 'absent'} : attendu ${CATALOG_SCHEMA}`);

  const inputSha256 = str(root.input_sha256).toLowerCase() || null;
  const outputSha256 = str(root.output_sha256).toLowerCase() || null;
  for (const [label, sha] of [['entrée', inputSha256], ['sortie', outputSha256]] as const) {
    if (!sha) issues.push(`SHA-256 de ${label} absent`);
    else if (!/^[0-9a-f]{64}$/.test(sha)) issues.push(`SHA-256 de ${label} mal formé`);
  }

  const filename = str(root.filename) || null;
  if (filename && !/\.op1$/i.test(filename)) issues.push(`nom de sortie inattendu : ${filename}`);

  const syntheses = flags(config.synths);
  const effects = flags(config.effects);
  const utilities = flags(config.utilities);
  if (syntheses.length === 0 && effects.length === 0) issues.push('aucun plugin sélectionné dans la configuration');

  const presetCap = num(config.preset_cap ?? config.presetCap);
  const presetCount = num(presets.count);
  const exceedsCap = presets.exceeds_cap === true;
  if (presetCap !== null && presetCount !== null && presetCount > presetCap) {
    issues.push(`${presetCount} presets pour un plafond de ${presetCap}`);
  }
  if (exceedsCap) issues.push('le build signale des presets au-delà du plafond');

  return {
    schema,
    product: {
      name: str(product.name) || null,
      version: str(product.version) || null,
      label: str(product.label) || null,
      slug: str(product.slug) || null,
    },
    release: {
      id: str(release.id) || null,
      op1rCommit: str(release.op1r_commit ?? release.op1rCommit) || null,
      compiler: str(release.compiler) || null,
      experimental: release.experimental === true,
    },
    config: { base: str(config.base) || null, synths: syntheses, effects, utilities, presetCap, hidden: flags(config.hidden) },
    upstream: { stock: str(upstream.stock) || null, op1r: str(upstream.op1r) || null, maiko: str(upstream.maiko) || null },
    filename,
    inputSha256,
    outputSha256,
    bytes: num(root.bytes),
    configId: str(root.config_id ?? root.configId) || null,
    presets: { count: presetCount, byEngine, exceedsCap },
    issues,
  };
}

/** Vérifie qu'un fichier correspond bien au build décrit (SHA-256 et taille). */
export function checkBuildAgainstFile(
  report: BuildReport,
  file: { bytes: number; sha256: string },
): { matches: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (report.outputSha256 && report.outputSha256 !== file.sha256.toLowerCase()) {
    reasons.push(`SHA-256 : attendu ${report.outputSha256.slice(0, 12)}…, obtenu ${file.sha256.slice(0, 12)}…`);
  }
  if (report.bytes !== null && report.bytes !== file.bytes) {
    reasons.push(`taille : attendue ${report.bytes}, obtenue ${file.bytes}`);
  }
  return { matches: reasons.length === 0, reasons };
}
