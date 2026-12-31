// Processus principal Electron — backend local de l'atelier OP-1.
// Regles : aucune commande arbitraire, aucun chemin hors du dossier de travail,
// aucun hote hors liste. Les chemins echanges avec l'interface sont TOUJOURS
// relatifs a l'espace de travail, ce qui rend le code identique sous Windows et Linux.
'use strict';

const { app, BrowserWindow, ipcMain, shell, dialog, nativeImage } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const fssync = require('node:fs');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { MAX_DOWNLOAD_BYTES, isAllowedUrl, safeName, assertInsidePath, extractCandidates } = require('./shared.cjs');
const {
  isPluginFile, pluginDirectory, classifyVolume, canSendPlugins, planSend, describePlan, idIssue,
  MAX_PLUGIN_BYTES, MAX_PLUGIN_COUNT,
} = require('./device.cjs');
const emulator = require('./emulator.cjs');
const { importFirmware, readBounded } = require('./firmware-import.cjs');
const { studyTarget, replaceStudyResource, deleteStudyResource } = require('./study-files.cjs');

const PY_TIMEOUT_MS = 180000;
const MAX_FIRMWARE_BYTES = 64 * 1024 * 1024;
const MAX_VOLUMES = 24;
const MAX_TREE_ENTRIES = 400;
const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

function magicKind(head) {
  const text = head ? head.toString('latin1').slice(0, 4) : '';
  if (text === 'KNPL') return 'kennel';
  if (text === 'OPMD') return 'opmod';
  if (text.startsWith('<svg')) return 'svg';
  if (text.startsWith('<?xm')) return 'op1r-xml';
  return 'inconnu';
}

function workspaceRoot() {
  return path.join(app.getPath('userData'), 'workspace');
}

async function ensureWorkspace() {
  const root = workspaceRoot();
  for (const dir of ['firmware', 'plugins', 'study']) {
    await fs.mkdir(path.join(root, dir), { recursive: true });
  }
  return root;
}

/** Retire les dossiers de travail cachés laissés par une session précédente. */
async function sweepHiddenStudies() {
  const root = workspaceRoot();
  const entries = await fs.readdir(path.join(root, 'study'), { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith('.')) continue;
    const full = path.join(root, 'study', entry.name);
    const stat = await fs.stat(full).catch(() => null);
    if (!stat || Date.now() - stat.mtimeMs < 6 * 3600 * 1000) continue;
    await fs.rm(full, { recursive: true, force: true }).catch(() => undefined);
  }
}

/** Chemin relatif -> chemin absolu confiné dans l'espace de travail. */
function resolveInWorkspace(root, relative) {
  if (typeof relative !== 'string' || !relative.trim()) throw new Error('chemin relatif attendu');
  if (path.isAbsolute(relative)) throw new Error('chemin absolu refusé : fournir un chemin relatif à l’espace');
  return assertInsidePath(root, path.join(root, relative));
}

async function pythonCommand() {
  const candidates = process.platform === 'win32' ? ['python', 'python3', 'py'] : ['python3', 'python'];
  for (const candidate of candidates) {
    const ok = await new Promise(resolve => {
      const probe = spawn(candidate, ['--version'], { stdio: 'ignore' });
      probe.on('error', () => resolve(false));
      probe.on('exit', code => resolve(code === 0));
    });
    if (ok) return candidate;
  }
  return null;
}

function repoRoot() {
  return app.isPackaged ? path.join(process.resourcesPath, 'app') : path.join(__dirname, '..');
}

function op1labPath() {
  return [path.join(repoRoot(), 'tools', 'op1lab.py'), path.join(__dirname, '..', 'tools', 'op1lab.py')]
    .find(p => fssync.existsSync(p)) || null;
}

async function runPython(args) {
  const bin = await pythonCommand();
  if (!bin) throw new Error('Python introuvable sur cette machine');
  const script = op1labPath();
  if (!script) throw new Error('tools/op1lab.py introuvable à côté de l’application');
  const cwd = await ensureWorkspace();
  return new Promise((resolve, reject) => {
    const child = spawn(bin, [script, ...args], { cwd, windowsHide: true });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => { child.kill(); reject(new Error('commande interrompue après 180 s')); }, PY_TIMEOUT_MS);
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => { if (stdout.length < 200001) stdout += chunk; });
    child.stderr.on('data', chunk => { if (stderr.length < 20001) stderr += chunk; });
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.on('close', code => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout: stdout.slice(0, 200000), stderr: stderr.slice(0, 20000) });
    });
  });
}

function assertHttpUrl(raw) {
  if (!isAllowedUrl(raw)) throw new Error(`URL refusée : ${String(raw).slice(0, 120)}`);
  return new URL(String(raw));
}

async function downloadToWorkspace(url) {
  const target = assertHttpUrl(url);
  const root = await ensureWorkspace();
  const response = await fetch(target, { redirect: 'follow' });
  if (!response.ok) throw new Error(`téléchargement refusé (${response.status})`);
  const declared = Number(response.headers.get('content-length') || '0');
  if (declared > MAX_DOWNLOAD_BYTES) throw new Error(`fichier annoncé trop gros (${declared} octets)`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > MAX_DOWNLOAD_BYTES) throw new Error('fichier plus gros que la limite');
  const name = safeName(decodeURIComponent(path.basename(target.pathname)) || 'firmware.bin');
  const destination = assertInsidePath(root, path.join(root, 'firmware', name));
  await fs.writeFile(destination, buffer);
  return { path: `firmware/${name}`, name, bytes: buffer.length, sha256: crypto.createHash('sha256').update(buffer).digest('hex') };
}

/** Messages du rendu pendant une verification : une erreur d'interface doit se lire, pas se deviner. */
const consoleLog = [];

function createWindow() {
  // En mode vérification (OP1_SMOKE), la fenêtre naît cachée : aucune fenêtre ne doit
  // surgir par-dessus le travail en cours. paintWhenInitiallyHidden garde le rendu actif,
  // sinon capturePage() renverrait une image vide.
  const headless = process.env.OP1_SMOKE === '1';
  const window = new BrowserWindow({
    width: 1280, height: 860, backgroundColor: '#09090b', title: 'Atelier OP-1',
    show: !headless,
    paintWhenInitiallyHidden: true,
    skipTaskbar: headless,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  });
  window.webContents.on('console-message', (_event, level, message, line) => {
    if (consoleLog.length >= 40) return;
    consoleLog.push({ level, line, message: String(message).slice(0, 300) });
  });
  if (isDev) window.loadURL(process.env.VITE_DEV_SERVER_URL);
  else window.loadURL(pathToFileURL(path.join(__dirname, '..', 'dist', 'index.html')).href);
  window.webContents.setWindowOpenHandler(({ url }) => {
    try { if (isAllowedUrl(url)) shell.openExternal(url); } catch { /* refusé */ }
    return { action: 'deny' };
  });
  // Le jack de la machine arrive sur l'entrée ligne du PC : l'atelier demande donc le micro,
  // ainsi que le MIDI (l'écoute de l'appareil). Seule cette fenêtre les obtient, et le son
  // demandé doit être de l'audio — jamais la caméra. Tout le reste est refusé.
  const allowedPermissions = new Set(['media', 'midi', 'midiSysex', 'audioCapture']);
  const session = window.webContents.session;
  session.setPermissionRequestHandler((contents, permission, callback, details) => {
    if (contents !== window.webContents || !allowedPermissions.has(permission)) return callback(false);
    if (permission !== 'media') return callback(true);
    const types = details && Array.isArray(details.mediaTypes) ? details.mediaTypes : [];
    callback(types.length === 0 || types.every(type => type === 'audio'));
  });
  session.setPermissionCheckHandler((contents, permission) => (
    contents === window.webContents && allowedPermissions.has(permission)
  ));
  return window;
}

ipcMain.handle('app:info', async () => {
  const root = await ensureWorkspace();
  return {
    platform: process.platform,
    versions: { electron: process.versions.electron, node: process.versions.node, chrome: process.versions.chrome },
    workspace: root,
    python: await pythonCommand(),
    op1lab: op1labPath(),
    packaged: app.isPackaged,
  };
});

