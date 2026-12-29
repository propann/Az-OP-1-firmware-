import {describe,it,expect} from 'vitest';
import {classifyResource,parseResourceReport} from './resourceReport';
const base={schema:1,kind:'op1-resource-report',resource_type:'svg',status:'pass',source_sha256:'a'.repeat(64),size:30,metadata:{node_count:1,dimensions:{width:'320',height:'160',viewBox:null},ids:['a'],duplicate_ids:[],references:[],unresolved:[]},errors:[],warnings:[]};
describe('resource report',()=>{
 it('classifies by pathname only',()=>{for(const [name,type] of [['a.SVG','svg'],['a.db','sqlite'],['a.aif','audio'],['a.ldr','ldr'],['a.bin','other']])expect(classifyResource({name,type:'file',size:1,mode:'0o644'})).toBe(type);expect(classifyResource({name:'a.svg',type:'directory',size:0,mode:'0o755'})).toBe('other');});
 it('parses valid SVG and rejects malformed metadata',()=>{expect(parseResourceReport(JSON.stringify(base)).status).toBe('pass');expect(()=>parseResourceReport(JSON.stringify({...base,metadata:{ids:['a']}}))).toThrow();});
 it('validates SQLite schema without rendering arbitrary metadata',()=>{const r=parseResourceReport(JSON.stringify({...base,resource_type:'sqlite',metadata:{tables:[{name:'a',columns:[{name:'id',type:'INTEGER',not_null:false,primary_key:1,hidden:0}]}],skipped:[]}}));expect(r.resource_type).toBe('sqlite');expect(()=>parseResourceReport(JSON.stringify({...base,resource_type:'sqlite',metadata:{tables:[{name:'a',columns:[{name:'x',type:1}]}],skipped:[]}}))).toThrow();});
 it('failed report must be explicit and without metadata',()=>{expect(parseResourceReport(JSON.stringify({...base,status:'failed',metadata:null,source_sha256:null,size:null,errors:['refused']})).status).toBe('failed');expect(()=>parseResourceReport(JSON.stringify({...base,status:'failed'}))).toThrow();});
});
