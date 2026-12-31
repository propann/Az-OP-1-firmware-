import React, { useEffect, useRef, useState } from 'react';
import { ResourceInspectionPanel } from './ResourceInspectionPanel';
import { classifyResource, type ResourceKind } from '../editor/resourceReport';
import { PluginBuildPanel } from './PluginBuildPanel';
import { PluginPreparationPanel } from './PluginPreparationPanel';
import { CommunityPluginsPanel } from './CommunityPluginsPanel';
import { BinaryStudyPanel } from './BinaryStudyPanel';
import { type ArchiveReport, MAX_REPORT_BYTES, parseArchiveReport } from '../editor/archiveReport';
import { inspectLocalSource, reportRelation, type FirmwareSource } from '../editor/workspaceFlow';

export type CockpitTool = 'source' | 'report' | 'resource' | 'hex' | 'build' | 'catalogue' | 'plan' | 'idle';
interface Props {
  tool: CockpitTool;
  source: FirmwareSource | null;
  onSourceChange: (source: FirmwareSource | null) => void;
}
const card = 'border border-zinc-800 bg-zinc-900/80 rounded-xl p-4 space-y-3';
const button = 'inline-block px-3 py-2 rounded-lg bg-cyan-950 border border-cyan-700 text-cyan-200 text-xs font-mono hover:bg-cyan-900 cursor-pointer disabled:opacity-40';
const badge = 'inline-block px-2 py-1 rounded border text-[10px] uppercase font-bold';
const local = badge + ' border-emerald-700 text-emerald-300';
const demo = badge + ' border-amber-700 text-amber-300';
const pageSize = 50;

export const FirmwareCockpitPanel: React.FC<Props> = ({ tool, source, onSourceChange }) => {
  const [resourceFilter, setResourceFilter] = useState<ResourceKind | ''>('');
  const [report, setReport] = useState<ArchiveReport | null>(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState('');
  const serial = useRef(0);
  const sourceSerial = useRef(0);
  const [sourceError, setSourceError] = useState('');
  const [loadingSource, setLoadingSource] = useState(false);
  useEffect(() => () => { serial.current++; sourceSerial.current++; }, []);

  const openSource = async (file?: File) => {
    if (!file) return;
    const token = ++sourceSerial.current;
    setLoadingSource(true);
    setSourceError('');
    onSourceChange(null);
    try {
      const result = await inspectLocalSource(file);
      if (token === sourceSerial.current) onSourceChange(result);
    } catch (e) {
      if (token === sourceSerial.current) setSourceError(e instanceof Error ? e.message : 'Lecture impossible');
    } finally { if (token === sourceSerial.current) setLoadingSource(false); }
  };

  const clearSource = () => {
    sourceSerial.current++;
    onSourceChange(null);
    setSourceError('');
    setLoadingSource(false);
  };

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
  const relation = reportRelation(source, report);

  // Les six outils sont toujours montés : changer de rubrique ne perd pas le travail local.
  return <section aria-label="Outils d’étude locaux" hidden={tool === 'idle'} className="space-y-4 font-mono text-zinc-200">
    <article hidden={tool !== 'source'} className={card}>
      <h2 className="text-lg font-bold text-zinc-100">Choisir un fichier firmware</h2>
      <p className="text-sm text-zinc-400">Ouvrez une copie personnelle .op1 (64 Mio maximum). Rien n’est envoyé ; l’empreinte est calculée dans le navigateur.</p>
      <label className="block rounded-xl border border-dashed border-cyan-800 bg-cyan-950/20 p-5 text-sm text-cyan-100">
        Firmware local (.op1)
        <input aria-label="Choisir un firmware local" type="file" accept=".op1,application/octet-stream" className="mt-2 block w-full min-w-0 text-xs" onChange={event => { void openSource(event.target.files?.[0]); event.target.value = ''; }} />
      </label>
      <p role="status" className="text-xs text-zinc-300">{loadingSource ? 'Lecture et calcul SHA-256…' : source ? 'Copie identifiée en mémoire.' : 'Aucun fichier sélectionné.'}</p>
      {sourceError && <p role="alert" className="text-red-300 text-xs">{sourceError}</p>}
      {source?.origin === 'browser' && <div className="space-y-2 border border-zinc-800 rounded-lg p-3">
        <p className="text-sm break-all">{source.name} · {source.bytes.toLocaleString('fr-FR')} octets</p>
        <p className="text-xs break-all">SHA-256 : {source.sha256}</p>
        <p className={source.crc32Valid ? 'text-emerald-300 text-xs' : 'text-red-300 text-xs'}>CRC32 enveloppe : {source.crc32Valid ? 'conforme' : 'invalide ou indisponible'}</p>
        {source.headerErrors?.map(message => <p key={message} className="text-red-300 text-xs">{message}</p>)}
        <p className="text-amber-300 text-xs">LZMA, TAR, signature et version du firmware non vérifiés ici. Utilisez le rapport CLI dans Contrôle / export.</p>
        <button className={button} onClick={clearSource}>Fermer la source</button>
      </div>}
      <p className="text-xs text-zinc-500">Pour extraire ou reconstruire réellement une archive : application de bureau ou outils Python documentés dans Contrôle / export. Aucun flash.</p>
    </article>
    <div hidden={tool !== 'resource'}><ResourceInspectionPanel /></div>
    <div hidden={tool !== 'hex'}><BinaryStudyPanel /></div>
    <div hidden={tool !== 'build'}><PluginBuildPanel /></div>
    <div hidden={tool !== 'catalogue'}><CommunityPluginsPanel /></div>
    <div hidden={tool !== 'plan'}><PluginPreparationPanel /></div>
    <article id="archive-report" hidden={tool !== "report"} className={card}>
      <h3 className="text-base font-bold text-cyan-300">Inspection TAR-LZMA · rapport op1lab</h3>
      <p className="text-xs text-zinc-300">Depuis la racine du dépôt, sur une copie personnelle :</p>
      <pre className="p-3 bg-black rounded overflow-x-auto text-xs">{'python3 tools/op1lab.py inspect "copie.op1" > rapport.json\npython3 tools/op1lab.py unpack "copie.op1" -o dossier-etude\npython3 tools/op1lab.py compare dossier-etude dossier-modifie'}</pre>
      <label className="block text-xs text-zinc-300">Importer le rapport inspect JSON (8 Mio maximum)
        <input aria-label="Importer le rapport inspect JSON" type="file" accept=".json,application/json" className="mt-2 block text-xs w-full" onChange={event => {
          void importReport(event.target.files?.[0]); event.target.value = '';
        }} />
      </label>
      <p className="text-xs text-amber-300">Rapport déclaré par le CLI, non recalculé dans le navigateur. Aucun téléversement.</p>
      {report && <p role="status" className={relation === 'match' ? 'text-emerald-300 text-xs' : 'text-amber-300 text-xs'}>
        {relation === 'match' ? 'SHA-256 et taille correspondent à la source choisie (rapport non authentifié).' : relation === 'mismatch' ? 'Attention : le rapport ne correspond pas à la source choisie. Inventaire séparé, ne pas utiliser comme preuve de cette source.' : 'Aucune source choisie : rapport non rattaché à un firmware.'}
      </p>}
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