ipcMain.handle('workspace:list', async () => {
  const root = await ensureWorkspace();
  const read = async (dir, withKind = false) => {
    try {
      const entries = await fs.readdir(path.join(root, dir), { withFileTypes: true });
      return Promise.all(entries.filter(e => e.isFile()).map(async entry => {
        const full = path.join(root, dir, entry.name);
        const stat = await fs.stat(full);
        const item = { name: entry.name, bytes: stat.size, modified: stat.mtime.toISOString() };
        if (!withKind) return item;
        // L'extension ne dit pas le format : on lit les quatre premiers octets.
        const handle = await fs.open(full, 'r').catch(() => null);
        if (!handle) return { ...item, kind: 'inconnu' };
        try {
          const buffer = Buffer.alloc(4);
          const { bytesRead } = await handle.read(buffer, 0, 4, 0);
          return { ...item, kind: magicKind(buffer.subarray(0, bytesRead)) };
        } finally {
          await handle.close().catch(() => undefined);
        }
      }));
    } catch { return []; }
  };
  const study = await fs.readdir(path.join(root, 'study'), { withFileTypes: true }).catch(() => []);
  return {
    root,
    firmware: await read('firmware'),
    plugins: await read('plugins', true),
    study: study.filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name),
    built: await Promise.all(study
      .filter(e => e.isFile() && /\.op1$/i.test(e.name))
      .map(async entry => {
        const stat = await fs.stat(path.join(root, 'study', entry.name));
        return { name: entry.name, path: `study/${entry.name}`, bytes: stat.size, modified: stat.mtime.toISOString() };
      })),
  };
});

ipcMain.handle('firmware:discover', async (_event, pageUrl) => {
  const url = assertHttpUrl(pageUrl);
  const response = await fetch(url, { redirect: 'follow' });
  if (!response.ok) throw new Error(`page refusée (${response.status})`);
  const html = (await response.text()).slice(0, 2 * 1024 * 1024);
  return { page: url.href, candidates: extractCandidates(html, url.href) };
});

ipcMain.handle('firmware:fetch', async (_event, url) => downloadToWorkspace(url));

ipcMain.handle('firmware:import', async () => {
  const picked = await dialog.showOpenDialog({
    title: 'Importer une copie du firmware OP-1',
    properties: ['openFile'],
    filters: [{ name: 'Firmware OP-1', extensions: ['op1'] }],
  });
  if (picked.canceled || !picked.filePaths[0]) return null;
  return importFirmware(await ensureWorkspace(), picked.filePaths[0], file => runPython(['inspect', file, '--summary']));
});

ipcMain.handle('archive:inspect', async (_event, relative) => {
  const root = await ensureWorkspace();
  return runPython(['inspect', resolveInWorkspace(root, relative), '--summary']);
});

ipcMain.handle('archive:unpack', async (_event, relative, targetName, expectedSha256) => {
  const root = await ensureWorkspace();
  const target = resolveInWorkspace(root, `study/${safeName(targetName || 'etude')}`);
  if (fssync.existsSync(target)) throw new Error('dossier d’étude déjà présent : choisir un autre nom');
  if (typeof expectedSha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(expectedSha256)) throw new Error('Choisissez une source avec une empreinte vérifiée.');
  return runPython(['unpack', resolveInWorkspace(root, relative), '-o', target, '--expected-sha256', expectedSha256]);
});

ipcMain.handle('archive:repack', async (_event, studyName, outputName) => {
  const root = await ensureWorkspace();
  const study = resolveInWorkspace(root, `study/${safeName(studyName)}`);
  if (typeof outputName !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,74}\.op1$/i.test(outputName) || outputName.includes('..'))
    throw new Error('Nom de sortie .op1 simple et unique requis.');
  const output = resolveInWorkspace(root, `study/${outputName}`);
  if (fssync.existsSync(output)) throw new Error('sortie déjà présente : choisir un autre nom');
  return runPython(['repack', study, '-o', output]);
});

ipcMain.handle('archive:compare', async (_event, a, b) => {
  const root = await ensureWorkspace();
  return runPython(['compare', resolveInWorkspace(root, a), resolveInWorkspace(root, b)]);
});

/** Importe des fichiers choisis par l'utilisateur dans l'espace de travail. */
ipcMain.handle('plugins:import', async () => {
  const picked = await dialog.showOpenDialog({
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Plugins kennel', extensions: ['knl'] }],
  });
  if (picked.canceled) return { imported: [] };
  const root = await ensureWorkspace();
  const imported = [];
  for (const source of picked.filePaths.slice(0, 64)) {
    if (!/\.knl$/i.test(source)) throw new Error(`extension refusée : ${path.basename(source)}`);
    const stat = await fs.stat(source);
    if (stat.size > MAX_PLUGIN_BYTES) throw new Error(`plugin trop gros : ${path.basename(source)}`);
    const name = safeName(path.basename(source));
    await fs.copyFile(source, assertInsidePath(root, path.join(root, 'plugins', name)));
    imported.push(name);
  }
  return { imported };
});

/** Copie des plugins déjà importés dans le dossier d'étude. */
ipcMain.handle('plugins:install', async (_event, studyName, names) => {
  if (!Array.isArray(names) || names.length === 0 || names.length > 64) throw new Error('1 à 64 plugins attendus');
  const root = await ensureWorkspace();
  const study = resolveInWorkspace(root, `study/${safeName(studyName)}`);
  const stat = await fs.stat(study).catch(() => null);
  if (!stat || !stat.isDirectory()) throw new Error('dossier d’étude inconnu');
  const target = path.join(study, 'content');
  await fs.mkdir(target, { recursive: true });
  const installed = [];
  for (const name of names) {
    const safe = safeName(name);
    if (!/\.knl$/i.test(safe)) throw new Error(`extension refusée : ${safe}`);
    const source = resolveInWorkspace(root, `plugins/${safe}`);
    const destination = assertInsidePath(root, path.join(target, safe));
    await fs.copyFile(source, destination);
    const buffer = await fs.readFile(destination);
    installed.push({ name: safe, bytes: buffer.length, sha256: crypto.createHash('sha256').update(buffer).digest('hex') });
  }
  return { study: safeName(studyName), installed };
});

// --- Appareil : un OP-1 monté en disk mode se présente comme un disque ---------

/** Racines candidates : lettres de lecteur Windows, points de montage Linux/macOS. */
function candidateVolumeRoots() {
  const roots = [];
  if (process.platform === 'win32') {
    const system = String(process.env.SystemDrive || 'C:').toUpperCase();
    for (let code = 68; code <= 90; code += 1) {
      const letter = String.fromCharCode(code);
      if (`${letter}:`.toUpperCase() === system) continue;
      try { fssync.statSync(`${letter}:\\`); roots.push(`${letter}:\\`); } catch { /* lecteur absent */ }
    }
    return roots.slice(0, MAX_VOLUMES);
  }
  const bases = process.platform === 'darwin' ? ['/Volumes', '/media', '/mnt'] : ['/media', '/run/media', '/mnt'];
  for (const base of bases) {
    let entries;
    try { entries = fssync.readdirSync(base, { withFileTypes: true }); } catch { continue; }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const full = path.join(base, entry.name);
      roots.push(full);
      try {
        for (const nested of fssync.readdirSync(full, { withFileTypes: true })) {
          if (nested.isDirectory()) roots.push(path.join(full, nested.name));
        }
      } catch { /* illisible */ }
    }
  }
  return [...new Set(roots)].slice(0, MAX_VOLUMES);
}

