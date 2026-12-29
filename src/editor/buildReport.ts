export interface BuildReport {
  schema: 1;
  mode: 'host' | 'cross';
  status: 'pass' | 'failed';
  host_tests: 'pass' | 'not-run';
  sdk_verified: boolean;
  sdk_syntax: 'pass' | 'not-run';
  cross_build: 'pass' | 'not-run';
  artifact: null | { name: string; size: number; sha256: string };
  errors: string[];
}
const digest = /^[0-9a-f]{64}$/i;
export const MAX_BUILD_REPORT_BYTES = 64 * 1024;
export function parseBuildReport(text: string): BuildReport {
  if (text.length > MAX_BUILD_REPORT_BYTES) throw new Error('Rapport supérieur à 64 Kio');
  const r = JSON.parse(text);
  if (!r || r.schema !== 1 || r.kind !== 'az-plugin-build-report' || r.plugin !== 'az_drive' ||
      r.qualification !== 'local-build-only' || !['host','cross'].includes(r.mode) ||
      !['pass','failed'].includes(r.status) || typeof r.sdk_verified !== 'boolean' ||
      !['pass','not-run'].includes(r.host_tests) || !['pass','not-run'].includes(r.sdk_syntax) ||
      !['pass','not-run'].includes(r.cross_build) || !Array.isArray(r.errors) ||
      r.errors.length > 10 || r.errors.some((s:unknown)=>typeof s !== 'string' || s.length > 5000) ||
      r.sdk_sha256_expected !== '325cf5e1e14277d631a9280667f8952a9ac50f229cab70e3780f6f27e4d84725' ||
      r.sdk_ref !== '72cbf4b81df0bc92f7226392599f63ab73b6691f') throw new Error('Rapport de compilation invalide');
  if (r.sdk_syntax === 'pass' && !r.sdk_verified) throw new Error('SDK non vérifié');
  if (r.status === 'pass' && (r.host_tests !== 'pass' || r.errors.length)) throw new Error('Résultat incohérent');
  if (r.cross_build === 'pass') {
    if (r.mode !== 'cross' || r.status !== 'pass' || !r.sdk_verified || r.sdk_syntax !== 'pass' ||
      !r.artifact || typeof r.artifact.name !== 'string' || !/^[a-z0-9_-]+\.knl$/i.test(r.artifact.name) ||
      !Number.isSafeInteger(r.artifact.size) || r.artifact.size < 8 ||
      typeof r.artifact.sha256 !== 'string' || !digest.test(r.artifact.sha256)) throw new Error('Artefact déclaré incohérent');
  } else if (r.artifact !== null || (r.mode === 'cross' && r.status === 'pass')) throw new Error('Artefact non autorisé dans le rapport');
  return { schema: 1, mode:r.mode,status:r.status,host_tests:r.host_tests,sdk_verified:r.sdk_verified,
    sdk_syntax:r.sdk_syntax,cross_build:r.cross_build,artifact:r.artifact,errors:r.errors };
}
