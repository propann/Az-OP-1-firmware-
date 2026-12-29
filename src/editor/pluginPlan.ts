import { catalogueRows, type CatalogueRow } from './communityCatalogue';

export type PlanChannel = 'stable' | 'beta';
export const manifestRef = '72cbf4b81df0bc92f7226392599f63ab73b6691f';
export const arenaLimit = 6 * 1024 * 1024;
export function planSource(channel: PlanChannel) {
  return {
    channel, version: channel === 'stable' ? '3.3.3' : '3.4 beta 30',
    ref: manifestRef,
    manifest: 'https://github.com/Hundekraft/op1-workshop/blob/' + manifestRef + (channel === 'beta' ? '/beta/release.json' : '/release.json'),
    arenaLimit,
  };
}
export function eligibleRows(channel: PlanChannel, includeOplug: boolean, rows = catalogueRows) {
  return rows.filter(r => (r.source === 'Hundekraft' && r.channel === channel)
      || (channel === 'beta' && includeOplug && r.source === 'Oplug1 — snapshot atelier Hundekraft'));
}

function collisions(rows: CatalogueRow[], keys: (r: CatalogueRow) => string[]) {
  const groups = new Map<string, CatalogueRow[]>();
  for (const row of rows) for (const key of new Set(keys(row))) {
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups.entries()].filter(([, values]) => values.length > 1)
    .map(([value, entries]) => ({ value, modules: entries.map(r => ({ key: r.key, id: r.id, name: r.name, source: r.source })) }));
}
export function analyzePluginPlan(channel: PlanChannel, includeOplug: boolean, selection: string[], rows = catalogueRows) {
  const eligible = eligibleRows(channel, includeOplug, rows);
  const keys = new Set(selection);
  const modules = eligible.filter(r => keys.has(r.key));
  const rejectedKeys = [...keys].filter(k => !eligible.some(r => r.key === k));
  const unknownClaims = modules.filter(r => r.claims === null || r.claims.some(c => typeof c !== 'string')).map(r => r.id);
  const unknownRequires = modules.filter(r => r.requires === null).map(r => r.id);
  const unknownConflicts = modules.filter(r => r.conflicts === null).map(r => r.id);
  const missingDependencies = modules.flatMap(r => (r.requires ?? [])
    .filter(id => !modules.some(other => other.source === r.source && other.channel === r.channel && other.id === id))
    .map(id => ({ module: r.id, requires: id })));
  const declaredConflicts = modules.flatMap(r => (r.conflicts ?? [])
    .filter(id => modules.some(other => other.source === r.source && other.channel === r.channel && other.id === id))
    .map(id => ({ module: r.id, conflictsWith: id })));
  return {
    schema: 1, kind: 'op1-plugin-study-plan', qualification: 'documentary-analysis-only',
    channel: planSource(channel), includeOplug: channel === 'beta' && includeOplug,
    catalogue: 'OP1-COMMUNAUTE-2026-12-29.json',
    modules: modules.map(r => ({
      key: r.key, id: r.id, name: r.name, source: r.source, channel: r.channel, sourceRef: r.sourceRef,
      sourceVersion: r.sourceVersion, version: r.version, format: r.format, package: r.packageName,
      packageSha256Declared: r.packageSha, packageBytesDeclared: r.packageBytes, arenaBytesDeclared: r.memoryBytes,
      requires: r.requires, conflicts: r.conflicts, claims: r.claims, compatibilityDeclared: r.compatibility,
    })),
    sums: {
      knownArenaBytes: modules.reduce((n, r) => n + (r.memoryBytes ?? 0), 0),
      knownPackageBytes: modules.reduce((n, r) => n + (r.packageBytes ?? 0), 0),
      missingArena: modules.filter(r => r.memoryBytes === null).map(r => r.id),
      missingPackage: modules.filter(r => r.packageBytes === null).map(r => r.id),
    },
    missingDependencies, declaredConflicts, unknownClaims, unknownRequires, unknownConflicts, rejectedKeys,
    duplicatePackages: collisions(modules, r => r.packageName ? [r.packageName.toLowerCase()] : []),
    exactClaimOverlaps: collisions(modules, r => (r.claims ?? []).filter((c): c is string => typeof c === 'string')),
    disclaimer: 'Declared partial sums only; cold/stock/core overhead, alignment and allocation not measured; no hardware compatibility or installation verdict.',
  };
}
