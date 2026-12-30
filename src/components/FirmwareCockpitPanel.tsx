import React, { useRef, useState } from 'react';
import { ResourceInspectionPanel } from './ResourceInspectionPanel';
import { classifyResource, type ResourceKind } from '../editor/resourceReport';
import { PluginBuildPanel } from './PluginBuildPanel';
import { PluginPreparationPanel } from './PluginPreparationPanel';
import { CommunityPluginsPanel } from './CommunityPluginsPanel';
import { type ArchiveReport, MAX_REPORT_BYTES, parseArchiveReport } from '../editor/archiveReport';

interface Props {
  onOpenHex: () => void;
  onOpenWorkshop: () => void;
  onOpenCreation: () => void;
  onOpenEmulator: () => void;
  onOpenPipeline: () => void;
}
const card = 'border border-zinc-800 bg-zinc-900/80 rounded-xl p-4 space-y-3';
const button = 'inline-block px-3 py-2 rounded-lg bg-cyan-950 border border-cyan-700 text-cyan-200 text-xs font-mono hover:bg-cyan-900 cursor-pointer disabled:opacity-40';
const badge = 'inline-block px-2 py-1 rounded border text-[10px] uppercase font-bold';
const local = badge + ' border-emerald-700 text-emerald-300';
const cli = badge + ' border-cyan-700 text-cyan-300';
const future = badge + ' border-zinc-600 text-zinc-400';
const demo = badge + ' border-amber-700 text-amber-300';
const pageSize = 50;

