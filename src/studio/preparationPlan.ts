// Préparation d'un firmware : à partir d'une sélection de plugins et des faits
// déclarés, produire un plan ordonné, ses blocages et ses avertissements.
// Aucun verdict de compatibilité matérielle n'est rendu : on ne mesure pas la
// mémoire réellement libre du firmware, on additionne des valeurs déclarées.

import { ARENA_LIMIT, validatePluginId } from './pluginSpec';
import type { FeedEntry } from './pluginFeed';

export const FORMATS_PREPARABLES = ['knl'] as const;

export interface PreparationInput {
  entries: readonly FeedEntry[];
  arenaLimit?: number;
  /** Taille totale de l'archive de référence, si connue. */
  archiveBytes?: number | null;
  archiveSha256?: string | null;
}

export interface PreparationStep {
  order: number;
  title: string;
  detail: string;
  command?: string;
}

export interface PreparationPlan {
  ok: boolean;
  blockers: string[];
  warnings: string[];
  notes: string[];
  sums: {
    modules: number;
    declaredArenaBytes: number;
    arenaLimit: number;
    declaredPackageBytes: number;
    unknownArena: string[];
    unknownPackage: string[];
  };
  duplicates: { id: string; sources: string[] }[];
  missingDependencies: { module: string; requires: string }[];
  declaredConflicts: { module: string; conflictsWith: string }[];
  unsupportedFormats: { module: string; format: string }[];
  unverifiable: string[];
  steps: PreparationStep[];
}

export function buildPreparationPlan(input: PreparationInput): PreparationPlan {
  const arenaLimit = input.arenaLimit ?? ARENA_LIMIT;
  const entries = [...input.entries];
  const blockers: string[] = [];
  const warnings: string[] = [];
  const notes: string[] = [];

  if (entries.length === 0) blockers.push('aucun plugin sélectionné');

  for (const entry of entries) {
    const idErrors = validatePluginId(entry.id);
    if (idErrors.length) blockers.push(`${entry.id} : ${idErrors.join(', ')}`);
    if (entry.kind === 'inconnu') warnings.push(`${entry.id} : type (synth/fx/feature) inconnu`);
  }

  const duplicates: { id: string; sources: string[] }[] = [];
  const byId = new Map<string, FeedEntry[]>();
  for (const entry of entries) byId.set(entry.id, [...(byId.get(entry.id) ?? []), entry]);
  for (const [id, group] of byId) {
    const sources = [...new Set(group.map(g => g.source))];
    if (group.length > 1) duplicates.push({ id, sources });
  }
  if (duplicates.length) warnings.push('un identifiant apparaît dans plusieurs sources : choisir une seule provenance');

  const unsupportedFormats = entries
    .filter(e => !(FORMATS_PREPARABLES as readonly string[]).includes(e.format.toLowerCase()))
    .map(e => ({ module: e.id, format: e.format }));
  if (unsupportedFormats.length) {
    warnings.push(`formats non préparables en l’état : ${unsupportedFormats.map(u => `${u.module} (${u.format})`).join(', ')}`);
  }

  const missingDependencies = entries.flatMap(e => e.requires
    .filter(id => !entries.some(other => other.id === id))
    .map(id => ({ module: e.id, requires: id })));
  if (missingDependencies.length) {
    blockers.push('dépendances absentes de la sélection : ' + missingDependencies.map(m => `${m.module} → ${m.requires}`).join(', '));
  }

  const declaredConflicts = entries.flatMap(e => e.conflicts
    .filter(id => entries.some(other => other.id === id))
    .map(id => ({ module: e.id, conflictsWith: id })));
  if (declaredConflicts.length) {
    blockers.push('conflits déclarés : ' + declaredConflicts.map(c => `${c.module} ⨯ ${c.conflictsWith}`).join(', '));
  }

  const unknownArena = entries.filter(e => e.arenaBytes === null).map(e => e.id);
  const unknownPackage = entries.filter(e => e.bytes === null).map(e => e.id);
  const declaredArenaBytes = entries.reduce((n, e) => n + (e.arenaBytes ?? 0), 0);
  const declaredPackageBytes = entries.reduce((n, e) => n + (e.bytes ?? 0), 0);

  if (declaredArenaBytes > arenaLimit) {
    blockers.push(`somme déclarée ${declaredArenaBytes} octets > limite ${arenaLimit} octets`);
  } else if (unknownArena.length) {
    warnings.push(`arène inconnue pour ${unknownArena.length} plugin(s) : la limite ne peut pas être garantie`);
  }

  const unverifiable = entries.filter(e => !e.sha256).map(e => e.id);
  if (unverifiable.length) warnings.push(`aucune empreinte SHA-256 déclarée pour ${unverifiable.length} plugin(s) : téléchargement non vérifiable`);

  if (!input.archiveSha256) warnings.push('aucune empreinte de l’archive de référence : provenance non prouvée');

  notes.push('Somme déclarée seulement : mémoire noyau/stock, alignement et allocation réelle non mesurés.');
  notes.push('Repack = reconstruction d’étude, pas une copie bit-identique (docs/ARCHIVE-VALIDATION.md).');
  notes.push('Aucun plugin n’est exécuté ni flashé par l’atelier.');

  const steps: PreparationStep[] = [
    {
      order: 1,
      title: 'Fixer la référence',
      detail: 'Choisir la copie .op1 personnelle, la hacher, et ne plus la modifier.',
      command: 'sha256sum copie.op1',
    },
    {
      order: 2,
      title: 'Inspecter l’archive',
      detail: 'Rapport structurel (CRC, TAR, inventaire borné) à conserver à côté de la copie.',
      command: 'python3 tools/op1lab.py inspect copie.op1 > rapport.json',
    },
    {
      order: 3,
      title: 'Décompresser dans un dossier d’étude',
      detail: 'Jamais dans le dossier d’origine ; le dossier extrait n’est pas publiable.',
      command: 'python3 tools/op1lab.py unpack copie.op1 -o dossier-etude',
    },
    {
      order: 4,
      title: 'Placer les plugins retenus',
      detail: `${entries.length} plugin(s) : ${entries.map(e => `${e.id}.knl`).join(', ') || 'aucun'}. Vérifier chaque empreinte avant copie.`,
      // Destination à confirmer selon le firmware et le manifeste ; pas de copie globale.
    },
    {
      order: 5,
      title: 'Reconstruire une archive d’étude',
      detail: 'Le résultat reste une reconstruction expérimentale, sans verdict d’installabilité.',
      command: 'python3 tools/op1lab.py repack dossier-etude -o essai.op1',
    },
    {
      order: 6,
      title: 'Comparer et consigner',
      detail: 'Diff dossier par dossier, SHA des deux archives, puis rapport daté hors dépôt.',
      command: 'python3 tools/op1lab.py compare dossier-reference dossier-etude',
    },
  ];

  return {
    ok: blockers.length === 0,
    blockers, warnings, notes,
    sums: { modules: entries.length, declaredArenaBytes, arenaLimit, declaredPackageBytes, unknownArena, unknownPackage },
    duplicates, missingDependencies, declaredConflicts, unsupportedFormats, unverifiable, steps,
  };
}

/** Ligne de résumé lisible pour l'interface. */
export function planHeadline(plan: PreparationPlan): string {
  if (!plan.ok) return `${plan.blockers.length} blocage(s) — préparation impossible en l’état`;
  if (plan.warnings.length) return `prêt avec ${plan.warnings.length} réserve(s)`;
  return 'prêt';
}
