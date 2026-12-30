// Règles d'identité et de manifeste des plugins "kennel" (Hundekraft / R246).
// Source vérifiée : SDK 3.3.3, ext/kennel/docs/plugin-format.md et tools/kennel/pack.py
// (check_id, SAVED_NAMES) — rien n'est inventé ici.

export const PLUGIN_ID_RE = /^[a-z0-9_-]{1,15}$/;
/** Seuls ces identifiants peuvent porter un nom sauvegardé différent de la règle générale. */
export const SAVED_NAME_EXCEPTIONS: Readonly<Record<string, string>> = { drumplus: 'drum+' };
export const ARENA_LIMIT = 6 * 1024 * 1024;

export type PluginKind = 'synth' | 'fx';

export interface PluginScreen {
  svg: string;
  symbol: string;
}

export interface PluginManifest {
  name: string;
  kind: PluginKind;
  symbol: string;
  sources: string[];
  author?: string;
  version?: string;
  order?: number;
  defaults?: number[];
  screen?: PluginScreen;
  loadable: true;
  saved_name?: string;
  claims?: string[];
}

/** Nom affiché par l'OP-1 : l'identifiant avec `_` remplacé par une espace (règle 2 du format). */
export function savedName(id: string): string {
  const frozen = SAVED_NAME_EXCEPTIONS[id];
  return frozen ?? id.replace(/_/g, ' ');
}

export function knlFileName(id: string): string {
  return `${id}.knl`;
}

export function symbolFor(id: string, prefix: 'ENGINE' | 'SCREEN'): string {
  return `${prefix}_${id.replace(/[^a-z0-9]/g, '_')}`;
}

/** Erreurs bloquantes pour un identifiant ; liste vide = conforme. */
export function validatePluginId(id: string): string[] {
  const errors: string[] = [];
  if (id.length === 0) errors.push('identifiant vide');
  else if (id.length > 15) errors.push('identifiant de plus de 15 caractères');
  if (id.length && !PLUGIN_ID_RE.test(id)) errors.push('caractères autorisés : a-z, 0-9, _ et -');
  if (/^[0-9]/.test(id)) errors.push('un identifiant ne doit pas commencer par un chiffre');
  if (/[-_]$/.test(id)) errors.push('un identifiant ne doit pas finir par - ou _');
  if (id.includes('__')) errors.push('double souligné interdit');
  return errors;
}

/** Validation d'un `plugin.json` déjà désérialisé. */
export function validateManifest(value: unknown): string[] {
  const errors: string[] = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ['manifeste non objet'];
  const m = value as Record<string, unknown>;
  const name = m.name;
  if (typeof name !== 'string') errors.push('name manquant');
  else errors.push(...validatePluginId(name).map(e => `name : ${e}`));
  if (m.kind !== 'synth' && m.kind !== 'fx') errors.push('kind doit valoir synth ou fx');
  if (typeof m.symbol !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(m.symbol)) errors.push('symbol doit être un identifiant C majuscule');
  const sources = m.sources;
  if (!Array.isArray(sources) || sources.length === 0) errors.push('sources doit lister au moins un fichier');
  else if (sources.some(s => typeof s !== 'string' || !/^[a-z0-9_.-]+$/i.test(s))) errors.push('sources contient un nom de fichier invalide');
  if (m.loadable !== true) errors.push('loadable doit valoir true');
  if ('saved_name' in m) {
    const saved = m.saved_name;
    if (typeof saved !== 'string') errors.push('saved_name doit être une chaîne');
    else if (typeof name !== 'string' || SAVED_NAME_EXCEPTIONS[name] !== saved) errors.push('saved_name réservé aux identifiants de la liste figée');
  }
  if ('defaults' in m) {
    const d = m.defaults;
    if (!Array.isArray(d) || d.length !== 4 || d.some(v => !Number.isInteger(v) || (v as number) < 0 || (v as number) > 32767)) {
      errors.push('defaults doit contenir 4 entiers 0..32767');
    }
  }
  if ('screen' in m) {
    const s = m.screen;
    if (!s || typeof s !== 'object' || Array.isArray(s)) errors.push('screen doit être un objet');
    else {
      const sc = s as Record<string, unknown>;
      if (typeof sc.svg !== 'string' || !/^[a-z0-9_-]+\.svg$/i.test(sc.svg)) errors.push('screen.svg doit être un nom de fichier .svg');
      if (typeof sc.symbol !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(sc.symbol)) errors.push('screen.symbol doit être un identifiant C majuscule');
    }
  }
  return errors;
}

