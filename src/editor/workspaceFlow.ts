import { LdrParser } from '../emulator/ldrParser';
import type { ArchiveReport } from './archiveReport';

export const MAX_SOURCE_BYTES = 64 * 1024 * 1024;
export const FIRMWARE_PROFILES = [
  ['unknown', 'Non renseigné'],
  ['stock-r246', 'Teenage Engineering R246'],
  ['hk-stable', 'Hundekraft 3.3.3 stable'],
  ['hk-beta', 'Hundekraft 3.4 beta 30'],
  ['other', 'Autre version'],
] as const;
export type FirmwareProfile = typeof FIRMWARE_PROFILES[number][0];
export interface FirmwareSource {
  name: string;
  bytes: number;
  sha256: string;
  crc32Valid: boolean | null;
  origin: 'browser' | 'desktop';
  headerErrors?: string[];
}

/** Identité de la copie en mémoire seulement, sans décoder LZMA ni TAR. */
export async function inspectLocalSource(file: Pick<File, 'name' | 'size' | 'arrayBuffer'>): Promise<FirmwareSource> {
  if (!/\.op1$/i.test(file.name)) throw new Error('Choisissez un fichier .op1.');
  if (file.size < 17 || file.size > MAX_SOURCE_BYTES) throw new Error('Fichier hors limites (17 octets à 64 Mio).');
  if (!globalThis.crypto?.subtle) throw new Error('SHA-256 indisponible : utiliser localhost ou HTTPS.');
  const raw = await file.arrayBuffer();
  if (raw.byteLength !== file.size) throw new Error('La taille a changé pendant la lecture.');
  const parsed = LdrParser.parse(new Uint8Array(raw), file.name);
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', raw));
  return {
    name: file.name, bytes: raw.byteLength,
    sha256: Array.from(digest, b => b.toString(16).padStart(2, '0')).join(''),
    crc32Valid: parsed.crc32Valid ?? null, origin: 'browser', headerErrors: parsed.errors,
  };
}

export type ReportRelation = 'absent' | 'no-source' | 'match' | 'mismatch';
export function reportRelation(source: FirmwareSource | null, report: ArchiveReport | null): ReportRelation {
  if (!report) return 'absent';
  if (!source) return 'no-source';
  return source.sha256.toLowerCase() === report.sha256.toLowerCase() && source.bytes === report.size
    ? 'match' : 'mismatch';
}

export type DesktopSection = 'source' | 'study' | 'control' | 'appareil' | 'ecran' | 'plugins' | 'idle';
export type FlowLocation =
  | { phase: 'source' }
  | { phase: 'modifications'; view: 'library' | 'create' | 'screen' | 'resources' }
  | { phase: 'control'; view: 'archive' | 'verify' | 'prepare' | 'build' }
  | { phase: 'advanced'; view: 'appareil' | 'ecran' | 'plugins' | 'hex' | 'catalogue' | 'plan' | 'rack' | 'workshop' | 'creation' | 'pipeline' };

export const DEFAULT_FLOW: FlowLocation = { phase: 'source' };

/** Les anciens repères Electron (captures, accès direct) restent valides. */
export function flowForHash(hash: string): FlowLocation | null {
  switch (hash.replace(/^#/, '').toLowerCase()) {
    case 'firmware': case 'source': return DEFAULT_FLOW;
    case 'modifications': return {phase:'modifications',view:'library'};
    case 'controle': return {phase:'control',view:'archive'};
    case 'appareil': return {phase:'advanced',view:'appareil'};
    case 'ecran': return {phase:'advanced',view:'ecran'};
    case 'plugins': return {phase:'advanced',view:'plugins'};
    default: return null;
  }
}
export function desktopSectionForFlow(flow: FlowLocation): DesktopSection {
  if (flow.phase === 'source') return 'source';
  if (flow.phase === 'modifications' && flow.view === 'resources') return 'study';
  if (flow.phase === 'control' && flow.view === 'archive') return 'control';
  if (flow.phase === 'advanced' && ['appareil','ecran','plugins'].includes(flow.view)) return flow.view as DesktopSection;
  return 'idle';
}

export function devicePlanKey(root: string | null, names: readonly string[], allowReplace: boolean, inventory: readonly {name:string; bytes:number; modified:string}[]): string {
  const relevant = inventory.filter(item => names.includes(item.name))
    .map(item => [item.name, item.bytes, item.modified]).sort((a,b) => String(a[0]).localeCompare(String(b[0])));
  return JSON.stringify([root, [...names].sort(), allowReplace, relevant]);
}

/** Même convention que safeName côté IPC ; aucune traversée ni chemin fourni. */
export function studyDirectoryName(name:string, firmwareName:string): string {
  return `${name.trim()}-${firmwareName.replace(/\.op1$/i,'')}`
    .replace(/[^A-Za-z0-9._-]/g,'_').replace(/\.{2,}/g,'_').replace(/^[._]+/,'').slice(0,80) || 'fichier';
}