export const FirmwareCockpitPanel: React.FC<Props> = ({ onOpenHex, onOpenWorkshop, onOpenCreation, onOpenEmulator, onOpenPipeline }) => {
  const [showResource, setShowResource] = useState(false);
  const [resourceFilter, setResourceFilter] = useState<ResourceKind | ''>('');
  const [showBuild, setShowBuild] = useState(false);
  const [showPlan, setShowPlan] = useState(false);
  const [showCatalogue, setShowCatalogue] = useState(false);
  const [report, setReport] = useState<ArchiveReport | null>(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState('');
  const serial = useRef(0);

  const importReport = async (file?: File) => {
    const current = ++serial.current;
    setError(''); setReport(null); setPage(0); setFilter(''); setResourceFilter('');
    if (!file) return;
    try {
      if (file.size > MAX_REPORT_BYTES) throw new Error('Rapport supérieur à 8 Mio');
      const value = parseArchiveReport(await file.text());
      if (serial.current === current) setReport(value);
    } catch (e) {
      if (serial.current === current) setError(e instanceof Error ? e.message : 'Rapport illisible');
    }
  };
  const filtered = (report?.members ?? []).filter(item => item.name.toLowerCase().includes(filter.toLowerCase()) && (!resourceFilter || classifyResource(item)===resourceFilter));
  const maxPage = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);

  return <section aria-label="Cockpit firmware intégré" className="space-y-4 font-mono text-zinc-200">
    <header className={card}>
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="text-xl font-bold text-cyan-300">Atelier firmware · OP-1 original R246</h2>
        <span className={local}>Analyse locale · aucun flash</span>
      </div>
      <p className="text-sm text-zinc-300">Un point d’entrée pour étudier une image, ses composants, les plugins originaux et l’émulation. Les outils CLI fonctionnent sur votre machine ; le navigateur ne les exécute pas.</p>
    </header>
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      <article className={card}>
        <h3 className="font-bold">01 · Projet & source</h3>
        <span className={local}>Rapport JSON local</span>
        <p className="text-xs text-zinc-400">Cible R246, identité SHA-256 de la copie étudiée. Historique de projets et versions persistants : à intégrer.</p>
        <a href="#archive-report" className={button}>Inspecter une copie</a>
      </article>
      <article className={card}>
        <h3 className="font-bold">02 · Exploration & édition</h3>
        <span className={local}>Hex / ASCII</span> <span className={cli}>TAR-LZMA · CLI</span>
        <p className="text-xs text-zinc-400">Données d’origine intactes. Diff, annulation et copie binaire expérimentale.</p>
        <button className={button} onClick={onOpenHex}>Ouvrir l’éditeur hex</button>
      </article>
      <article className={card}>
        <h3 className="font-bold">03 · Ressources</h3>
        <span className={future}>SQLite / SVG / AIFF · CLI local</span>
        <p className="text-xs text-zinc-400">Inspecter le schéma SQLite, les IDs SVG et les blocs AIFF/AIFC sans rendu, décodage audio ni lecture de lignes ; inventaire par extension. L’atelier existant contient des démonstrations.</p>
        <button className={button} aria-controls="resource-inspect" aria-expanded={showResource} onClick={()=>setShowResource(v=>!v)}>{showResource ? 'Fermer ressources' : 'Inspecter les ressources'}</button>
        <button className={button} onClick={onOpenWorkshop}>Atelier existant (démo)</button>
      </article>
      <article className={card}>
        <h3 className="font-bold">04 · Plugins & créations</h3>
        <span className={local}>Catalogue documentaire local</span>
        <p className="text-xs text-zinc-400">Formats et SDK distincts. Explorer les déclarations, provenances et métadonnées ; aucune installation ni exécution. Le studio web reste disponible.</p>
        <button className={button} aria-expanded={showCatalogue} aria-controls="community-catalogue" onClick={() => setShowCatalogue(v => !v)}>{showCatalogue ? 'Fermer le catalogue' : 'Explorer le catalogue plugins'}</button>
        <button className={button} aria-controls="plugin-plan" aria-expanded={showPlan} onClick={()=>setShowPlan(v=>!v)}>{showPlan ? 'Fermer la préparation' : 'Préparer un plan plugins'}</button>
        <button className={button} aria-controls="plugin-build" aria-expanded={showBuild} onClick={()=>setShowBuild(v=>!v)}>{showBuild ? 'Fermer compilation' : 'Compiler un plugin'}</button>
        <button className={button} onClick={onOpenCreation}>Studio web / démos</button>
      </article>
      <article className={card}>
        <h3 className="font-bold">05 · Analyse & émulation</h3>
        <span className={cli}>Inspect LDR · CLI partiel</span> <span className={demo}>Fixture Blackfin</span>
        <p className="text-xs text-zinc-400">Diagnostic BF52x, pas d’émulateur complet. op1emu / QEMU natif à qualifier séparément.</p>
        <button className={button} onClick={onOpenEmulator}>Console OP-1 (simulation)</button>
      </article>
      <article className={card}>
        <h3 className="font-bold">06 · Contrôle & export</h3>
        <span className={cli}>Compare / repack · CLI</span>
        <p className="text-xs text-zinc-400">Vérification structurelle et diff SHA uniquement. Pas de preuve de signature, démarrage ou compatibilité matérielle.</p>
        <button className={button} onClick={onOpenPipeline}>Pipeline existant (démo)</button>
      </article>
    </div>
    <div id="community-catalogue" hidden={!showCatalogue}><CommunityPluginsPanel /></div>
    <div id="plugin-plan" hidden={!showPlan}><PluginPreparationPanel /></div>
    <div id="plugin-build" hidden={!showBuild}><PluginBuildPanel /></div>
    <div id="resource-inspect" hidden={!showResource}><ResourceInspectionPanel /></div>
    <article id="archive-report" className={card}>
      <h3 className="text-base font-bold text-cyan-300">Inspection TAR-LZMA · rapport op1lab</h3>
      <p className="text-xs text-zinc-300">Depuis la racine du dépôt, sur une copie personnelle :</p>
      <pre className="p-3 bg-black rounded overflow-x-auto text-xs">{'python3 tools/op1lab.py inspect "copie.op1" > rapport.json\npython3 tools/op1lab.py unpack "copie.op1" -o dossier-etude\npython3 tools/op1lab.py compare dossier-etude dossier-modifie'}</pre>
      <label className="block text-xs text-zinc-300">Importer le rapport inspect JSON (8 Mio maximum)
        <input aria-label="Importer le rapport inspect JSON" type="file" accept=".json,application/json" className="mt-2 block text-xs w-full" onChange={event => {
          void importReport(event.target.files?.[0]); event.target.value = '';
        }} />
      </label>
      <p className="text-xs text-amber-300">Rapport importé, non revérifié contre le binaire. Aucun téléversement, aucune exécution Python par le navigateur.</p>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {report && <div className="space-y-3">
        <div className="flex flex-wrap gap-2 items-center">
          <strong className={report.valid ? local : demo}>{report.valid ? 'Structure déclarée valide' : 'Structure déclarée invalide'}</strong>
          <span className="text-xs">CRC déclaré : {report.crc32_valid === true ? 'conforme' : report.crc32_valid === false ? 'invalide' : 'non renseigné'}</span>
          <span className="text-xs">{report.size} octets · {report.member_count ?? '—'} membres</span>
          <button className={button} onClick={() => { ++serial.current; setReport(null); }}>Fermer le rapport</button>
        </div>
        <div className="break-all text-xs">SHA-256 : <span className="text-cyan-300">{report.sha256}</span></div>
        {report.errors.map((message, index) => <p key={index} className="text-xs text-red-300">{message}</p>)}
        <label className="block text-xs">Filtrer les chemins <input className="ml-2 bg-zinc-950 border border-zinc-700 rounded p-1" value={filter} onChange={e => { setFilter(e.target.value); setPage(0); }} /></label>
        <label className="block text-xs">Type indicatif par extension <select aria-label="Filtre type ressource" className="ml-2 bg-zinc-950 border border-zinc-700 rounded p-1" value={resourceFilter} onChange={e=>{setResourceFilter(e.target.value as ResourceKind|'');setPage(0);}}><option value="">Tous</option><option value="svg">SVG</option><option value="sqlite">SQLite</option><option value="audio">Audio</option><option value="ldr">LDR</option><option value="other">Autres</option></select></label>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead><tr className="text-zinc-400"><th>Chemin</th><th>Type</th><th>Extension indicative</th><th>Octets</th><th>Mode source</th></tr></thead>
            <tbody>{filtered.slice(page * pageSize, (page + 1) * pageSize).map((member, index) =>
              <tr className="border-t border-zinc-800" key={index}><td className="break-all py-1">{member.name}</td><td>{member.type}</td><td>{classifyResource(member)}</td><td>{member.size}</td><td>{member.mode}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="flex gap-2 items-center">
          <button className={button} disabled={page === 0} onClick={() => setPage(p => p - 1)}>Page précédente</button>
          <span className="text-xs">{page + 1}/{maxPage + 1} · {filtered.length} résultat(s)</span>
          <button className={button} disabled={page >= maxPage} onClick={() => setPage(p => p + 1)}>Page suivante</button>
        </div>
      </div>}
    </article>
  </section>;
};
