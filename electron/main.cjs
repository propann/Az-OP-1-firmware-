// Processus principal Electron — backend local de l'atelier OP-1.
// Regles : aucune commande arbitraire, aucun chemin hors du dossier de travail,
// aucun hote hors liste. Les chemins echanges avec l'interface sont TOUJOURS
// relatifs a l'espace de travail, ce qui rend le code identique sous Windows et Linux.
'use strict';

const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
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

const PY_TIMEOUT_MS = 180000;
const MAX_FIRMWARE_BYTES = 64 * 1024 * 1024;
const MAX_VOLUMES = 24;
const MAX_TREE_ENTRIES = 400;
const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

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
    child.stdout.on('data', chunk => { stdout += chunk.toString(); });
    child.stderr.on('data', chunk => { stderr += chunk.toString(); });
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.on('exit', code => {
      clearTimeout(timer);
      resolve({ code, stdout: stdout.slice(0, 200000), stderr: stderr.slice(0, 20000) });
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

function createWindow() {
  const window = new BrowserWindow({
    width: 1280, height: 860, backgroundColor: '#09090b', title: 'Atelier OP-1',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  if (isDev) window.loadURL(process.env.VITE_DEV_SERVER_URL);
  else window.loadURL(pathToFileURL(path.join(__dirname, '..', 'dist', 'index.html')).href);
  window.webContents.setWindowOpenHandler(({ url }) => {
    try { if (isAllowedUrl(url)) shell.openExternal(url); } catch { /* refusé */ }
    return { action: 'deny' };
  });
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
  const read = async dir => {
    try {
      const entries = await fs.readdir(path.join(root, dir), { withFileTypes: true });
      return Promise.all(entries.filter(e => e.isFile()).map(async entry => {
        const stat = await fs.stat(path.join(root, dir, entry.name));
        return { name: entry.name, bytes: stat.size, modified: stat.mtime.toISOString() };
      }));
    } catch { return []; }
  };
  const study = await fs.readdir(path.join(root, 'study'), { withFileTypes: true }).catch(() => []);
  return {
    root,
    firmware: await read('firmware'),
    plugins: await read('plugins'),
    study: study.filter(e => e.isDirectory()).map(e => e.name),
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

ipcMain.handle('archive:inspect', async (_event, relative) => {
  const root = await ensureWorkspace();
  return runPython(['inspect', resolveInWorkspace(root, relative)]);
});

ipcMain.handle('archive:unpack', async (_event, relative, targetName) => {
  const root = await ensureWorkspace();
  const target = resolveInWorkspace(root, `study/${safeName(targetName || 'etude')}`);
  if (fssync.existsSync(target)) throw new Error('dossier d’étude déjà présent : choisir un autre nom');
  return runPython(['unpack', resolveInWorkspace(root, relative), '-o', target]);
});

ipcMain.handle('archive:repack', async (_event, studyName, outputName) => {
  const root = await ensureWorkspace();
  const study = resolveInWorkspace(root, `study/${safeName(studyName)}`);
  const output = resolveInWorkspace(root, `study/${safeName(outputName || 'essai.op1')}`);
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
  const target = path.join(study, 'plugins');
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
  if (typeof relative !== 'string' || !relative.trim()) throw new Error('chemin relatif attendu');
  const root = await ensureWorkspace();
  const target = resolveInWorkspace(root, `study/${safeName(studyName)}/${relative}`);
  if (fssync.existsSync(target) && !fssync.statSync(target).isFile()) throw new Error('seuls les fichiers se remplacent');
  const picked = await dialog.showOpenDialog({ properties: ['openFile'] });
  if (picked.canceled || picked.filePaths.length === 0) return { replaced: null };
  const source = picked.filePaths[0];
  const stat = await fs.stat(source);
  if (stat.size > MAX_FIRMWARE_BYTES) throw new Error('fichier trop gros pour une étude');
  const data = await fs.readFile(source);
  await fs.writeFile(target, data);
  const expected = crypto.createHash('sha256').update(data).digest('hex');
  const landed = crypto.createHash('sha256').update(await fs.readFile(target)).digest('hex');
  if (landed !== expected) throw new Error('écriture corrompue dans l’étude');
  return { replaced: relative, bytes: data.length, sha256: landed, source: path.basename(source) };
});

ipcMain.handle('study:deleteFile', async (_event, studyName, relative) => {
  if (typeof relative !== 'string' || !relative.trim()) throw new Error('chemin relatif attendu');
  const root = await ensureWorkspace();
  const target = resolveInWorkspace(root, `study/${safeName(studyName)}/${relative}`);
  const stat = await fs.stat(target);
  if (!stat.isFile()) throw new Error('seuls les fichiers se suppriment');
  await fs.rm(target);
  return { removed: relative, bytes: stat.size };
});

app.whenReady().then(async () => {
  await ensureWorkspace();
  const window = createWindow();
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
      if (process.env.OP1_SHOT) {
        try {
          if (process.env.OP1_SHOT_HEIGHT) window.setSize(1280, Number(process.env.OP1_SHOT_HEIGHT));
          await new Promise(resolve => setTimeout(resolve, 3500));
          const image = await window.webContents.capturePage();
          await fs.writeFile(path.resolve(process.env.OP1_SHOT), image.toPNG());
          report.shot = path.resolve(process.env.OP1_SHOT);
        } catch (error) {
          report.shot = `échec : ${String(error && error.message ? error.message : error)}`;
        }
      }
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

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
