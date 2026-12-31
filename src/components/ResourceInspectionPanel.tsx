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
  <h2 className="text-lg font-bold text-cyan-300">Ressources · SQLite / SVG / AIFF</h2>
  <p className="text-xs">Inventaire des chemins dans Contrôle / export → Archive / rapports : filtre par extension, sans identification du contenu. Inspecter une copie extraite dans le CLI local. Aucun rendu SVG, aucun SQL arbitraire, aucune ligne utilisateur, aucun décodage ni lecture audio.</p>
  <pre className="text-xs overflow-auto bg-zinc-950 p-2">python3 tools/op1resources.py inspect "dossier-etude/ressource.svg" &gt; resource-report.json</pre>
  <pre className="text-xs overflow-auto bg-zinc-950 p-2">python3 tools/op1resources.py inspect "dossier-etude/base.db" &gt; resource-report.json</pre>
  <pre className="text-xs overflow-auto bg-zinc-950 p-2">python3 tools/op1resources.py inspect "dossier-etude/preset.aif" &gt; resource-report.json</pre>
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
    {report.metadata&&'form' in report.metadata&&<div className="space-y-2 break-all">
      <p className="font-bold">{report.metadata.form} · {report.metadata.common.channels} canal(aux) · {report.metadata.common.sample_rate_hz} Hz · {report.metadata.common.bits} bits · {report.metadata.common.frames} frames</p>
      <p>Compression : {report.metadata.common.compression} · {report.metadata.common.pcm_checked?'longueur PCM contrôlée':'structure seulement, compression non validée'}</p>
      <p>SSND : {report.metadata.sound?.data_bytes??0} octets de données · SHA-256 du bloc : {report.metadata.sound?.sha256??'absent'}</p>
      <p>{report.metadata.preset?'Preset OP-1 : signature exacte et JSON structurés':'Aucun preset OP-1 identifié'}</p>
      {report.metadata.preset&&<p>Champs JSON ({report.metadata.preset.field_count}, valeurs non exposées) : {report.metadata.preset.fields.join(', ')||'aucun'}</p>}
      <p>Signatures APPL : {report.metadata.applications.map(a=>a.signature).join(', ')||'aucune'}</p>
      <div className="max-h-64 overflow-auto"><table className="w-full text-left"><thead><tr><th>Bloc</th><th>Offset</th><th>Taille</th><th>SHA-256 du contenu</th></tr></thead><tbody>{report.metadata.chunks.map(ch=><tr key={ch.offset} className="border-t border-zinc-800"><td>{ch.id}</td><td>{ch.offset}</td><td>{ch.size}</td><td className="break-all">{ch.sha256}</td></tr>)}</tbody></table></div>
      <p className="text-amber-300">Aucune preuve de compatibilité du preset avec un moteur ou une version de firmware.</p>
    </div>}
    <button className="text-cyan-300"  onClick={()=>{++seq.current;setReport(null);}}>Fermer rapport ressource</button>
  </div>}
 </section>;
};
