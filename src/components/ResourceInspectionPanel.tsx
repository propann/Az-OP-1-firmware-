import React,{useState,useRef} from 'react';
import {parseResourceReport,RESOURCE_REPORT_LIMIT,type ResourceReport} from '../editor/resourceReport';
export const ResourceInspectionPanel:React.FC=()=>{
 const [report,setReport]=useState<ResourceReport|null>(null);
 const [error,setError]=useState('');
 const seq=useRef(0);
 async function load(file?:File){
  const n=++seq.current;setReport(null);setError('');if(!file)return;
  try{if(file.size>RESOURCE_REPORT_LIMIT)throw new Error('Rapport supérieur à 4 Mio');const r=parseResourceReport(await file.text());if(n===seq.current)setReport(r);}
  catch(e){if(n===seq.current)setError(e instanceof Error?e.message:'Rapport illisible');}
 }
 return <section aria-label="Inspection locale des ressources" className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 font-mono">
  <h2 className="text-lg font-bold text-cyan-300">Ressources · SQLite / SVG</h2>
  <p className="text-xs">Inventaire des chemins dans Inspection TAR-LZMA ci-dessous : filtre par extension, sans identification du contenu. Inspecter une copie extraite dans le CLI local. Aucun rendu SVG, aucun SQL arbitraire, aucune ligne utilisateur.</p>
  <pre className="text-xs overflow-auto bg-zinc-950 p-2">python3 tools/op1resources.py inspect "dossier-etude/ressource.svg" &gt; resource-report.json</pre>
  <pre className="text-xs overflow-auto bg-zinc-950 p-2">python3 tools/op1resources.py inspect "dossier-etude/base.db" &gt; resource-report.json</pre>
  <label className="block text-xs">Importer le rapport ressource JSON<input aria-label="Importer rapport ressource" type="file" accept=".json,application/json" onChange={e=>{void load(e.target.files?.[0]);e.target.value='';}} className="block mt-2"/></label>
  <p className="text-xs text-amber-300">Rapport importé, non revérifié contre le fichier source. Diagnostic conservateur, pas de garantie de compatibilité native R246.</p>
  {error&&<p role="alert" className="text-red-300 text-xs">{error}</p>}
  {report&&<div className="space-y-2 text-xs">
    <strong>Rapport déclaré : {report.status} · {report.resource_type}</strong>
    <p className="break-all">SHA-256 : {report.source_sha256??'non calculé'} · {report.size??'taille inconnue'} octets</p>
    {report.errors.map((e,i)=><p key={i} className="text-red-300 break-all">{e}</p>)}
    {report.warnings.map((w,i)=><p key={i} className="text-amber-300 break-all">{w}</p>)}
    {report.metadata&&'tables' in report.metadata&&<div className="space-y-2 max-h-80 overflow-auto">{report.metadata.tables.map((t,i)=><details key={i} className="border border-zinc-800 p-2 rounded"><summary className="break-all cursor-pointer">{t.name} · {t.columns.length} colonnes</summary><ul className="ml-3 list-disc">{t.columns.map((c,j)=><li className="break-all" key={j}>{c.name} · {c.type||'type non déclaré'}{c.primary_key?' · PK':''}{c.not_null?' · NOT NULL':''}{c.hidden?' · hidden/gen':''}</li>)}</ul></details>)}<p>Entrées non inspectées : {report.metadata.skipped.map(s=>s.name+' ('+s.kind+')').join(', ')||'aucune'}</p></div>}
    {report.metadata&&'ids' in report.metadata&&<div className="space-y-1 break-all">
      <p>Dimensions : {report.metadata.dimensions.width??'—'} × {report.metadata.dimensions.height??'—'} · viewBox {report.metadata.dimensions.viewBox??'—'}</p><p>{report.metadata.node_count} nœuds</p>
      <p>IDs : {report.metadata.ids.join(', ')||'aucun'}</p><p>Doublons : {report.metadata.duplicate_ids.join(', ')||'aucun'}</p><p>Références : {report.metadata.references.join(', ')||'aucune'}</p><p>Non résolues : {report.metadata.unresolved.join(', ')||'aucune'}</p>
    </div>}
    <button className="text-cyan-300" onClick={()=>{++seq.current;setReport(null);}}>Fermer rapport ressource</button>
  </div>}
 </section>;
};
