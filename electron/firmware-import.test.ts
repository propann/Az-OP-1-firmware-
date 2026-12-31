import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
// @ts-expect-error CommonJS helper
import importer from './firmware-import.cjs';
// @ts-expect-error CommonJS helper
import study from './study-files.cjs';

const python = process.platform === 'win32' ? 'python' : 'python3';
const sha = (data: Buffer) => crypto.createHash('sha256').update(data).digest('hex');
const py = (...args: string[]) => {
  const run = spawnSync(python, args, {encoding:'utf8'});
  if (run.error) throw run.error;
  return {code:run.status,stdout:run.stdout,stderr:run.stderr};
};
const inspect = async (file: string) => py('tools/op1lab.py','inspect',file,'--summary');
let root: string, local: string, original: Buffer;
beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(),'op1-import-test-'));
  local = path.join(root,'local.op1');
  const r = py('-c', "from tools.test_op1lab import synthetic_op1; from pathlib import Path; import sys; Path(sys.argv[1]).write_bytes(synthetic_op1({'content/display/test.svg': b'<svg/>', 'boot/te-boot.ldr': b'untouched'}))", local);
  expect(r.code).toBe(0);
  original = await fs.readFile(local);
});
afterEach(async () => { await fs.rm(root,{recursive:true,force:true}); });
describe('import firmware : vrai inspect Python, fichiers synthétiques', () => {
  it('valide, publie sans écrasement et rejoue à l’identique', async () => {
    const result = await importer.importFirmware(root,local,inspect);
    expect(result.sha256).toBe(sha(original));
    expect(result.member_count).toBe(2);
    expect(result.already).toBe(false);
    expect(await fs.readFile(path.join(root,result.path))).toEqual(original);
    expect((await importer.importFirmware(root,local,inspect)).already).toBe(true);
    expect(await fs.readFile(local)).toEqual(original);
    expect(await fs.readdir(path.join(root,'firmware'))).toEqual([result.name]);
  });
  it('refuse CRC faux et archive non conforme même si Python renvoie code zéro', async () => {
    const bad=Buffer.from(original); bad[bad.length-1]^=1;
    await fs.writeFile(local,bad);
    expect((await inspect(local)).code).toBe(0);
    await expect(importer.importFirmware(root,local,inspect)).rejects.toThrow('CRC32');
    expect(await fs.readdir(path.join(root,'firmware'))).toEqual([]);
  });
  it('refuse une archive dangereuse dont le CRC est pourtant correct', async () => {
    const r=py('-c',"from tools.test_op1lab import synthetic_op1; from pathlib import Path; import sys; Path(sys.argv[1]).write_bytes(synthetic_op1({'../escape': b'x'}))",local);
    expect(r.code).toBe(0);
    const report=JSON.parse((await inspect(local)).stdout);
    expect(report.crc32_valid).toBe(true);
    expect(report.valid).toBe(false);
    await expect(importer.importFirmware(root,local,inspect)).rejects.toThrow('Archive refusée');
    expect(await fs.readdir(path.join(root,'firmware'))).toEqual([]);
  });
  it('refuse identité de rapport différente et nettoie la copie temporaire', async () => {
    await expect(importer.importFirmware(root,local,async (file:string) => {
      const r=await inspect(file);
      return {...r,stdout:JSON.stringify({...JSON.parse(r.stdout),sha256:'0'.repeat(64)})};
    })).rejects.toThrow('Archive refusée');
    expect(await fs.readdir(path.join(root,'firmware'))).toEqual([]);
  });
  it('ne remplace jamais une destination existante de contenu différent', async () => {
    const r=await importer.importFirmware(root,local,inspect);
    const target=path.join(root,r.path); await fs.writeFile(target,'autre');
    await expect(importer.importFirmware(root,local,inspect)).rejects.toThrow('Nom déjà occupé');
    expect(await fs.readFile(target,'utf8')).toBe('autre');
  });
  it('refuse extension, lien et fichier trop volumineux avant inspection', async () => {
    let calls=0;
    const spy=async (file:string)=>{calls++;return inspect(file);};
    await expect(importer.importFirmware(root,'fake.zip',spy)).rejects.toThrow('.op1');
    const huge=path.join(root,'huge.op1');
    await fs.writeFile(huge,'');
    await fs.truncate(huge,64*1024*1024+1);
    await expect(importer.importFirmware(root,huge,spy)).rejects.toThrow('64 Mio');
    if(process.platform!=='win32'){
      const linked=path.join(root,'linked.op1'); await fs.symlink(local,linked);
      await expect(importer.importFirmware(root,linked,spy)).rejects.toThrow('ordinaire');
    }
    expect(calls).toBe(0);
  });
  it('parcours disque réel : import → extraction → remplacement → repack → relecture', async () => {
    const r=await importer.importFirmware(root,local,inspect);
    const directory=path.join(root,'study','test');
    expect(py('tools/op1lab.py','unpack',path.join(root,r.path),'-o',directory,'--expected-sha256','0'.repeat(64)).code).toBe(2);
    await expect(fs.stat(directory)).rejects.toThrow();
    expect(py('tools/op1lab.py','unpack',path.join(root,r.path),'-o',directory,'--expected-sha256',r.sha256).code).toBe(0);
    const replacement=path.join(root,'new.svg'); await fs.writeFile(replacement,'<svg viewBox="0 0 1 1"/>');
    const changed=await study.replaceStudyResource(root,'test','content/display/test.svg',replacement);
    expect(changed.sha256).toBe(sha(await fs.readFile(replacement)));
    const output=path.join(root,'study','rebuilt.op1');
    const built=py('tools/op1lab.py','repack',directory,'-o',output);
    expect(built.code).toBe(0);
    const reopened=JSON.parse((await inspect(output)).stdout);
    expect(reopened.valid).toBe(true);
    expect(reopened.sha256).toBe(JSON.parse(built.stdout).sha256);
    expect(await fs.readFile(local)).toEqual(original);
    expect(await fs.readFile(path.join(root,r.path))).toEqual(original);
    expect(await fs.readFile(path.join(directory,'boot/te-boot.ldr'),'utf8')).toBe('untouched');
    await expect(study.deleteStudyResource(root,'test','boot/te-boot.ldr')).rejects.toThrow('protégée');
    await expect(study.replaceStudyResource(root,'test','../../local.op1',replacement)).rejects.toThrow('invalide');
    await expect(study.replaceStudyResource(root,'test','boot/te-boot.ldr.',replacement)).rejects.toThrow('invalide');
    await expect(study.replaceStudyResource(root,'test','.. /local.op1',replacement)).rejects.toThrow('invalide');
    await expect(study.replaceStudyResource(root,'test','content/AUX.svg',replacement)).rejects.toThrow('invalide');
    await expect(study.replaceStudyResource(root,'test','content/new.svg',replacement)).rejects.toThrow();
    if(process.platform!=='win32'){
      await fs.symlink(local,path.join(directory,'content/link.op1'));
      await expect(study.replaceStudyResource(root,'test','content/link.op1',replacement)).rejects.toThrow('ordinaires');
    }
    expect(await fs.readFile(local)).toEqual(original);
  });
});
