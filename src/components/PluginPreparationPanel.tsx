import React, { useState } from 'react';
import { analyzePluginPlan, eligibleRows, type PlanChannel } from '../editor/pluginPlan';
const button = 'px-3 py-2 rounded border border-cyan-700 bg-cyan-950 text-xs text-cyan-200 disabled:opacity-40';
const input = 'mt-1 block w-full bg-zinc-950 border border-zinc-700 rounded p-2 text-sm';
export const PluginPreparationPanel: React.FC = () => {
  const [channel, setChannel] = useState<PlanChannel>('stable');
  const [oplug, setOplug] = useState(false);
  const [keys, setKeys] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const plan = analyzePluginPlan(channel, oplug, keys);
  const rows = eligibleRows(channel, oplug).filter(r => (r.name + ' ' + r.id).toLowerCase().includes(query.trim().toLowerCase()));
  function toggle(key: string) { setKeys(old => old.includes(key) ? old.filter(k => k !== key) : [...old,key]); }
  function exportPlan() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(plan, null, 2) + '\n'], {type:'application/json'}));
    const a = document.createElement('a'); a.href = url; a.download = 'op1-plugin-study-plan-' + channel + '.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const list = (items: string[]) => items.length ? items.join(', ') : 'Aucun signalé';
  return <section aria-label="Préparation plugins offline" className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 font-mono">
    <h2 className="text-lg font-bold text-cyan-300">Préparation de plugins · étude locale</h2>
    <p className="text-xs text-amber-300">Pas de verdict matériel, d’installation, de téléchargement ni de connexion. Choisissez un canal documentaire, pas la version détectée de votre OP-1. Les autres SDK restent dans le catalogue.</p>
    <div className="grid gap-3 md:grid-cols-2">
      <label className="text-xs">Canal Hundekraft<select aria-label="Canal de préparation" className={input} value={channel} onChange={e => { setChannel(e.target.value as PlanChannel);setKeys([]);setOplug(false);setQuery(''); }}>
        <option value="stable">Stable 3.3.3</option><option value="beta">3.4 beta 30</option>
      </select></label>
      <label className="text-xs flex gap-2 items-center"><input type="checkbox" checked={oplug} disabled={channel!=='beta'} onChange={e => {
        setOplug(e.target.checked); if (!e.target.checked) setKeys(old => old.filter(k => eligibleRows(channel,false).some(r => r.key===k)));
      }}/> Inclure Oplug1 (snapshot beta, compatibilité non garantie)</label>
      <label className="text-xs">Rechercher un module<input className={input} aria-label="Recherche préparation" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <p className="text-xs self-end">{rows.length} modules affichés · {plan.modules.length} sélectionnés</p>
    </div>
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="max-h-96 overflow-auto space-y-1 border border-zinc-800 rounded p-2">
        {rows.map(r => <label key={r.key} className="flex items-start gap-2 p-2 rounded bg-zinc-950/60 text-xs">
          <input type="checkbox" checked={keys.includes(r.key)} onChange={()=>toggle(r.key)}/>
          <span>{r.name} <span className="text-zinc-400">({r.id}, {r.source})</span></span>
        </label>)}
      </div>
      <div className="space-y-2 text-xs">
        <p><strong>Somme arena renseignée :</strong> {plan.sums.knownArenaBytes} octets / {plan.channel.arenaLimit} octets déclarés (6 Mio). {plan.sums.knownArenaBytes > plan.channel.arenaLimit ? 'Somme supérieure à cette limite documentaire.' : 'Aucun verdict de capacité.'}</p>
        <p>Somme paquets renseignée : {plan.sums.knownPackageBytes} octets.</p>
        <p>Limite déclarée, <a className="text-cyan-300 underline" href={plan.channel.manifest} target="_blank" rel="noopener noreferrer">manifeste épinglé</a>. Sommes partielles, cold/stock/core, alignements et allocations non mesurés.</p>
        <p>Arena inconnue : {list(plan.sums.missingArena)} · paquet inconnu : {list(plan.sums.missingPackage)}</p>
        <p>Dépendances manquantes : {list(plan.missingDependencies.map(x=>x.module+' → '+x.requires))}</p>
        <p>Dépendances inconnues : {list(plan.unknownRequires)}</p>
        <p>Conflits déclarés : {list(plan.declaredConflicts.map(x=>x.module+' / '+x.conflictsWith))}</p>
        <p>Conflits inconnus : {list(plan.unknownConflicts)}</p>
        <p>Claims exacts en chevauchement : {list(plan.exactClaimOverlaps.map(x=>x.value+' ('+x.modules.map(m=>m.name).join(' / ')+')'))}</p>
        <p>Claims inconnus : {list(plan.unknownClaims)}</p>
        <p>Noms de paquet en double : {list(plan.duplicatePackages.map(x=>x.value+' ('+x.modules.map(m=>m.name).join(' / ')+')'))}</p>
        <p>Analyse documentaire uniquement : une absence de signal ne constitue pas un feu vert.</p>
        <ul className="space-y-1 max-h-36 overflow-auto">{plan.modules.map(m=><li key={m.key}>{m.name} <button className="text-cyan-300" onClick={()=>toggle(m.key)} aria-label={'Retirer '+m.name}>Retirer</button></li>)}</ul>
        <button className={button} disabled={!plan.modules.length} onClick={exportPlan}>Exporter le plan JSON</button>
        <button className={button+' ml-2'} onClick={()=>setKeys([])}>Vider sélection</button>
      </div>
    </div>
  </section>;
};
