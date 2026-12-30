// Accès typé au backend de bureau (Electron). En navigateur, l'API est absente :
// l'interface doit alors l'afficher clairement au lieu de simuler un succès.

export interface DesktopInfo {
  platform: string;
  versions: { electron: string; node: string; chrome: string };
  workspace: string;
  python: string | null;
  op1lab: string | null;
  packaged: boolean;
}

export interface FileInfo { name: string; bytes: number; modified: string }

export interface WorkspaceListing {
  root: string;
  firmware: FileInfo[];
  plugins: FileInfo[];
  study: string[];
}

export interface FirmwareCandidate { url: string; name: string }

export interface DiscoverResult { page: string; candidates: FirmwareCandidate[] }

export interface FetchResult { path: string; name: string; bytes: number; sha256: string }

export interface PythonRun { code: number; stdout: string; stderr: string }

export interface InstalledPlugin { name: string; bytes: number; sha256: string }

export interface DesktopApi {
  version: number;
  info(): Promise<DesktopInfo>;
  listWorkspace(): Promise<WorkspaceListing>;
  discoverFirmware(pageUrl: string): Promise<DiscoverResult>;
  fetchFirmware(url: string): Promise<FetchResult>;
  inspectArchive(filePath: string): Promise<PythonRun>;
  unpackArchive(filePath: string, targetName: string): Promise<PythonRun>;
  repackArchive(studyName: string, outputName: string): Promise<PythonRun>;
  compareArchives(a: string, b: string): Promise<PythonRun>;
  importPlugins(): Promise<{ imported: string[] }>;
  installPlugins(studyName: string, names: string[]): Promise<{ study: string; installed: InstalledPlugin[] }>;
}

declare global {
  interface Window { op1Desktop?: DesktopApi }
}

export function desktopApi(): DesktopApi | null {
  if (typeof window === 'undefined') return null;
  return window.op1Desktop ?? null;
}

export function isDesktop(): boolean {
  return desktopApi() !== null;
}

/** Page officielle par défaut pour découvrir les firmwares publiés. */
export const DEFAULT_DISCOVERY_PAGE = 'https://teenage.engineering/downloads/op-1';

/** Extrait les erreurs lisibles d'une exécution Python de l'atelier. */
export function summarizeRun(run: PythonRun): string {
  if (run.code === 0) {
    const firstLine = run.stdout.trim().split('\n')[0] ?? '';
    return firstLine.slice(0, 240) || 'terminé';
  }
  const errorLine = run.stderr.trim().split('\n').slice(-1)[0] ?? '';
  return `échec (code ${run.code}) : ${errorLine.slice(0, 240)}`;
}

/** Extrait une valeur d'un rapport JSON éventuel, sans jeter. */
export function parseJsonStdout<T>(stdout: string): T | null {
  const text = stdout.trim();
  if (!text.startsWith('{') && !text.startsWith('[')) return null;
  try { return JSON.parse(text) as T; } catch { return null; }
}
