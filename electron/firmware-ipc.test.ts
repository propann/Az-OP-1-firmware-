import { describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import type { DesktopApi } from '../src/desktop/api';

// Charge les vrais main.cjs et preload.cjs avec uniquement les primitives
// Electron simulées. Toutes les opérations fichier et Python sont réelles.
// Ni fenêtre, ni disque de l'instrument, ni serveur réseau.
describe('Contrat IPC de l’atelier local', () => {
  it('dialogue → import → corpus → étude → modification → reconstruction → relecture', async () => {
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'op1-ipc-'));
    const source=path.join(dir,'source.op1');
    const changed=path.join(dir,'change.svg');
    const python=process.platform==='win32'?'python':'python3';
    const result=spawnSync(python,['-c',"from tools.test_op1lab import synthetic_op1; from pathlib import Path; import sys; Path(sys.argv[1]).write_bytes(synthetic_op1({'content/display/test.svg': b'<svg/>'}))",source],{encoding:'utf8'});
    expect(result.status).toBe(0);
    const original=await fs.readFile(source);
    await fs.writeFile(changed,'<svg viewBox="0 0 1 1"/>');
    const handlers=new Map<string,(event:unknown,...args:unknown[])=>unknown>();
    const picks: Array<string|null>=[null,source,changed];
    let api: DesktopApi|undefined;
    const fakeElectron={
      app:{ getPath:()=>dir, isPackaged:false, on:()=>{}, whenReady:()=>new Promise(()=>{}) },
      ipcMain:{handle:(channel:string,fn:(event:unknown,...args:unknown[])=>unknown)=>{handlers.set(channel,fn);}},
      dialog:{showOpenDialog:async()=>{const picked=picks.shift(); return {canceled:!picked,filePaths:picked?[picked]:[]};}},
      contextBridge:{exposeInMainWorld:(name:string,exposed:DesktopApi)=>{expect(name).toBe('op1Desktop');api=exposed;}},
      ipcRenderer:{invoke:async(channel:string,...args:unknown[])=>{
        const handler=handlers.get(channel); if(!handler) throw Error('IPC manquant : '+channel);
        return handler({},...args);
      }},
    };
    try {
      for (const filename of ['main.cjs','preload.cjs']) {
        const file=path.resolve('electron',filename);
        const load=createRequire(file);
        const fakeRequire=(module:string)=>module==='electron'?fakeElectron:module==='./emulator.cjs'?{}:load(module);
        new Function('require','__dirname','__filename',await fs.readFile(file,'utf8'))(fakeRequire,path.dirname(file),file);
      }
      expect(api).toBeDefined();
      const bridge=api!;
      expect(await bridge.importFirmware!()).toBeNull();
      const imported=await bridge.importFirmware!();
      expect(imported?.name).toMatch(/^source-[a-f0-9]{12}\.op1$/);
      const listing=await bridge.listWorkspace();
      expect(listing.firmware.map(x=>x.name)).toEqual([imported!.name]);
      const corpus=await bridge.firmwareCorpus();
      expect(corpus.items[0].valid).toBe(true);
      expect(corpus.items[0].sha256).toBe(imported!.sha256);
      const rejected=await bridge.unpackArchive(imported!.path,'bad','0'.repeat(64));
      expect(rejected.code).toBe(2);
      expect((await bridge.listWorkspace()).study).toEqual([]);
      expect((await bridge.unpackArchive(imported!.path,'working',imported!.sha256)).code).toBe(0);
      expect((await bridge.studyTree('working')).entries.map(x=>x.path)).toEqual(['content/display/test.svg']);
      expect((await bridge.replaceStudyFile('working','content/display/test.svg')).replaced).toBe('content/display/test.svg');
      expect((await bridge.repackArchive('working','modifie.op1')).code).toBe(0);
      const inspection=JSON.parse((await bridge.inspectArchive('study/modifie.op1')).stdout);
      expect(inspection.valid).toBe(true);
      expect(inspection.sha256).not.toBe(imported!.sha256);
      expect((await bridge.listWorkspace()).built.map(x=>x.name)).toEqual(['modifie.op1']);
      await expect(bridge.repackArchive('working','modifie.op1')).rejects.toThrow('sortie déjà présente');
      await expect(bridge.replaceStudyFile('working','../../source.op1')).rejects.toThrow('invalide');
      expect(await fs.readFile(source)).toEqual(original);
      expect(await fs.readFile(path.join(listing.root,imported!.path))).toEqual(original);
      expect(picks).toEqual([]);
    } finally {await fs.rm(dir,{recursive:true,force:true});}
  },20000);
});