/** Plugins réellement présents dans le dossier du chargeur. */
async function readDevicePlugins(pluginDir) {
  const plugins = [];
  let entries;
  try { entries = await fs.readdir(pluginDir, { withFileTypes: true }); } catch (error) {
    if (error.code === 'ENOENT') return plugins;
    throw error;
  }
  for (const entry of entries) {
    if (!entry.isFile() || !isPluginFile(entry.name)) continue;
    const full = path.join(pluginDir, entry.name);
    const stat = await fs.stat(full);
    if (stat.size > MAX_PLUGIN_BYTES) {
      plugins.push({ name: entry.name, bytes: stat.size, sha256: null, warning: 'plus de 512 Kio : le firmware l’ignore' });
    } else {
      const buffer = await fs.readFile(full);
      plugins.push({
        name: entry.name, bytes: buffer.length,
        sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
        warning: idIssue(entry.name),
      });
    }
    if (plugins.length >= MAX_PLUGIN_COUNT) break;
  }
  return plugins.sort((a, b) => a.name.localeCompare(b.name));
}

async function scanVolume(root) {
  let entries;
  try { entries = await fs.readdir(root, { withFileTypes: true }); } catch { return null; }
  const signature = classifyVolume(entries.map(entry => ({ name: entry.name, isDirectory: entry.isDirectory() })));
  if (!signature.isOp1) return null;
  const pluginDir = pluginDirectory(root, signature.contentDir);
  const pluggable = canSendPlugins(signature);
  let writable = true;
  try { fssync.accessSync(root, fssync.constants.W_OK); } catch { writable = false; }
  return {
    id: root, root, label: path.basename(root) || root, signature, pluginDir, writable,
    layout: signature.layout,
    canSendPlugins: pluggable,
    plugins: pluggable ? await readDevicePlugins(pluginDir).catch(() => []) : [],
    firmware: entries.filter(entry => entry.isFile() && /\.op1$/i.test(entry.name)).map(entry => entry.name),
  };
}

/** Inventaire complet d'un volume : dossiers, espace, fichiers récents. */
async function deviceState(volumeId) {
  const volume = await requireVolume(volumeId);
  const folders = [];
  const files = [];
  let entries = [];
  try { entries = await fs.readdir(volume.root, { withFileTypes: true }); } catch { entries = []; }

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (/^System Volume Information$/i.test(entry.name)) continue;
    let count = 0;
    let bytes = 0;
    const stack = [path.join(volume.root, entry.name)];
    while (stack.length > 0) {
      const dir = stack.pop();
      let list;
      try { list = await fs.readdir(dir, { withFileTypes: true }); } catch { continue; }
      for (const item of list) {
        const full = path.join(dir, item.name);
        if (item.isDirectory()) { stack.push(full); continue; }
        if (!item.isFile()) continue;
        const stat = await fs.stat(full).catch(() => null);
        if (!stat) continue;
        count += 1;
        bytes += stat.size;
        if (files.length < 800) {
          files.push({
            path: path.relative(volume.root, full).split(path.sep).join('/'),
            bytes: stat.size,
            modified: stat.mtime.toISOString(),
          });
        }
      }
    }
    folders.push({ name: entry.name, files: count, bytes });
  }

  let space = null;
  try {
    const stats = await fs.statfs(volume.root);
    space = { total: Number(stats.blocks) * Number(stats.bsize), free: Number(stats.bfree) * Number(stats.bsize) };
  } catch { space = null; }

  files.sort((a, b) => (a.modified < b.modified ? 1 : -1));
  const totalFiles = folders.reduce((sum, folder) => sum + folder.files, 0);
  const totalBytes = folders.reduce((sum, folder) => sum + folder.bytes, 0);

  return {
    root: volume.root,
    label: volume.label,
    layout: volume.layout,
    canSendPlugins: volume.canSendPlugins,
    pluginDir: volume.canSendPlugins ? volume.pluginDir : null,
    reasons: volume.signature.reasons,
    userDirs: volume.signature.userDirs || [],
    writable: volume.writable,
    space,
    totals: { folders: folders.length, files: totalFiles, bytes: totalBytes },
    folders: folders.sort((a, b) => b.bytes - a.bytes),
    firmware: volume.firmware,
    plugins: volume.plugins,
    newest: files.slice(0, 8),
    scannedAt: new Date().toISOString(),
  };
}

/** Volume redemandé à chaque opération : jamais un chemin fourni par l'interface. */
async function requireVolume(volumeId) {
  if (typeof volumeId !== 'string' || !candidateVolumeRoots().includes(volumeId)) {
    throw new Error('volume inconnu : relancer la recherche d’appareil');
  }
  const volume = await scanVolume(volumeId);
  if (!volume) throw new Error('ce volume n’est plus reconnu comme un OP-1');
  return volume;
}

/** Plugins de l'espace de travail, mesurés avant tout envoi. */
async function stagedPlugins(names) {
  if (!Array.isArray(names) || names.length === 0) throw new Error('1 à 64 plugins attendus');
  if (names.length > MAX_PLUGIN_COUNT) throw new Error(`au plus ${MAX_PLUGIN_COUNT} plugins par envoi`);
  const root = await ensureWorkspace();
  const incoming = [];
  for (const raw of names) {
    const name = safeName(raw);
    if (!isPluginFile(name)) throw new Error(`extension refusée : ${name}`);
    const source = resolveInWorkspace(root, `plugins/${name}`);
    const stat = await fs.stat(source).catch(() => null);
    if (!stat || !stat.isFile()) throw new Error(`plugin absent de l’espace : ${name}`);
    if (stat.size > MAX_PLUGIN_BYTES) throw new Error(`${name} dépasse 512 Kio`);
    const buffer = await fs.readFile(source);
    incoming.push({ name, bytes: buffer.length, sha256: crypto.createHash('sha256').update(buffer).digest('hex') });
  }
  return incoming;
}

async function deviceScan() {
  const roots = candidateVolumeRoots();
  const volumes = [];
  for (const root of roots) {
    const volume = await scanVolume(root);
    if (volume) volumes.push(volume);
  }
  return { platform: process.platform, scanned: roots.length, volumes, pluginLimit: MAX_PLUGIN_BYTES, pluginCountLimit: MAX_PLUGIN_COUNT };
}

/** Catalogue : inspecte chaque .op1 de l'espace de travail (cache par mtime). */
const inspectionCache = new Map();

let corpusInFlight = null;

async function firmwareCorpus() {
  // Une seule inspection à la fois : deux appels simultanés se disputaient les mêmes fichiers.
  if (corpusInFlight) return corpusInFlight;
  corpusInFlight = (async () => {
  const root = await ensureWorkspace();
  const entries = await fs.readdir(path.join(root, 'firmware'), { withFileTypes: true }).catch(() => []);
  const items = [];
  for (const entry of entries) {
    if (!entry.isFile() || !/\.(op1|ldr)$/i.test(entry.name)) continue;
    const full = path.join(root, 'firmware', entry.name);
    const stat = await fs.stat(full);
    let digest = '';
    let report;
    try {
      const bytes = await readBounded(full);
      digest = crypto.createHash('sha256').update(bytes).digest('hex');
      const key = `${full}:${digest}`;
      report = inspectionCache.get(key);
      if (!report) {
        const run = await runPython(['inspect', full, '--summary']);
        const parsed = JSON.parse(run.stdout);
        if (parsed.sha256 !== digest || parsed.size !== bytes.length) throw new Error('Fichier changé pendant l’inspection.');
        report = {
          code: run.code, format: parsed.format ?? null, member_count: parsed.member_count ?? null,
          valid: run.code === 0 && parsed.valid === true,
          crc32_valid: parsed.crc32_valid ?? null, crc32: parsed.stored_crc32 ?? null,
          error: parsed.errors?.join(' · ').slice(0, 300) || parsed.error || null,
        };
        inspectionCache.set(key, report);
        if (inspectionCache.size > 64) inspectionCache.delete(inspectionCache.keys().next().value);
      }
    } catch (error) {
      report = { code: 2, valid: false, error: String(error.message || error).slice(0, 300) };
    }
    items.push({
      name: entry.name, path: `firmware/${entry.name}`, bytes: stat.size,
      modified: stat.mtime.toISOString(), sha256: digest, ...report,
    });
  }
  items.sort((a, b) => (a.name < b.name ? -1 : 1));
  return { items, total: items.length };
  })();
  try { return await corpusInFlight; } finally { corpusInFlight = null; }
}

