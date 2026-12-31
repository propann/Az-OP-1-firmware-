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

export interface FileInfo { name: string; bytes: number; modified: string; kind?: string }

export interface WorkspaceListing {
  root: string;
  firmware: FileInfo[];
  plugins: FileInfo[];
  study: string[];
  built: BuiltArchive[];
}

export interface BuiltArchive { name: string; path: string; bytes: number; modified: string }

export interface DevicePlugin { name: string; bytes: number; sha256: string | null; warning: string | null }

export interface VolumeSignature {
  isOp1: boolean;
  layout: 'user' | 'firmware' | null;
  contentDir: string | null;
  userDirs: string[];
  reasons: string[];
}

export interface DeviceVolume {
  id: string;
  root: string;
  label: string;
  signature: VolumeSignature;
  pluginDir: string;
  writable: boolean;
  layout: 'user' | 'firmware' | null;
  canSendPlugins: boolean;
  plugins: DevicePlugin[];
  firmware: string[];
}

export interface CorpusItem {
  name: string;
  path: string;
  bytes: number;
  modified: string;
  sha256: string;
  code: number;
  format?: string | null;
  member_count?: number | null;
  crc32_valid?: boolean | null;
  valid?: boolean | null;
  crc32?: string | null;
  error?: string | null;
}

export interface Corpus { items: CorpusItem[]; total: number }

export interface CoreIdentity {
  file: string;
  core: string;
  bytes: number;
  sha256: string;
  known: string | null;
}

export interface DiffResult {
  left: string;
  right: string;
  folder: string;
  counts: { added: number; removed: number; changed: number; unchanged: number };
  sample: { added: string[]; removed: string[]; changed: string[] };
}

export interface ScreenArt { name: string; file: string; bytes: number; svg: string }

export interface FirmwareScreens {
  file: string;
  folder: string;
  screens: ScreenArt[];
  total: number;
}

export interface WorkshopOpen {
  canceled?: boolean;
  dir?: string;
  catalogText?: string;
  manifestText?: string | null;
  hasManifest?: boolean;
  variants?: string[];
}

export interface WorkshopBuild {
  firmware: string;
  path: string;
  buildText: string;
  bytes: number | null;
  sha256: string | null;
  present: boolean;
}

export interface WorkshopBuilds { builds: WorkshopBuild[]; total: number }

export interface WorkshopVerify {
  firmware: string;
  members: { path: string; sha256: string }[];
}

export interface DeviceFolder { name: string; files: number; bytes: number }

export interface DeviceFileEntry { path: string; bytes: number; modified: string }

export interface SpaceInfo { total: number; free: number }

export interface DeviceState {
  root: string;
  label: string;
  layout: 'user' | 'firmware' | null;
  canSendPlugins: boolean;
  pluginDir: string | null;
  reasons: string[];
  userDirs: string[];
  writable: boolean;
  space: SpaceInfo | null;
  totals: { folders: number; files: number; bytes: number };
  folders: DeviceFolder[];
  firmware: string[];
  plugins: DevicePlugin[];
  newest: DeviceFileEntry[];
  scannedAt: string;
}

export interface DeviceScan {
  platform: string;
  scanned: number;
  volumes: DeviceVolume[];
  pluginLimit: number;
  pluginCountLimit: number;
}

export interface PlanItem {
  name: string;
  bytes?: number;
  sha256?: string | null;
  warning?: string | null;
  reason?: string;
  previous?: string | null;
}

export interface SendPlan { add: PlanItem[]; replace: PlanItem[]; skip: PlanItem[]; refused: PlanItem[] }

export interface SendPlanResult { root: string; pluginDir: string; plan: SendPlan; summary: string }

export interface SentPlugin { name: string; bytes: number; sha256: string; replaced: boolean }

export interface SendResult {
  root: string;
  pluginDir: string;
  sent: SentPlugin[];
  skipped: PlanItem[];
  summary: string;
  plugins: DevicePlugin[];
}

export interface PushFirmwareResult {
  name: string;
  bytes: number;
  sha256: string;
  path: string;
  steps: string[];
}

export interface StudyEntry { path: string; bytes: number; extension: string }

export interface StudyTree { study: string; entries: StudyEntry[]; truncated: boolean; limit: number }

export interface ReplaceResult { replaced: string | null; bytes?: number; sha256?: string; source?: string }

export interface FirmwareCandidate { url: string; name: string }

export interface DiscoverResult { page: string; candidates: FirmwareCandidate[] }

export interface FetchResult { path: string; name: string; bytes: number; sha256: string }

export interface PythonRun { code: number; stdout: string; stderr: string }

export interface InstalledPlugin { name: string; bytes: number; sha256: string }

export interface EmulatorFile {
  name: string;
  role: string;
  bytes: number;
  present: boolean;
  /** false = facultatif (ex. partie différée d'un module scindé). */
  required?: boolean;
}