export interface ScaffoldOptions {
  id: string;
  kind: PluginKind;
  author: string;
  withScreen: boolean;
}

export interface ScaffoldFile {
  path: string;
  content: string;
}

function cIdentifier(id: string): string {
  return id.replace(/[^a-z0-9]/g, '_');
}

/**
 * Squelette minimal et réellement constructible : manifeste conforme, sources C
 * dans le style du SDK (point d'entrée + rendu silencieux), SVG d'écran vide
 * aux dimensions logiques, et un README qui rappelle la chaîne d'outils.
 */
export function scaffoldFiles(options: ScaffoldOptions): ScaffoldFile[] {
  const { id, kind, author, withScreen } = options;
  const errors = validatePluginId(id);
  if (id.startsWith('drum')) errors.push('préfixe drum réservé par le firmware');
  if (errors.length) throw new Error(errors.join(' ; '));

  const symbol = symbolFor(id, 'ENGINE');
  const screenSymbol = symbolFor(id, 'SCREEN');
  const files: ScaffoldFile[] = [];

  const manifest: PluginManifest = {
    name: id,
    kind,
    symbol,
    sources: [`${id}.c`],
    author,
    version: '1',
    loadable: true,
    ...(kind === 'synth' ? { defaults: [16384, 16384, 16384, 16384] } : {}),
    ...(withScreen ? { screen: { svg: `${id}.svg`, symbol: screenSymbol } } : {}),
  };
  files.push({ path: 'plugin.json', content: `${JSON.stringify(manifest, null, 2)}\n` });

  files.push({
    path: `${id}.c`,
    content: `/* ${id} — ${kind === 'fx' ? 'effet' : 'synthé'} original, squelette généré par l'atelier OP-1.
 * Rien de propriétaire ici : ne pas copier d'extrait de firmware ni de preset.
 * Contrat SDK : voir synth_sdk/op1_plugin.h de la version de SDK visée.
 */
#include "op1_plugin.h"

${kind === 'fx' ? 'static void render(void *self)\n{\n    /* TODO : traitement par bloc ; écrire dans la sortie du plugin. */\n    (void)self;\n' : 'static void render(void *self)\n{\n    /* TODO : sommation des voix ; lire les paramètres par op1_preset_trim(). */\n    (void)self;\n'}}
}

${withScreen ? `/* Écran : le SVG ${id}.svg est placé en tête du .knl par pack.py.
 * Les parties mobiles passent par les helpers natifs, pas par ce fichier. */
` : ''}void ${symbol}_init(void)
{
    /* TODO : enregistrer les paramètres et le pointeur de rendu. */
}
` ,
  });

  if (withScreen) {
    files.push({ path: `${id}.svg`, content: emptyScreenSvg() });
  }

  files.push({
    path: 'README.md',
    content: `# ${id}

Squelette généré par l'atelier OP-1 (${new Date().toISOString().slice(0, 10)}).

## Construire

1. Copier ce dossier dans \`synth_sdk/plugins/${id}\` du SDK Hundekraft correspondant.
2. \`python3 tools/kennel/pack.py synth_sdk/plugins/${id} -o ${id}.knl --toolchain <chaîne bfin-elf>\`
3. Vérifier le rapport produit (magic KNPL, CRC, SVG) avant tout usage.

La chaîne croisée est décrite dans \`docs/TOOLCHAIN.md\` ; l'atelier peut aussi valider un \`.knl\`
existant sans rien exécuter.
`,
  });

  return files;
}

/** SVG d'écran vide aux dimensions logiques du SDK (320 × 160 unités). */
export function emptyScreenSvg(): string {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160" viewBox="0 0 320 160">',
    '<rect width="320" height="160" fill="#000"/>',
    '</svg>',
    '',
  ].join('\n');
}

export function buildCommand(id: string, toolchainPath = '<chaîne bfin-elf>'): string {
  return `python3 tools/kennel/pack.py synth_sdk/plugins/${id} -o ${id}.knl --toolchain ${toolchainPath}`;
}
