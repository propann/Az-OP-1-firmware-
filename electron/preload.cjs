// Pont etroit entre l'interface et le processus principal. Aucun acces Node
// n'est expose au rendu : uniquement ces fonctions, deja bornees cote main.
// Les chemins echanges sont relatifs a l'espace de travail.
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('op1Desktop', {
  version: 1,
  // Crochet de démonstration : dossier d'atelier pré-ouvert dans les captures.
  defaultWorkshopDir: process.env.OP1_WORKSHOP_DIR || null,
  info: () => ipcRenderer.invoke('app:info'),
  listWorkspace: () => ipcRenderer.invoke('workspace:list'),
  discoverFirmware: (pageUrl) => ipcRenderer.invoke('firmware:discover', pageUrl),
  fetchFirmware: (url) => ipcRenderer.invoke('firmware:fetch', url),
  importFirmware: () => ipcRenderer.invoke('firmware:import'),
  inspectArchive: (relative) => ipcRenderer.invoke('archive:inspect', relative),
  unpackArchive: (relative, targetName, expectedSha256) => ipcRenderer.invoke('archive:unpack', relative, targetName, expectedSha256),
  repackArchive: (studyName, outputName) => ipcRenderer.invoke('archive:repack', studyName, outputName),
  compareArchives: (a, b) => ipcRenderer.invoke('archive:compare', a, b),
  importPlugins: () => ipcRenderer.invoke('plugins:import'),
  installPlugins: (studyName, names) => ipcRenderer.invoke('plugins:install', studyName, names),
  firmwareCorpus: () => ipcRenderer.invoke('firmware:corpus'),
  firmwareCore: (relative) => ipcRenderer.invoke('firmware:core', relative),
  firmwareScreens: (relative) => ipcRenderer.invoke('firmware:screens', relative),
  hundekraftOpen: (dirPath) => ipcRenderer.invoke('hundekraft:open', dirPath),
  hundekraftBuilds: () => ipcRenderer.invoke('hundekraft:builds'),
  hundekraftVerify: (dirPath, relative) => ipcRenderer.invoke('hundekraft:verify', dirPath, relative),
  firmwareDiff: (left, right) => ipcRenderer.invoke('firmware:diff', left, right),
  scanDevices: () => ipcRenderer.invoke('device:scan'),
  deviceState: (volumeId) => ipcRenderer.invoke('device:state', volumeId),
  planSend: (volumeId, names, options) => ipcRenderer.invoke('device:plan', volumeId, names, options),
  sendPlugins: (volumeId, names, options) => ipcRenderer.invoke('device:send', volumeId, names, options),
  removeDevicePlugin: (volumeId, name) => ipcRenderer.invoke('device:remove', volumeId, name),
  pushFirmware: (volumeId, relative) => ipcRenderer.invoke('device:pushFirmware', volumeId, relative),
  studyTree: (studyName) => ipcRenderer.invoke('study:tree', studyName),
  replaceStudyFile: (studyName, relative) => ipcRenderer.invoke('study:replaceFile', studyName, relative),
  deleteStudyFile: (studyName, relative) => ipcRenderer.invoke('study:deleteFile', studyName, relative),
  // Entree ligne : l'enregistrement est ecrit dans l'atelier, jamais ailleurs.
  saveRecording: (name, bytes) => ipcRenderer.invoke('audio:save', name, bytes),
  // Emulateur : demarre sur demande explicite, jamais au lancement.
  emulatorStatus: () => ipcRenderer.invoke('emulator:status'),
  emulatorStart: (options) => ipcRenderer.invoke('emulator:start', options),
  emulatorProfiles: () => ipcRenderer.invoke('emulator:profiles'),
  emulatorStop: () => ipcRenderer.invoke('emulator:stop'),
  emulatorKey: (bank, pin, pressed, delayMs) => ipcRenderer.invoke('emulator:key', bank, pin, pressed, delayMs),
  onEmulatorFrame: (handler) => {
    const listener = (_event, frame) => handler(frame);
    ipcRenderer.on('emulator:frame', listener);
    return () => ipcRenderer.removeListener('emulator:frame', listener);
  },
  onEmulatorAudio: (handler) => {
    const listener = (_event, audio) => handler(audio);
    ipcRenderer.on('emulator:audio', listener);
    return () => ipcRenderer.removeListener('emulator:audio', listener);
  },
  onEmulatorState: (handler) => {
    const listener = (_event, state) => handler(state);
    ipcRenderer.on('emulator:state', listener);
    return () => ipcRenderer.removeListener('emulator:state', listener);
  },
});
