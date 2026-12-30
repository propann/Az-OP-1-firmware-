import {describe,it,expect} from 'vitest';
import {classifyResource,parseResourceReport} from './resourceReport';
const base={schema:1,kind:'op1-resource-report',resource_type:'svg',status:'pass',source_sha256:'a'.repeat(64),size:30,metadata:{node_count:1,dimensions:{width:'320',height:'160',viewBox:null},ids:['a'],duplicate_ids:[],references:[],unresolved:[]},errors:[],warnings:[]};
describe('resource report',()=>{
 it('classifies by pathname only',()=>{for(const [name,type] of [['a.SVG','svg'],['a.db','sqlite'],['a.aif','audio'],['a.ldr','ldr'],['a.bin','other'],['content/audio/a.raw','audio'],['content/a.raw','other'],['other.raw','other']])expect(classifyResource({name,type:'file',size:1,mode:'0o644'})).toBe(type);expect(classifyResource({name:'a.svg',type:'directory',size:0,mode:'0o755'})).toBe('other');});
 it('parses valid SVG and rejects malformed metadata',()=>{expect(parseResourceReport(JSON.stringify(base)).status).toBe('pass');expect(()=>parseResourceReport(JSON.stringify({...base,metadata:{ids:['a']}}))).toThrow();});
 it('validates SQLite schema without rendering arbitrary metadata',()=>{const r=parseResourceReport(JSON.stringify({...base,resource_type:'sqlite',metadata:{tables:[{name:'a',columns:[{name:'id',type:'INTEGER',not_null:false,primary_key:1,hidden:0}]}],skipped:[]}}));expect(r.resource_type).toBe('sqlite');expect(()=>parseResourceReport(JSON.stringify({...base,resource_type:'sqlite',metadata:{tables:[{name:'a',columns:[{name:'x',type:1}]}],skipped:[]}}))).toThrow();});
 it('failed report must be explicit and without metadata',()=>{expect(parseResourceReport(JSON.stringify({...base,status:'failed',metadata:null,source_sha256:null,size:null,errors:['refused']})).status).toBe('failed');expect(()=>parseResourceReport(JSON.stringify({...base,status:'failed'}))).toThrow();});
});

describe('AIFF resource report',()=>{
 const digest='a'.repeat(64);
 const valid={...base,resource_type:'aiff',size:86,metadata:{
  form:'AIFF',common:{channels:1,frames:4,bits:16,sample_rate_hz:44100,compression:'NONE',pcm_checked:true},
  sound:{data_offset:54,data_bytes:8,offset:0,block_size:0,sha256:digest},
  applications:[{signature:'op-1',offset:62,size:16}],
  preset:{field_count:1,fields:['knobs'],node_count:2},
  chunks:[{id:'COMM',offset:12,size:18,sha256:digest},{id:'SSND',offset:38,size:16,sha256:digest},{id:'APPL',offset:62,size:16,sha256:digest}]
 }};
 it('imports metadata and never returns arbitrary extra data',()=>{
  const r=parseResourceReport(JSON.stringify({...valid,metadata:{...valid.metadata,raw_audio:'never display'}}));
  expect(r.resource_type).toBe('aiff');
  expect(r.metadata).not.toHaveProperty('raw_audio');
  expect(r.metadata).toMatchObject({preset:{fields:['knobs']}});
 });
 it('rejects inconsistent size, hash, preset and offset',()=>{
  for(const m of [{...valid.metadata,sound:{...valid.metadata.sound,sha256:'bad'}},
   {...valid.metadata,preset:null},{...valid.metadata,sound:{...valid.metadata.sound,data_offset:99}},
   {...valid.metadata,common:{...valid.metadata.common,frames:100}},
   {...valid.metadata,chunks:valid.metadata.chunks.slice(1)}])
    expect(()=>parseResourceReport(JSON.stringify({...valid,metadata:m}))).toThrow();
  expect(()=>parseResourceReport(JSON.stringify({...valid,size:87}))).toThrow();
 });
});
