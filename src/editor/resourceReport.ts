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
export type ResourceReport={
 resource_type:'svg'|'sqlite'|'unknown';status:'pass'|'failed';source_sha256:string|null;size:number|null;
 metadata:SQLiteMetadata|SvgMetadata|null;errors:string[];warnings:string[];
};
const record=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const str=(x:unknown,n=1024):x is string=>typeof x==='string'&&x.length<=n;
const integer=(x:unknown,max:number):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=max;
const arrayStr=(x:unknown,max:number,n=1024):x is string[]=>Array.isArray(x)&&x.length<=max&&x.every(y=>str(y,n));
export function parseResourceReport(text:string):ResourceReport {
 if(text.length>RESOURCE_REPORT_LIMIT)throw new Error('Rapport supérieur à 4 Mio');
 const r:unknown=JSON.parse(text);
 if(!record(r)||r.schema!==1||r.kind!=='op1-resource-report'||(r.status!=='pass'&&r.status!=='failed')||
  (r.resource_type!=='svg'&&r.resource_type!=='sqlite'&&r.resource_type!=='unknown')||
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
  }else throw new Error('Type de ressource inconnu');
 }else if(r.metadata!==null||!r.errors.length)throw new Error('Rapport échec incohérent');
 return {resource_type:r.resource_type,status:r.status,source_sha256:r.source_sha256,size:r.size,metadata,errors:r.errors,warnings:r.warnings};
}