/** Comparaison de deux firmwares : extraction de chacun dans un dossier d'étude, puis diffé. */
async function firmwareDiff(leftRelative, rightRelative) {
  const root = await ensureWorkspace();
  const left = resolveInWorkspace(root, leftRelative);
  const right = resolveInWorkspace(root, rightRelative);
  for (const file of [left, right]) {
    if (!/\.(op1)$/i.test(file)) throw new Error('comparaison limitée aux .op1');
    const stat = await fs.stat(file).catch(() => null);
    if (!stat || !stat.isFile()) throw new Error(`firmware introuvable : ${path.basename(file)}`);
  }
  const stamp = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
  const base = path.join(root, 'study', `.compare-${stamp}`);
  const leftDir = path.join(base, 'a');
  const rightDir = path.join(base, 'b');
  await fs.mkdir(base, { recursive: true });
  const unpackLeft = await runPython(['unpack', left, '-o', leftDir]);
  if (unpackLeft.code !== 0) throw new Error(`extraction impossible : ${unpackLeft.stderr.slice(-200).trim()}`);
  const unpackRight = await runPython(['unpack', right, '-o', rightDir]);
  if (unpackRight.code !== 0) throw new Error(`extraction impossible : ${unpackRight.stderr.slice(-200).trim()}`);
  const run = await runPython(['compare', leftDir, rightDir]);
  if (run.code !== 0) throw new Error(`comparaison impossible : ${run.stderr.slice(-200).trim()}`);
  const report = JSON.parse(run.stdout);
  if (!['added','removed','changed'].every(key => Array.isArray(report[key])) || !Number.isInteger(report.unchanged))
    throw new Error('Rapport de comparaison incomplet.');
  return {
    left: path.basename(left), right: path.basename(right),
    folder: `study/.compare-${stamp}`,
    counts: {
      added: report.added.length, removed: report.removed.length,
      changed: report.changed.length, unchanged: report.unchanged,
    },
    sample: {
      added: report.added.slice(0, 20), removed: report.removed.slice(0, 20), changed: report.changed.slice(0, 20),
    },
  };
}

/** Empreintes de cores connues : le manifest Hundekraft en publie deux. */
const KNOWN_CORES = [
  { sha256: 'f79d299f6f9019c998013a4176223a6a1bc999a2d8c54451346861f6ea455c74', label: 'core 2.46 stock' },
  { sha256: '70ca59d90f9581e2b9dd58bc4d8fb459b360bdb6dbe814959feb5c188aca1928', label: 'core 2.45 stock' },
  { sha256: '890f1b66e6c8', label: 'core 2.46 patché Hundekraft' },
];

/** Identité d'un firmware : empreinte de son OP1_vdk.ldr, extrait puis jeté. */
async function firmwareCore(relative) {
  const root = await ensureWorkspace();
  const source = resolveInWorkspace(root, relative);
  if (!/\.op1$/i.test(source)) throw new Error('identité limitée aux .op1');
  const stamp = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
  const target = path.join(app.getPath('temp'), 'az-op-1', `core-${stamp}`);
  try {
    const run = await runPython(['unpack', source, '-o', target]);
    if (run.code !== 0) throw new Error(`extraction impossible : ${run.stderr.slice(-200).trim()}`);
    const ldr = path.join(target, 'OP1_vdk.ldr');
    const buffer = await fs.readFile(ldr).catch(() => null);
    if (!buffer) throw new Error('aucun OP1_vdk.ldr dans ce conteneur');
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const known = KNOWN_CORES.find(core => sha256.startsWith(core.sha256));
    return {
      file: path.basename(source), core: 'OP1_vdk.ldr', bytes: buffer.length,
      sha256, known: known ? known.label : null,
    };
  } finally {
    await fs.rm(target, { recursive: true, force: true }).catch(() => undefined);
  }
}

/** Écrans réels d'un firmware : les SVG de `content/display`, extraits puis jetés. */
const screenCache = new Map();
const screensInFlight = new Map();

async function firmwareScreens(relative) {
  const root0 = await ensureWorkspace();
  const source0 = resolveInWorkspace(root0, relative);
  const key0 = `${source0}`;
  if (screensInFlight.has(key0)) return screensInFlight.get(key0);
  const task = firmwareScreensUncached(relative).finally(() => screensInFlight.delete(key0));
  screensInFlight.set(key0, task);
  return task;
}

async function firmwareScreensUncached(relative) {
  const root = await ensureWorkspace();
  const source = resolveInWorkspace(root, relative);
  if (!/\.op1$/i.test(source)) throw new Error('écrans limités aux .op1');
  const stat = await fs.stat(source);
  const key = `${source}:${stat.size}:${stat.mtimeMs}`;
  const cached = screenCache.get(key);
  if (cached) return cached;

  const stamp = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
  const target = path.join(app.getPath('temp'), 'az-op-1', `screens-${stamp}`);
  try {
    const run = await runPython(['unpack', source, '-o', target]);
    if (run.code !== 0) throw new Error(`extraction impossible : ${run.stderr.slice(-200).trim()}`);
    const dir = path.join(target, 'content', 'display');
    const entries = await fs.readdir(dir).catch(() => []);
    const screens = [];
    for (const name of entries.filter(item => /\.svg$/i.test(item)).sort()) {
      const svg = await fs.readFile(path.join(dir, name), 'utf8').catch(() => null);
      if (!svg) continue;
      screens.push({ name: name.replace(/\.svg$/i, ''), file: name, bytes: svg.length, svg: svg.slice(0, 200000) });
      if (screens.length >= 64) break;
    }
    const result = { file: path.basename(source), folder: 'content/display', screens, total: screens.length };
    screenCache.set(key, result);
    if (screenCache.size > 8) screenCache.delete(screenCache.keys().next().value);
    return result;
  } finally {
    await fs.rm(target, { recursive: true, force: true }).catch(() => undefined);
  }
}

// --- Compatibilité atelier Hundekraft : catalog.json + base/manifest.json ---

async function hundekraftOpen(dirPath) {
  let dir = typeof dirPath === 'string' && dirPath.trim() ? path.resolve(dirPath) : null;
  if (!dir) {
    const picked = await dialog.showOpenDialog({ properties: ['openDirectory'] });
    if (picked.canceled || picked.filePaths.length === 0) return { canceled: true };
    dir = picked.filePaths[0];
  }
  const catalogText = await fs.readFile(path.join(dir, 'catalog.json'), 'utf8').catch(() => null);
  if (!catalogText) throw new Error('catalog.json introuvable dans ce dossier');
  const manifestPath = path.join(dir, 'base', 'manifest.json');
  const manifestText = await fs.readFile(manifestPath, 'utf8').catch(() => null);
  const variants = await fs.readdir(path.join(dir, 'variants')).catch(() => []);
  return {
    dir,
    catalogText: catalogText.slice(0, 400000),
    manifestText: manifestText ? manifestText.slice(0, 400000) : null,
    hasManifest: Boolean(manifestText),
    variants: variants.slice(0, 32),
  };
}

async function hundekraftVerify(dirPath, firmwareRelative) {
  if (typeof dirPath !== 'string' || !dirPath.trim()) throw new Error('dossier d’atelier attendu');
  const manifestText = await fs.readFile(path.join(path.resolve(dirPath), 'base', 'manifest.json'), 'utf8').catch(() => null);
  if (!manifestText) throw new Error('base/manifest.json introuvable');
  let manifest;
  try { manifest = JSON.parse(manifestText); } catch { throw new Error('manifest illisible'); }

  const root = await ensureWorkspace();
  const source = resolveInWorkspace(root, firmwareRelative);
  if (!/\.op1$/i.test(source)) throw new Error('vérification limitée aux .op1');
  const stamp = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
  const target = path.join(app.getPath('temp'), 'az-op-1', `hunde-${stamp}`);
  try {
    const run = await runPython(['unpack', source, '-o', target]);
    if (run.code !== 0) throw new Error(`extraction impossible : ${run.stderr.slice(-200).trim()}`);
    const listed = [...(manifest.patched_files || []), ...(manifest.added_files || [])];
    const members = [];
    for (const item of listed.slice(0, 200)) {
      const relative = String((item && item.path) || '');
      if (!relative) continue;
      const buffer = await fs.readFile(path.join(target, ...relative.split('/'))).catch(() => null);
      members.push({
        path: relative,
        sha256: buffer ? crypto.createHash('sha256').update(buffer).digest('hex') : '',
      });
    }
    return { firmware: path.basename(source), members };
  } finally {
    await fs.rm(target, { recursive: true, force: true }).catch(() => undefined);
  }
}

