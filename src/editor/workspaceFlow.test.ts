import { describe, it, expect } from 'vitest';
import { LdrParser } from '../emulator/ldrParser';
import { inspectLocalSource, reportRelation, devicePlanKey, studyDirectoryName, flowForHash, desktopSectionForFlow, type FirmwareSource } from './workspaceFlow';
import type { ArchiveReport } from './archiveReport';

const data = new Uint8Array(20);
data[4] = 0x5d;
new DataView(data.buffer).setUint32(5, 1 << 20, true);
new DataView(data.buffer).setUint32(0, parseInt(LdrParser.computeCrc32(data.subarray(4)),16), true);
const file = (bytes: Uint8Array, name = 'fixture.op1') => ({
 name, size:bytes.byteLength, arrayBuffer: async () => Uint8Array.from(bytes).buffer,
});

describe('atelier : source et rapports', () => {
 it('calcule réellement le hash et le CRC, sans modifier la copie', async () => {
  const before = data.slice();
  const result = await inspectLocalSource(file(data));
  expect(result.crc32Valid).toBe(true);
  expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
  expect(result.bytes).toBe(data.length);
  expect(data).toEqual(before);
  const bad = data.slice(); bad[19] = 1;
  expect((await inspectLocalSource(file(bad))).crc32Valid).toBe(false);
  expect((await inspectLocalSource(file(bad))).sha256).not.toBe(result.sha256);
 });
 it('refuse extension et taille avant toute lecture', async () => {
  await expect(inspectLocalSource(file(data,'fixture.bin'))).rejects.toThrow('.op1');
  await expect(inspectLocalSource(file(new Uint8Array(4)))).rejects.toThrow('limites');
 });
 it('ne rattache jamais un rapport différent ou sans source', () => {
  const source: FirmwareSource = {name:'fixture.op1',bytes:12,sha256:'a'.repeat(64),origin:'browser',crc32Valid:true};
  const report: ArchiveReport = {schema:1,format:'op1-container',size:12,sha256:'A'.repeat(64),valid:false,member_count:null,tar_size:null,members:[],errors:[]};
  expect(reportRelation(source,report)).toBe('match');
  expect(reportRelation(source,{...report,size:13})).toBe('mismatch');
  expect(reportRelation(source,{...report,sha256:'b'.repeat(64)})).toBe('mismatch');
  expect(reportRelation(null,report)).toBe('no-source');
  expect(reportRelation(source,null)).toBe('absent');
 });
 it('préserve les accès directs historiques et sépare les opérations bureau', () => {
  expect(flowForHash('#firmware')).toEqual({phase:'source'});
  expect(flowForHash('#ecran')).toEqual({phase:'advanced',view:'ecran'});
  expect(desktopSectionForFlow({phase:'control',view:'archive'})).toBe('control');
  expect(desktopSectionForFlow({phase:'modifications',view:'library'})).toBe('idle');
 });
 it('identifie le nom d’étude transmis au backend et le borne',()=>{
  expect(studyDirectoryName('Étude / 1','firmware.op1')).toBe('tude___1-firmware');
  expect(studyDirectoryName('x'.repeat(200),'firmware.op1').length).toBe(80);
  expect(studyDirectoryName('../truc','a.op1')).not.toContain('..');
 });
 it('identifie un plan selon cible, options, sélection et inventaire', () => {
  const files=[{name:'a.knl',bytes:2,modified:'t0'},{name:'b.knl',bytes:3,modified:'t0'}];
  const key=devicePlanKey('root',['a.knl','b.knl'],false,files);
  expect(devicePlanKey('root',['b.knl','a.knl'],false,files)).toBe(key);
  expect(devicePlanKey('other',['a.knl','b.knl'],false,files)).not.toBe(key);
  expect(devicePlanKey('root',['a.knl'],false,files)).not.toBe(key);
  expect(devicePlanKey('root',['a.knl','b.knl'],true,files)).not.toBe(key);
  expect(devicePlanKey('root',['a.knl','b.knl'],false,[{...files[0],modified:'t1'},files[1]])).not.toBe(key);
 });
});