/** Une entrée du banc de firmwares (profiles.json du dossier d'émulation). */
export interface EmulatorProfile {
  id: string;
  label: string;
  note: string;
  dir: string;
  ldr: string;
  ready: boolean;
  missing: string[];
}

export interface EmulatorStatus {
  state: string;
  frames: number;
  guestSeconds: number;
  running: boolean;
  audioSalves?: number;
  audioFrames?: number;
  dir: string;
  ldr?: string;
  ready: boolean;
  files: EmulatorFile[];
  error?: string;
}

/** Frame de l'écran émulé : RGB565, 2 octets par pixel, comme le renvoie l'émulateur. */
export interface EmulatorFrame {
  width: number;
  height: number;
  pixels: ArrayBuffer;
}

/** SPORT de l'émulateur : float32 stéréo en base64, ~100 ms invité par salve. */
export interface EmulatorAudio {
  frames: number;
  pcm: string;
}

/** WAV écrit dans l'atelier (entrée ligne). */
export interface RecordingSaved {
  relative: string;
  file: string;
  bytes: number;
  sha256: string;
}

export interface DesktopApi {
  version: number;
  defaultWorkshopDir?: string | null;
  info(): Promise<DesktopInfo>;
  listWorkspace(): Promise<WorkspaceListing>;
  discoverFirmware(pageUrl: string): Promise<DiscoverResult>;
  fetchFirmware(url: string): Promise<FetchResult>;
  importFirmware?(): Promise<(FetchResult & { member_count: number; already: boolean }) | null>;
  inspectArchive(filePath: string): Promise<PythonRun>;
  unpackArchive(filePath: string, targetName: string, expectedSha256: string): Promise<PythonRun>;
  repackArchive(studyName: string, outputName: string): Promise<PythonRun>;
  compareArchives(a: string, b: string): Promise<PythonRun>;
  importPlugins(): Promise<{ imported: string[] }>;
  installPlugins(studyName: string, names: string[]): Promise<{ study: string; installed: InstalledPlugin[] }>;
  firmwareCorpus(): Promise<Corpus>;
  firmwareCore(relative: string): Promise<CoreIdentity>;
  firmwareScreens(relative: string): Promise<FirmwareScreens>;
  hundekraftOpen(dirPath?: string): Promise<WorkshopOpen>;
  hundekraftBuilds(): Promise<WorkshopBuilds>;
  hundekraftVerify(dirPath: string, relative: string): Promise<WorkshopVerify>;
  firmwareDiff(left: string, right: string): Promise<DiffResult>;
  scanDevices(): Promise<DeviceScan>;
  deviceState(volumeId: string): Promise<DeviceState>;
  planSend(volumeId: string, names: string[], options?: { allowReplace?: boolean }): Promise<SendPlanResult>;
  sendPlugins(volumeId: string, names: string[], options?: { allowReplace?: boolean }): Promise<SendResult>;
  removeDevicePlugin(volumeId: string, name: string): Promise<{ removed: string; plugins: DevicePlugin[] }>;
  pushFirmware(volumeId: string, relative: string): Promise<PushFirmwareResult>;
  studyTree(studyName: string): Promise<StudyTree>;
  replaceStudyFile(studyName: string, relative: string): Promise<ReplaceResult>;
  deleteStudyFile(studyName: string, relative: string): Promise<{ removed: string; bytes: number }>;
  emulatorStatus(): Promise<EmulatorStatus>;
  saveRecording(name: string, bytes: ArrayBuffer): Promise<RecordingSaved>;
  emulatorStop(): Promise<{ ok: boolean }>;
  emulatorKey(bank: number, pin: number, pressed: boolean, delayMs?: number): Promise<{ ok: boolean; reason?: string }>;
  emulatorStart(options?: { profileId?: string; dir?: string; ldr?: string }): Promise<{ ok: boolean; already?: boolean; reason?: string }>;
  emulatorProfiles(): Promise<EmulatorProfile[]>;
  onEmulatorFrame(handler: (frame: EmulatorFrame) => void): () => void;
  onEmulatorAudio(handler: (audio: EmulatorAudio) => void): () => void;
  onEmulatorState(handler: (state: Partial<EmulatorStatus>) => void): () => void;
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
  const parsed = parseJsonStdout<{error?: string}>(run.stdout);
  const errorLine = (typeof parsed?.error === 'string' ? parsed.error : run.stderr.trim().split('\n').slice(-1)[0]) || 'aucun détail fourni';
  return `échec (code ${run.code}) : ${errorLine.slice(0, 240)}`;
}

/** Extrait une valeur d'un rapport JSON éventuel, sans jeter. */
export function parseJsonStdout<T>(stdout: string): T | null {
  const text = stdout.trim();
  if (!text.startsWith('{') && !text.startsWith('[')) return null;
  try { return JSON.parse(text) as T; } catch { return null; }
}