/** Builds Hundekraft présents dans l'espace : `<firmware>.op1` + `<firmware>.op1.build.json`. */
async function hundekraftBuilds() {
  const root = await ensureWorkspace();
  const dir = path.join(root, 'firmware');
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const builds = [];
  for (const entry of entries) {
    if (!entry.isFile() || !/\.build\.json$/i.test(entry.name)) continue;
    const stripped = entry.name.replace(/\.build\.json$/i, '');
    const firmwareName = /\.op1$/i.test(stripped) ? stripped : `${stripped}.op1`;
    const firmwarePath = path.join(dir, firmwareName);
    const stat = await fs.stat(firmwarePath).catch(() => null);
    const buffer = stat ? await fs.readFile(firmwarePath).catch(() => null) : null;
    builds.push({
      firmware: firmwareName,
      path: `firmware/${firmwareName}`,
      buildText: (await fs.readFile(path.join(dir, entry.name), 'utf8').catch(() => '')).slice(0, 200000),
      bytes: stat ? stat.size : null,
      sha256: buffer ? crypto.createHash('sha256').update(buffer).digest('hex') : null,
      present: Boolean(stat),
    });
    if (builds.length >= 16) break;
  }
  return { builds, total: builds.length };
}

ipcMain.handle('hundekraft:builds', () => hundekraftBuilds());
ipcMain.handle('hundekraft:open', (_event, dirPath) => hundekraftOpen(dirPath));
ipcMain.handle('hundekraft:verify', (_event, dirPath, firmwareRelative) => hundekraftVerify(dirPath, firmwareRelative));
ipcMain.handle('firmware:screens', (_event, relative) => firmwareScreens(relative));
ipcMain.handle('firmware:core', (_event, relative) => firmwareCore(relative));
ipcMain.handle('firmware:corpus', () => firmwareCorpus());
ipcMain.handle('firmware:diff', (_event, left, right) => firmwareDiff(left, right));

ipcMain.handle('device:scan', () => deviceScan());

async function devicePlan(volumeId, names, options) {
  const volume = await requireVolume(volumeId);
  const incoming = await stagedPlugins(names);
  const plan = planSend(volume.plugins, incoming, { allowReplace: Boolean(options && options.allowReplace) });
  return { root: volume.root, pluginDir: volume.pluginDir, plan, summary: describePlan(plan) };
}

ipcMain.handle('device:state', (_event, volumeId) => deviceState(volumeId));

ipcMain.handle('device:plan', (_event, volumeId, names, options) => devicePlan(volumeId, names, options));

async function deviceSend(volumeId, names, options) {
  const volume = await requireVolume(volumeId);
  const root = await ensureWorkspace();
  const incoming = await stagedPlugins(names);
  const plan = planSend(volume.plugins, incoming, { allowReplace: Boolean(options && options.allowReplace) });
  if (plan.refused.length > 0) {
    throw new Error(`envoi refusé : ${plan.refused.map(item => `${item.name || 'envoi'} (${item.reason})`).join(' ; ')}`);
  }
  if (plan.add.length + plan.replace.length === 0) {
    return { root: volume.root, pluginDir: volume.pluginDir, sent: [], skipped: plan.skip, summary: describePlan(plan), plugins: volume.plugins };
  }
  await fs.mkdir(volume.pluginDir, { recursive: true });
  const sent = [];
  for (const item of [...plan.add, ...plan.replace]) {
    const source = resolveInWorkspace(root, `plugins/${item.name}`);
    const target = assertInsidePath(volume.pluginDir, path.join(volume.pluginDir, item.name));
    const temp = assertInsidePath(volume.pluginDir, `${target}.part`);
    const data = await fs.readFile(source);
    await fs.writeFile(temp, data);
    const digest = crypto.createHash('sha256').update(await fs.readFile(temp)).digest('hex');
    if (digest !== item.sha256) {
      await fs.rm(temp, { force: true });
      throw new Error(`écriture corrompue sur ${item.name} : rien n’a été remplacé`);
    }
    await fs.rm(target, { force: true });
    await fs.rename(temp, target);
    sent.push({ name: item.name, bytes: data.length, sha256: digest, replaced: plan.replace.some(entry => entry.name === item.name) });
  }
  const after = await scanVolume(volume.root);
  return {
    root: volume.root, pluginDir: volume.pluginDir, sent, skipped: plan.skip,
    summary: describePlan(plan), plugins: after ? after.plugins : [],
  };
}

ipcMain.handle('device:send', (_event, volumeId, names, options) => deviceSend(volumeId, names, options));

async function deviceRemove(volumeId, name) {
  const volume = await requireVolume(volumeId);
  const safe = safeName(name);
  if (!isPluginFile(safe)) throw new Error(`extension refusée : ${safe}`);
  const target = assertInsidePath(volume.pluginDir, path.join(volume.pluginDir, safe));
  await fs.rm(target);
  const after = await scanVolume(volume.root);
  return { removed: safe, plugins: after ? after.plugins : [] };
}

ipcMain.handle('device:remove', (_event, volumeId, name) => deviceRemove(volumeId, name));

async function devicePushFirmware(volumeId, relative) {
  const volume = await requireVolume(volumeId);
  const root = await ensureWorkspace();
  const source = resolveInWorkspace(root, relative);
  if (!/\.op1$/i.test(source)) throw new Error('seul un .op1 se dépose sur l’appareil');
  const stat = await fs.stat(source);
  if (stat.size > MAX_FIRMWARE_BYTES) throw new Error('firmware trop gros pour être déposé');
  const name = safeName(path.basename(source));
  const target = assertInsidePath(volume.root, path.join(volume.root, name));
  const temp = assertInsidePath(volume.root, `${target}.part`);
  const data = await fs.readFile(source);
  await fs.writeFile(temp, data);
  const landed = crypto.createHash('sha256').update(await fs.readFile(temp)).digest('hex');
  const expected = crypto.createHash('sha256').update(data).digest('hex');
  if (landed !== expected) {
    await fs.rm(temp, { force: true });
    throw new Error('copie incomplète : rien n’a été déposé sur l’appareil');
  }
  await fs.rm(target, { force: true });
  await fs.rename(temp, target);
  return {
    name, bytes: data.length, sha256: landed, path: target,
    steps: [
      'Le fichier est déposé à la racine de l’appareil : éjectez le disque avant de débrancher.',
      'L’installation se fait ensuite sur l’OP-1, depuis son menu de démarrage.',
      'Aucun flash n’est piloté depuis l’ordinateur : l’appareil reste maître de son installation.',
    ],
  };
}

ipcMain.handle('device:pushFirmware', (_event, volumeId, relative) => devicePushFirmware(volumeId, relative));

// --- Édition de l'étude : voir, remplacer, supprimer avant de reconstruire -----

ipcMain.handle('study:tree', async (_event, studyName) => {
  const root = await ensureWorkspace();
  const study = resolveInWorkspace(root, `study/${safeName(studyName)}`);
  const entries = [];
  const walk = async (dir, prefix) => {
    let list;
    try { list = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of list.sort((a, b) => a.name.localeCompare(b.name))) {
      if (entries.length >= MAX_TREE_ENTRIES) return;
      if (entry.name.startsWith('.')) continue;
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { await walk(full, relative); continue; }
      if (!entry.isFile()) continue;
      const stat = await fs.stat(full);
      entries.push({ path: relative, bytes: stat.size, extension: path.extname(entry.name).toLowerCase() });
    }
  };
  await walk(study, '');
  return { study: safeName(studyName), entries, truncated: entries.length >= MAX_TREE_ENTRIES, limit: MAX_TREE_ENTRIES };
});

