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

const PY_TIMEOUT_MS = 180000;
const MAX_PLUGIN_BYTES = 512 * 1024;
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
