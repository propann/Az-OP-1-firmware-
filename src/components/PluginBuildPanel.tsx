import React,{useState,useRef} from 'react';
import {parseBuildReport,MAX_BUILD_REPORT_BYTES,type BuildReport} from '../editor/buildReport';

export const PluginBuildPanel:React.FC=()=>{
 const [report,setReport]=useState<BuildReport|null>(null);
 const [error,setError]=useState('');
 const seq=useRef(0);
 async function load(file?:File){
  const n=++seq.current;
  setReport(null);setError('');if(!file)return;
  try{
   if(file.size>MAX_BUILD_REPORT_BYTES)throw new Error('Rapport supérieur à 64 Kio');
   const r=parseBuildReport(await file.text());
   if(n===seq.current)setReport(r);
  }catch(e){if(n===seq.current)setError(e instanceof Error?e.message:'Rapport illisible');}
 }
 return <section aria-label="Compilation locale AZ Drive" className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 font-mono">
  <h2 className="text-lg font-bold text-cyan-300">Compilation locale · AZ Drive</h2>
  <p className="text-xs">Effet original Q15 : gain bleu, mix vert, autres contrôles réservés. Le navigateur ne lance pas de compiler ni ne vérifie de binaire. Aucune installation ou émission USB.</p>
  <p className="text-xs text-amber-300">Hôte et Blackfin sont deux résultats distincts. Un rapport importé est déclaratif et non revérifié contre le fichier.</p>
  <div className="space-y-1 text-xs"><strong>Test hôte (Linux/macOS, cc local) :</strong><pre className="overflow-auto bg-zinc-950 p-2">python3 tools/build_az_drive.py --mode host &gt; build-report.json</pre></div>
  <div className="space-y-1 text-xs"><strong>SDK stable 3.3.3 local (archive exacte, SHA-256 vérifié) :</strong><pre className="overflow-auto bg-zinc-950 p-2">python3 tools/build_az_drive.py --sdk hundekraft-3.3.3-source.tar.gz --sanitize &gt; build-report.json</pre></div>
  <div className="space-y-1 text-xs"><strong>Compilation Blackfin — exige GCC 13.3.0 et ld 2.42 locaux de confiance :</strong><pre className="overflow-auto bg-zinc-950 p-2">python3 tools/build_az_drive.py --mode cross --sdk hundekraft-3.3.3-source.tar.gz --toolchain /chemin/toolchain --output az_drive.knl &gt; build-report.json</pre></div>
  <label className="block text-xs">Importer le rapport de compilation JSON<input aria-label="Importer rapport compilation" type="file" accept=".json,application/json" onChange={e=>{void load(e.target.files?.[0]);e.target.value='';}} className="block mt-2"/></label>
  {error&&<p role="alert" className="text-red-300 text-xs">{error}</p>}
  {report&&<div className="space-y-2 text-xs">
    <strong>Rapport déclaré : {report.status}</strong>
    <p>Tests hôte : {report.host_tests} · SDK vérifié : {report.sdk_verified?'oui':'non'} · syntaxe SDK : {report.sdk_syntax}</p>
    <p>Cross build : {report.cross_build} (aucun verdict matériel)</p>
    {report.artifact?<p className="break-all">Artefact déclaré : {report.artifact.name}, {report.artifact.size} octets, SHA-256 {report.artifact.sha256}</p>:<p>Aucun .knl produit</p>}
    {report.errors.map((e,i)=><p key={i} className="text-red-300 break-all">{e}</p>)}
    <button className="text-cyan-300" onClick={()=>{++seq.current;setReport(null);}}>Fermer rapport compilation</button>
  </div>}
 </section>;
};