ipcMain.handle('study:replaceFile', async (_event, studyName, relative) => {
  const root = await ensureWorkspace();
  // Refus avant même l'ouverture du sélecteur.
  await studyTarget(root, studyName, relative);
  const picked = await dialog.showOpenDialog({ properties: ['openFile'] });
  if (picked.canceled || picked.filePaths.length === 0) return { replaced: null };
  return replaceStudyResource(root, studyName, relative, picked.filePaths[0]);
});

ipcMain.handle('study:deleteFile', async (_event, studyName, relative) =>
  deleteStudyResource(await ensureWorkspace(), studyName, relative));

/**
 * Enregistrement de l'entree ligne : un WAV mono 16 bits ecrit dans l'atelier.
 * Le contenu est verifie (en-tete RIFF) avant d'ecrire : un fichier corrompu ne doit pas
 * atterrir dans l'espace de travail sous un nom qui promet du son.
 */
ipcMain.handle('audio:save', async (_event, name, bytes) => {
  const root = await ensureWorkspace();
  const buffer = ArrayBuffer.isView(bytes) ? Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength) : Buffer.from(bytes || []);
  if (buffer.length <= 44) throw new Error('enregistrement vide');
  if (buffer.length > 64 * 1024 * 1024) throw new Error('enregistrement trop gros');
  if (buffer.subarray(0, 4).toString('latin1') !== 'RIFF') throw new Error('ce n’est pas un WAV');
  const dir = path.join(root, 'recordings');
  await fs.mkdir(dir, { recursive: true });
  const base = safeName(String(name || 'entree-ligne'), 60).replace(/\.wav$/i, '');
  const file = `${base}.wav`;
  const target = assertInsidePath(root, path.join(dir, file));
  await fs.writeFile(target, buffer);
  return {
    relative: `recordings/${file}`, file, bytes: buffer.length,
    sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
  };
});

// Emulateur : le demarrage est explicite, jamais automatique.
ipcMain.handle('emulator:status', async () => emulator.status());
ipcMain.handle('emulator:start', async (_event, options) => emulator.start(options ?? {}));
ipcMain.handle('emulator:profiles', async () => emulator.emulatorProfiles());
ipcMain.handle('emulator:stop', async () => emulator.stop());
ipcMain.handle('emulator:key', async (_event, bank, pin, pressed, delayMs) => emulator.key(bank, pin, pressed, delayMs));

