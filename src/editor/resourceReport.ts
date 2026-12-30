import type { ArchiveMember } from './archiveReport';
export type ResourceKind='svg'|'sqlite'|'audio'|'ldr'|'other';
export function classifyResource(member:ArchiveMember):ResourceKind {
 if(member.type!=='file')return 'other';
 const e=member.name.toLowerCase().split('.').pop();
 if(e==='svg')return 'svg';
 if(e && ['db','sqlite','sqlite3'].includes(e))return 'sqlite';
 if(e && ['wav','aiff','aif','aifc','flac','ogg','mp3','pcm'].includes(e))return 'audio';
 if(e==='raw'&&/(?:^|\/)content\/audio\//i.test(member.name))return 'audio';
 if(e==='ldr')return 'ldr';
 return 'other';
}
export const RESOURCE_REPORT_LIMIT=4*1024*1024;
type Column={name:string;type:string;not_null:boolean;primary_key:number;hidden:number};
type SQLiteMetadata={tables:{name:string;columns:Column[]}[];skipped:{name:string;kind:string}[]};
type SvgMetadata={node_count:number;dimensions:{width:string|null;height:string|null;viewBox:string|null};ids:string[];duplicate_ids:string[];references:string[];unresolved:string[]};
type AiffChunk={id:string;offset:number;size:number;sha256:string};
type AiffMetadata={
 form:'AIFF'|'AIFC';
 common:{channels:number;frames:number;bits:number;sample_rate_hz:number;compression:string;pcm_checked:boolean};
 sound:{data_offset:number;data_bytes:number;offset:number;block_size:number;sha256:string}|null;
 applications:{signature:string;offset:number;size:number}[];
 preset:{field_count:number;fields:string[];node_count:number}|null;
 chunks:AiffChunk[];
};
export type ResourceReport={
 resource_type:'svg'|'sqlite'|'aiff'|'unknown';status:'pass'|'failed';source_sha256:string|null;size:number|null;
 metadata:SQLiteMetadata|SvgMetadata|AiffMetadata|null;errors:string[];warnings:string[];
};
const record=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const str=(x:unknown,n=1024):x is string=>typeof x==='string'&&x.length<=n;
const integer=(x:unknown,max:number):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=max;
const arrayStr=(x:unknown,max:number,n=1024):x is string[]=>Array.isArray(x)&&x.length<=max&&x.every(y=>str(y,n));
export function parseResourceReport(text:string):ResourceReport {
 if(new TextEncoder().encode(text).length>RESOURCE_REPORT_LIMIT)throw new Error('Rapport supérieur à 4 Mio');
 const r:unknown=JSON.parse(text);
 if(!record(r)||r.schema!==1||r.kind!=='op1-resource-report'||(r.status!=='pass'&&r.status!=='failed')||
  (r.resource_type!=='svg'&&r.resource_type!=='sqlite'&&r.resource_type!=='aiff'&&r.resource_type!=='unknown')||
  !(r.source_sha256===null||(str(r.source_sha256,64)&&/^[a-f0-9]{64}$/i.test(r.source_sha256)))||
  !(r.size===null||integer(r.size,64*1024*1024))||
  !arrayStr(r.errors,64,2048)||!arrayStr(r.warnings,4096,2048))throw new Error('Rapport ressource invalide');
 let metadata:ResourceReport['metadata']=null;
 if(r.status==='pass'){
  if(!r.source_sha256||r.size===null||r.errors.length||!record(r.metadata))throw new Error('Rapport incohérent');
  const m=r.metadata;
  if(r.resource_type==='svg'){
   if(!integer(m.node_count,4096)||!record(m.dimensions)||!['width','height','viewBox'].every(k=>{const d=(m.dimensions as Record<string,unknown>)[k];return d===null||str(d,65536);})||
    !arrayStr(m.ids,4096,256)||!arrayStr(m.duplicate_ids,4096,256)||!arrayStr(m.references,4096,256)||!arrayStr(m.unresolved,4096,256))throw new Error('Métadonnées SVG invalides');
   metadata={node_count:m.node_count,dimensions:{width:m.dimensions.width as string|null,height:m.dimensions.height as string|null,viewBox:m.dimensions.viewBox as string|null},ids:m.ids,duplicate_ids:m.duplicate_ids,references:m.references,unresolved:m.unresolved};
  }else if(r.resource_type==='sqlite'){
   if(!Array.isArray(m.tables)||m.tables.length>256||!Array.isArray(m.skipped)||m.skipped.length>256)throw new Error('Métadonnées SQLite invalides');
   metadata={
    tables:m.tables.map(t=>{
     if(!record(t)||!str(t.name)||!Array.isArray(t.columns)||t.columns.length>256)throw new Error('Table invalide');
     return {name:t.name,columns:t.columns.map(c=>{
      if(!record(c)||!str(c.name)||!str(c.type)||typeof c.not_null!=='boolean'||!integer(c.primary_key,256)||!integer(c.hidden,3))throw new Error('Colonne invalide');
      return {name:c.name,type:c.type,not_null:c.not_null,primary_key:c.primary_key,hidden:c.hidden};
     })};
    }),
    skipped:m.skipped.map(t=>{if(!record(t)||!str(t.name)||!str(t.kind))throw new Error('Entrée ignorée invalide');return {name:t.name,kind:t.kind};})
   };
  }else if(r.resource_type==='aiff'){
   metadata=parseAiffMetadata(m,r.size);
  }else throw new Error('Type de ressource inconnu');
 }else if(r.metadata!==null||!r.errors.length)throw new Error('Rapport échec incohérent');
 return {resource_type:r.resource_type,status:r.status,source_sha256:r.source_sha256,size:r.size,metadata,errors:r.errors,warnings:r.warnings};
}

const byteLimit=64*1024*1024;
const sha=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const fourcc=(x:unknown):x is string=>typeof x==='string'&&(/^[ -~]{4}$/.test(x)||/^0x[0-9a-f]{8}$/.test(x));
function parseAiffMetadata(m:Record<string,unknown>,size:number):AiffMetadata {
 const fail=()=>{throw new Error('Métadonnées AIFF invalides');};
 const c=m.common;
 if((m.form!=='AIFF'&&m.form!=='AIFC')||!record(c)||!integer(c.channels,64)||c.channels<1||
    !integer(c.frames,0xffffffff)||!integer(c.bits,32)||c.bits<1||typeof c.sample_rate_hz!=='number'||
    !Number.isFinite(c.sample_rate_hz)||c.sample_rate_hz<1||c.sample_rate_hz>768000||
    !fourcc(c.compression)||typeof c.pcm_checked!=='boolean'||!Array.isArray(m.chunks)||m.chunks.length>1024||
    !Array.isArray(m.applications)||m.applications.length>1024)throw new Error('Métadonnées AIFF invalides');
 if(c.pcm_checked!==['NONE','sowt'].includes(c.compression)||(m.form==='AIFF'&&c.compression!=='NONE'))fail();
 let expected=12;
 const chunks=m.chunks.map(ch=>{
  if(!record(ch)||!fourcc(ch.id)||!integer(ch.offset,byteLimit)||ch.offset!==expected||
     !integer(ch.size,byteLimit)||!sha(ch.sha256))throw new Error('Bloc AIFF invalide');
  expected+=8+ch.size+(ch.size%2);
  if(expected>size)fail();
  return {id:ch.id,offset:ch.offset,size:ch.size,sha256:ch.sha256};
 });
 if(expected!==size||chunks.filter(ch=>ch.id==='COMM').length!==1)fail();
 let sound:AiffMetadata['sound']=null;
 const ssnd=chunks.filter(ch=>ch.id==='SSND');
 if(m.sound!==null){
  const s=m.sound;
  if(!record(s)||!integer(s.data_offset,byteLimit)||!integer(s.data_bytes,byteLimit)||
     !integer(s.offset,byteLimit)||!integer(s.block_size,0xffffffff)||!sha(s.sha256)||
     ssnd.length!==1||ssnd[0].sha256!==s.sha256||ssnd[0].offset+16+s.offset!==s.data_offset||
     ssnd[0].size!==8+s.offset+s.data_bytes)throw new Error('Bloc SSND invalide');
  if(c.pcm_checked&&s.data_bytes<c.frames*c.channels*Math.ceil(c.bits/8))fail();
  sound={data_offset:s.data_offset,data_bytes:s.data_bytes,offset:s.offset,block_size:s.block_size,sha256:s.sha256};
 }else if(ssnd.length||c.frames)fail();
 const appl=chunks.filter(ch=>ch.id==='APPL');
 if(appl.length!==m.applications.length)fail();
 const applications=m.applications.map((a,i)=>{
  if(!record(a)||!fourcc(a.signature)||a.offset!==appl[i].offset||a.size!==appl[i].size||appl[i].size<4)
    throw new Error('Bloc APPL invalide');
  return {signature:a.signature,offset:appl[i].offset,size:appl[i].size};
 });
 const signatures=applications.filter(a=>a.signature==='op-1').length;
 let preset:AiffMetadata['preset']=null;
 if(m.preset!==null){
  const p=m.preset;
  if(!record(p)||signatures!==1||!arrayStr(p.fields,8192,256)||!integer(p.field_count,8192)||
     p.fields.length!==p.field_count||new Set(p.fields).size!==p.field_count||!integer(p.node_count,8192)||
     p.node_count<p.field_count+1)throw new Error('Métadonnées preset invalides');
  preset={field_count:p.field_count,fields:p.fields,node_count:p.node_count};
 }else if(signatures!==0)fail();
 return {form:m.form,common:{channels:c.channels,frames:c.frames,bits:c.bits,sample_rate_hz:c.sample_rate_hz,
   compression:c.compression,pcm_checked:c.pcm_checked},sound,applications,preset,chunks};
}