app.whenReady().then(async () => {
  await ensureWorkspace();
  await sweepHiddenStudies();
  const window = createWindow();

  // L'emulateur ne peint pas la fenetre : il envoie ses frames a l'interface, qui les dessine
  // dans la decoupe de l'ecran du panneau. Rien n'est transfere quand la fenetre est detruite.
  emulator.onState(state => {
    if (!window.isDestroyed()) window.webContents.send('emulator:state', state);
  });
  emulator.onFrame(frame => {
    if (!window.isDestroyed()) window.webContents.send('emulator:frame', frame);
  });
  // Le SPORT du firmware (float32 stéréo) suit le même chemin que les frames.
  emulator.onAudio(audio => {
    if (!window.isDestroyed()) window.webContents.send('emulator:audio', audio);
  });

  if (process.env.OP1_SMOKE === '1') {
    // mode verification automatisee : on charge, on rapporte, on quitte
    window.webContents.once('did-finish-load', async () => {
      const root = await ensureWorkspace();
      console.log(JSON.stringify({
        smoke: 'ok',
        platform: process.platform,
        electron: process.versions.electron,
        workspace: root,
        python: await pythonCommand(),
        op1lab: op1labPath(),
        preload: fssync.existsSync(path.join(__dirname, 'preload.cjs')),
        dist: fssync.existsSync(path.join(__dirname, '..', 'dist', 'index.html')),
      }));
      const reportPath = path.join(app.getPath('userData'), 'smoke.json');
      const report = { smoke: 'ok', platform: process.platform, electron: process.versions.electron, packaged: app.isPackaged };
      if (process.env.OP1_SELFTEST) {
        try {
          const root2 = await ensureWorkspace();
          const source = process.env.OP1_SELFTEST;
          const name = safeName(path.basename(source));
          await fs.copyFile(source, assertInsidePath(root2, path.join(root2, 'firmware', name)));
          const run = await runPython(['inspect', assertInsidePath(root2, path.join(root2, 'firmware', name))]);
          report.selftest = { file: name, code: run.code, stdoutHead: run.stdout.slice(0, 400), stderrHead: run.stderr.slice(0, 400) };
        } catch (error) {
          report.selftest = { error: String(error && error.message ? error.message : error) };
        }
      }
      if (process.env.OP1_DEVICE_TEST) {
        try {
          const scan = await deviceScan();
          const prefix = String(process.env.OP1_DEVICE_TEST).slice(0, 2).toUpperCase();
          const found = scan.volumes.find(volume => volume.root.slice(0, 2).toUpperCase() === prefix);
          const staged = String(process.env.OP1_DEVICE_PLUGINS || '').split(',').map(n => n.trim()).filter(Boolean);
          report.device = {
            scanned: scan.scanned,
            volumes: scan.volumes.map(volume => ({
              root: volume.root, pluginDir: volume.pluginDir,
              reasons: volume.signature.reasons, plugins: volume.plugins.map(item => item.name),
            })),
          };
          if (!found) throw new Error('volume de test non reconnu');
          if (staged.length > 0) {
            const allowReplace = process.env.OP1_DEVICE_ALLOW_REPLACE === '1';
            const plan = await devicePlan(found.id, staged, { allowReplace });
            report.device.plan = plan.summary;
            if (plan.plan.refused.length > 0) {
              report.device.refused = plan.plan.refused.map(item => ({ name: item.name, reason: item.reason }));
              try { await deviceSend(found.id, staged, { allowReplace }); report.device.sendThrew = false; }
              catch (error) { report.device.sendThrew = String(error.message).slice(0, 120); }
            } else {
              const sent = await deviceSend(found.id, staged, { allowReplace });
              report.device.replaced = sent.sent.filter(item => item.replaced).map(item => item.name);
              report.device.sent = sent.sent.map(item => ({ name: item.name, bytes: item.bytes }));
              report.device.pluginsAfter = sent.plugins.map(item => item.name);
              report.device.secondPlan = (await devicePlan(found.id, staged, { allowReplace })).summary;
            }
          }
          if (process.env.OP1_DEVICE_REMOVE) {
            const removed = await deviceRemove(found.id, process.env.OP1_DEVICE_REMOVE);
            report.device.removed = removed.removed;
            report.device.pluginsEnd = removed.plugins.map(item => item.name);
          }
          if (process.env.OP1_DEVICE_FIRMWARE) {
            const push = await devicePushFirmware(found.id, process.env.OP1_DEVICE_FIRMWARE);
            report.device.pushed = { name: push.name, bytes: push.bytes, sha256: push.sha256 };
          }
        } catch (error) {
          report.device = { error: String(error && error.message ? error.message : error) };
        }
      }
      if (process.env.OP1_MIDI_TEST === '1') {
        const result = await window.webContents.executeJavaScript(`(async () => {
          try {
            if (!navigator.requestMIDIAccess) return { supported: false };
            const access = await navigator.requestMIDIAccess({ sysex: true });
            return {
              supported: true,
              inputs: [...access.inputs.values()].map(p => ({ id: p.id, name: p.name, manufacturer: p.manufacturer, state: p.state })),
              outputs: [...access.outputs.values()].map(p => ({ id: p.id, name: p.name })),
            };
          } catch (error) { return { supported: false, error: String(error && error.message ? error.message : error) }; }
        })()`).catch(error => ({ executeError: String(error) }));
        report.midi = result;
      }
      if (process.env.OP1_AUDIO_TEST === '1') {
        // Ce que le moteur voit vraiment : entrees et sorties, etiquetees. Le relevé Windows ne
        // montre qu'une sortie OP-1 ; ceci dit si le navigateur en voit davantage.
        try {
          report.audio = await window.webContents.executeJavaScript(`(async () => {
            const media = navigator.mediaDevices;
            if (!media || !media.enumerateDevices) return { supported: false };
            const devices = await media.enumerateDevices();
            const describe = list => list.map(d => ({ kind: d.kind, label: d.label || d.deviceId }));
            return {
              supported: true,
              inputs: describe(devices.filter(d => d.kind === 'audioinput')),
              outputs: describe(devices.filter(d => d.kind === 'audiooutput')),
              op1: devices.filter(d => /op-?1/i.test(d.label)).map(d => ({ kind: d.kind, label: d.label })),
            };
          })()`).catch(error => ({ error: String(error) }));
          // Le contexte audio peut aussi donner ses capacites une fois ouvert.
          report.audio.op1Shell = (await window.webContents.executeJavaScript(
            `navigator.mediaDevices && navigator.mediaDevices.getSupportedConstraints ? Object.keys(navigator.mediaDevices.getSupportedConstraints()).length : 0`,
          ).catch(() => null));
        } catch (error) {
          report.audio = { erreur: String(error && error.message ? error.message : error) };
        }
      }
      if (process.env.OP1_INPUT_TEST) {
        // Entree ligne : on mesure le signal qui arrive vraiment, avec le code de production
        // (le pont est installe par l'application au demarrage). Le WAV ressort par le meme
        // chemin que le bouton « enregistrer » : pont preload puis ipcMain, pas un raccourci.
        try {
          const wanted = Number(process.env.OP1_INPUT_TEST);
          const ms = Number.isFinite(wanted) && wanted >= 200 ? Math.min(15000, wanted) : 2500;
          const device = process.env.OP1_INPUT_DEVICE || '';
          const name = `entree-ligne-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`;
          report.lineInput = await window.webContents.executeJavaScript(`(async () => {
            if (!window.__op1LineInput || !window.op1Desktop) return { erreur: 'pont absent : application pas a jour' };
            const capture = await window.__op1LineInput.capture({ ms: ${ms}, deviceId: ${JSON.stringify(device)} });
            const bytes = typeof capture.wavBase64 === 'string'
              ? Uint8Array.from(atob(capture.wavBase64), c => c.charCodeAt(0))
              : null;
            delete capture.wavBase64;
            if (!bytes) return capture;
            capture.saved = await window.op1Desktop.saveRecording(${JSON.stringify(name)}, bytes.buffer)
              .catch(error => ({ erreur: String(error && error.message ? error.message : error) }));
            return capture;
          })()`).catch(error => ({ erreur: String(error && error.message ? error.message : error) }));
        } catch (error) {
          report.lineInput = { erreur: String(error && error.message ? error.message : error) };
        }
      }
      if (process.env.OP1_INPUT_SCAN) {
        // Toutes les entrees, l'une apres l'autre : niveau, raie dominante et part du secteur.
        // C'est ce qui dit sur quelle prise on est branche et laquelle est la moins bruitee.
        try {
          const wanted = Number(process.env.OP1_INPUT_SCAN);
          const ms = Number.isFinite(wanted) && wanted >= 300 ? Math.min(4000, wanted) : 1200;
          report.inputScan = await window.webContents.executeJavaScript(
            `window.__op1LineInput ? window.__op1LineInput.scan({ ms: ${ms} }) : { error: 'pont absent' }`,
          ).catch(error => ({ error: String(error && error.message ? error.message : error) }));
        } catch (error) {
          report.inputScan = { erreur: String(error && error.message ? error.message : error) };
        }
      }
      if (process.env.OP1_INPUT_WATCH) {
        // Guetteur : on surveille la liste des entrees pendant N secondes et on note chaque
        // changement. C'est ce qui dit si l'appareil expose enfin son entree USB, et a quel moment
        // exact — au lieu de relancer l'application pour deviner.
        try {
          const wanted = Number(process.env.OP1_INPUT_WATCH);
          const seconds = Math.min(120, Math.max(5, Number.isFinite(wanted) ? wanted : 30));
          const changes = [];
          let last = '';
          // Une premiere ouverture debloque les libelles : sans elle, enumerateDevices rend des
          // identifiants opaques et on ne peut pas nommer ce qui apparait.
          await window.webContents.executeJavaScript(`(async () => {
            try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(t => t.stop()); } catch (error) { return String(error && error.message); }
            return 'ok';
          })()`).catch(() => undefined);
          const deadline = Date.now() + seconds * 1000;
          while (Date.now() < deadline) {
            const list = await window.webContents.executeJavaScript(
              `navigator.mediaDevices.enumerateDevices().then(ds => ds.filter(d => d.kind === 'audioinput').map(d => d.label || d.deviceId))`,
            ).catch(() => []);
            const inputs = Array.isArray(list) ? list : [];
            const key = inputs.join(' | ');
            if (key !== last) {
              changes.push({ at: new Date().toISOString().slice(11, 19), count: inputs.length, inputs });
              last = key;
            }
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
          report.inputWatch = { seconds, changes };
        } catch (error) {
          report.inputWatch = { erreur: String(error && error.message ? error.message : error) };
        }
      }
      if (process.env.OP1_HUNDEKRAFT_TEST) {
        try {
          const opened = await hundekraftOpen(process.env.OP1_HUNDEKRAFT_TEST);
          const verified = await hundekraftVerify(process.env.OP1_HUNDEKRAFT_TEST, process.env.OP1_HUNDEKRAFT_FIRMWARE || 'firmware/op1_246.op1');
          let ok = 0;
          let bad = 0;
          for (const member of verified.members) {
            const listed = [].concat(
              (JSON.parse(opened.manifestText || '{}').patched_files || []).map(x => ({ path: x.path, sha: x.result_sha256 })),
              (JSON.parse(opened.manifestText || '{}').added_files || []).map(x => ({ path: x.path, sha: x.sha256 })),
            ).find(x => x.path === member.path);
            if (listed && listed.sha === member.sha256) ok += 1; else if (listed) bad += 1;
          }
          report.hundekraft = {
            dir: opened.dir, hasManifest: opened.hasManifest, variants: opened.variants.length,
            firmware: verified.firmware, checked: verified.members.length, conformes: ok, ecarts: bad,
          };
        } catch (error) {
          report.hundekraft = { erreur: String(error && error.message ? error.message : error) };
        }
      }
      if (process.env.OP1_EMU_TEST === '1') {
        try {
          const target = Number(process.env.OP1_EMU_FRAMES || 3);
          // Impulsion clavier optionnelle : OP1_EMU_TAP="bank,pin" à la OP1_EMU_TAP_AT-ième image.
          // La preuve « touche → écran » : la trame d'avant et celle d'après doivent différer.
          const tapSpec = String(process.env.OP1_EMU_TAP || '').trim();
          const tapAt = Number(process.env.OP1_EMU_TAP_AT || Math.max(1, Math.floor(target / 2)));
          let seen = 0;
          let last = null;
          let atTap = null;
          let tapped = false;
          const off = emulator.onFrame(frame => {
            seen += 1;
            last = frame;
            if (tapSpec && !tapped && seen >= tapAt) {
              atTap = frame;
              tapped = true;
              const [bank, pin] = tapSpec.split(',').map(part => Number(part.trim()));
              emulator.tap(bank, pin);
            }
          });
          // OP1_EMU_PROFILE démarre un profil du banc (profiles.json) plutôt que les variables d'env.
          const started = emulator.start(process.env.OP1_EMU_PROFILE ? { profileId: process.env.OP1_EMU_PROFILE } : {});
          const waitMs = Number(process.env.OP1_EMU_WAIT_MS || 45000);
          const deadline = Date.now() + waitMs;
          while (Date.now() < deadline && seen < target) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
          off();
          const finalState = emulator.status();
          // OP1_EMU_KEEP=1 laisse l'émulateur tourner : la capture d'écran qui suit doit montrer
          // l'image émulée dans la découpe du panneau, pas un écran revenu au SVG.
          if (process.env.OP1_EMU_KEEP !== '1') emulator.stop();
          // Empreinte d'une trame RGB565 : SHA-256 + pixels allumés (seuil 40 sur les canaux,
          // comme l'analyse des PNG de preuve headless).
          const fingerprint = (frame) => {
            const source = new Uint16Array(frame.pixels);
            let lit = 0;
            for (let index = 0; index < source.length; index += 1) {
              const value = source[index];
              const red = ((value >> 11) & 0x1f) << 3;
              const green = ((value >> 5) & 0x3f) << 2;
              const blue = (value & 0x1f) << 3;
              if (red > 40 || green > 40 || blue > 40) lit += 1;
            }
            return { lit, sha256: crypto.createHash('sha256').update(Buffer.from(frame.pixels)).digest('hex') };
          };
          report.emulator = {
            started, state: finalState.state, frames: seen,
            guestSeconds: finalState.guestSeconds, dir: finalState.dir, ldr: finalState.ldr,
            audioSalves: finalState.audioSalves ?? 0, audioFrames: finalState.audioFrames ?? 0,
            files: finalState.files.map(file => `${file.name}:${file.present ? file.bytes : 'absent'}`),
          };
          if (tapSpec) {
            report.emulator.tap = { spec: tapSpec, atFrame: tapped ? tapAt : null };
            if (atTap) report.emulator.beforeTap = fingerprint(atTap);
            if (tapped && last) report.emulator.afterTap = fingerprint(last);
          }
          if (last) {
            const frame = last;
            // RGB565 -> BGRA pour nativeImage, puis PNG : la meme preuve qu'une capture d'ecran.
            const pixels = new Uint8Array(frame.width * frame.height * 4);
            const source = new Uint16Array(frame.pixels);
            for (let index = 0; index < source.length; index += 1) {
              const value = source[index];
              const red = (value >> 11) & 0x1f;
              const green = (value >> 5) & 0x3f;
              const blue = value & 0x1f;
              pixels[index * 4] = (blue << 3) | (blue >> 2);
              pixels[index * 4 + 1] = (green << 2) | (green >> 4);
              pixels[index * 4 + 2] = (red << 3) | (red >> 2);
              pixels[index * 4 + 3] = 255;
            }
            const image = nativeImage.createFromBitmap(Buffer.from(pixels), { width: frame.width, height: frame.height });
            const target = path.resolve(process.env.OP1_EMU_SHOT || 'frame-emulateur.png');
            await fs.writeFile(target, image.toPNG());
            report.emulator.frame = target;
            report.emulator.frameSize = `${frame.width}x${frame.height}`;
          }
        } catch (error) {
          report.emulator = { erreur: String(error && error.message ? error.message : error) };
        }
      }
      if (process.env.OP1_SHOT) {
        try {
          if (process.env.OP1_SHOT_HEIGHT) {
            const wanted = Number(process.env.OP1_SHOT_HEIGHT);
            window.setSize(1280, wanted);
            // La fenêtre peut refuser la taille une première fois : on insiste jusqu'à l'obtenir,
            // sinon la capture sort à la taille par défaut et ne montre pas la machine entière.
            for (let attempt = 0; attempt < 12; attempt += 1) {
              const [, height] = window.getContentSize();
              if (height >= wanted - 60) break;
              window.setSize(1280, wanted);
              await new Promise(resolve => setTimeout(resolve, 150));
            }
          }
          if (process.env.OP1_SHOT_TAB) {
            const target = JSON.stringify(String(process.env.OP1_SHOT_TAB).toLowerCase());
            await window.webContents.executeJavaScript(`window.location.hash = ${target}; true`).catch(() => false);
            await new Promise(resolve => setTimeout(resolve, 1500));
          }
          await new Promise(resolve => setTimeout(resolve, 3500));
          report.url = window.webContents.getURL();
          if (process.env.OP1_SHOT_TAB) {
            const target = JSON.stringify(String(process.env.OP1_SHOT_TAB).toLowerCase());
            await window.webContents.executeJavaScript(`window.location.hash = ${target}; true`).catch(() => false);
            await new Promise(resolve => setTimeout(resolve, 1500));
          }
          await new Promise(resolve => setTimeout(resolve, 3500));
          report.url = window.webContents.getURL();
          if (process.env.OP1_SCREENS_TEST) {
            try {
              const result = await firmwareScreens(process.env.OP1_SCREENS_TEST);
              report.screens = { total: result.total, folder: result.folder, first: result.screens.slice(0, 3).map(x => ({ name: x.name, bytes: x.bytes })) };
            } catch (error) {
              report.screens = { error: String(error && error.message ? error.message : error) };
            }
          }
          // Le clic est joué juste avant la photo : un état qui s'éteint après 900 ms sinon
          // (touche jouée, message envoyé) aurait disparu depuis longtemps.
          if (process.env.OP1_SHOT_CLICK) {
            const selector = JSON.stringify(process.env.OP1_SHOT_CLICK);
            report.shotClick = await window.webContents.executeJavaScript(
              `(() => { const node = document.querySelector(${selector}); if (node) { node.click(); return true; } return false; })()`,
            ).catch(() => false);
            // Un delai reglable : une fenetre cachee etrangle ses minuteurs, il faut parfois
            // attendre plus longtemps pour que l'etat vise apparaisse vraiment.
            const settle = Number(process.env.OP1_SHOT_WAIT);
            await new Promise(resolve => setTimeout(resolve, Number.isFinite(settle) && settle > 0 ? settle : 400));
            // Deuxième clic optionnel : un parcours réel (ouvrir l'entrée, puis écouter) ne tient
            // pas dans un seul clic, et c'est ce parcours qu'on veut lire, pas l'état initial.
            if (process.env.OP1_SHOT_CLICK2) {
              const second = JSON.stringify(process.env.OP1_SHOT_CLICK2);
              report.shotClick2 = await window.webContents.executeJavaScript(
                `(() => { const node = document.querySelector(${second}); if (node) { node.click(); return true; } return false; })()`,
              ).catch(() => false);
              await new Promise(resolve => setTimeout(resolve, Number.isFinite(settle) && settle > 0 ? settle : 400));
            }
            // Une fenêtre cachée peut ne pas recomposer : on lit l'état réel de la page, pas
            // seulement l'image, pour savoir si le clic a bien changé quelque chose.
            const textSelector = JSON.stringify(process.env.OP1_SHOT_TEXT || '[data-machine-legend]');
            report.shotText = await window.webContents.executeJavaScript(
              `(() => { const node = document.querySelector(${textSelector}); return node ? node.innerText : null; })()`,
            ).catch(() => null);
          }
          // Une fenêtre cachée ne compose pas ses mises à jour : sans ce repaint forcé,
          // la capture montrerait l'état du premier rendu, pas la touche qui vient de s'allumer.
          window.webContents.invalidate();
          await new Promise(resolve => setTimeout(resolve, 120));
          const image = await window.webContents.capturePage();
          await fs.writeFile(path.resolve(process.env.OP1_SHOT), image.toPNG());
          report.shot = path.resolve(process.env.OP1_SHOT);
        } catch (error) {
          report.shot = `échec : ${String(error && error.message ? error.message : error)}`;
        }
      }
      const errors = consoleLog.filter(entry => entry.level >= 2);
      if (errors.length > 0) report.consoleErrors = errors;
      await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
      console.log(JSON.stringify(report));
      setTimeout(() => app.quit(), 500);
    });
    window.webContents.once('did-fail-load', (_e, code, desc) => {
      console.log(JSON.stringify({ smoke: 'échec', code, desc }));
      app.quit();
    });
  }
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

// Le worker d'émulation garde le processus en vie : on l'arrête explicitement avant de sortir.
app.on('before-quit', () => { try { emulator.stop(); } catch { /* déjà arrêté */ } });

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
