import React, { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_DISCOVERY_PAGE, desktopApi, parseJsonStdout, summarizeRun,
  type DesktopInfo, type DiscoverResult, type FetchResult, type InstalledPlugin, type WorkspaceListing,
} from '../desktop/api';
import { humanBytes } from '../studio/knlFormat';

const card = 'bg-zinc-900 border border-zinc-800 rounded-xl p-4';
const field = 'bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs font-mono text-zinc-100 w-full';
const btn = 'px-3 py-1.5 rounded border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-xs font-mono text-zinc-100 disabled:opacity-40';

export const DesktopPanel: React.FC = () => {
  const api = desktopApi();
  const [info, setInfo] = useState<DesktopInfo | null>(null);
  const [listing, setListing] = useState<WorkspaceListing | null>(null);
  const [page, setPage] = useState(DEFAULT_DISCOVERY_PAGE);
  const [candidates, setCandidates] = useState<DiscoverResult | null>(null);
  const [fetched, setFetched] = useState<FetchResult | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [studyName, setStudyName] = useState('etude');
  const [study, setStudy] = useState('');
  const [output, setOutput] = useState('essai.op1');
  const [installed, setInstalled] = useState<InstalledPlugin[]>([]);

  const say = useCallback((line: string) => setLog(prev => [line, ...prev].slice(0, 40)), []);

  const refresh = useCallback(async () => {
    if (!api) return;
    try {
      const [nextInfo, nextListing] = await Promise.all([api.info(), api.listWorkspace()]);
      setInfo(nextInfo);
      setListing(nextListing);
      if (!study && nextListing.study.length) setStudy(nextListing.study[0]);
    } catch (error) {
      say((error as Error).message);
    }
  }, [api, study, say]);

  useEffect(() => { void refresh(); }, [refresh]);

  if (!api) {
    return (
      <section className={card}>
        <h2 className="text-lg font-bold text-amber-300">Atelier local — application de bureau requise</h2>
        <p className="text-xs text-zinc-400 mt-2 font-mono">
          La récupération de firmware, l’extraction et l’injection de plugins écrivent sur le disque :
          elles ne sont disponibles que dans l’application Electron (`npm run desktop`).
          Le reste de l’atelier fonctionne ici, en lecture seule.
        </p>
      </section>
    );
  }

  const run = async (label: string, action: () => Promise<void>) => {
    setBusy(label);
    try { await action(); } catch (error) { say(`${label} : ${(error as Error).message}`); } finally { setBusy(null); }
  };

  return (
    <div className="space-y-4">
      <section className={card}>
        <h2 className="text-lg font-bold text-cyan-300">Atelier local</h2>
        <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono text-zinc-400">
          <p>plateforme : <span className="text-zinc-200">{info?.platform ?? '…'}</span> · Electron {info?.versions.electron ?? '…'}</p>
          <p>Python : <span className={info?.python ? 'text-emerald-400' : 'text-red-400'}>{info?.python ?? 'introuvable'}</span></p>
          <p className="md:col-span-2 break-all">espace : <span className="text-zinc-200">{info?.workspace ?? '…'}</span></p>
          <p className="md:col-span-2">op1lab : <span className="text-zinc-200">{info?.op1lab ? 'présent' : 'absent'}</span></p>
        </div>
        <button className={`${btn} mt-2`} onClick={() => void refresh()}>rafraîchir</button>
      </section>

      <section className={card}>
        <h3 className="text-sm font-bold text-zinc-200">1. Récupérer un firmware</h3>
        <p className="text-[11px] text-zinc-500 mt-1">
          La page est analysée, les liens .op1/.zip des hôtes officiels sont proposés ; rien n’est téléchargé sans votre clic.
        </p>
        <input className={`${field} mt-2`} value={page} onChange={e => setPage(e.target.value)} />
        <button className={`${btn} mt-2`} disabled={busy !== null} onClick={() => void run('découverte', async () => {
          const result = await api.discoverFirmware(page);
          setCandidates(result);
          say(`découverte : ${result.candidates.length} lien(s) sur ${result.page}`);
        })}>analyser la page</button>

        {candidates && (
          <ul className="mt-3 divide-y divide-zinc-800">
            {candidates.candidates.length === 0 && <li className="text-xs text-zinc-500 py-2">aucun lien exploitable</li>}
            {candidates.candidates.map(candidate => (
              <li key={candidate.url} className="flex items-center gap-2 py-1.5 text-[11px] font-mono">
                <span className="flex-1 truncate text-zinc-300" title={candidate.url}>{candidate.name}</span>
                <button className={btn} disabled={busy !== null} onClick={() => void run('téléchargement', async () => {
                  const result = await api.fetchFirmware(candidate.url);
                  setFetched(result);
                  say(`récupéré : ${result.name} · ${humanBytes(result.bytes)} · ${result.sha256.slice(0, 16)}…`);
                  await refresh();
                })}>récupérer</button>
              </li>
            ))}
          </ul>
        )}
        {fetched && (
          <p className="mt-2 text-[11px] font-mono text-emerald-400 break-all">
            {fetched.name} — {humanBytes(fetched.bytes)} — SHA-256 {fetched.sha256}
          </p>
        )}
      </section>

      <section className={card}>
        <h3 className="text-sm font-bold text-zinc-200">2. Inspecter et extraire</h3>
        <ul className="mt-2 divide-y divide-zinc-800">
          {(listing?.firmware ?? []).map(file => (
            <li key={file.name} className="flex flex-wrap items-center gap-2 py-1.5 text-[11px] font-mono">
              <span className="flex-1 truncate text-zinc-300">{file.name}</span>
              <span className="text-zinc-500">{humanBytes(file.bytes)}</span>
              <button className={btn} disabled={busy !== null} onClick={() => void run('inspection', async () => {
                const result = await api.inspectArchive(`firmware/${file.name}`);
                say(`inspection ${file.name} : ${summarizeRun(result)}`);
              })}>inspecter</button>
              <button className={btn} disabled={busy !== null} onClick={() => void run('extraction', async () => {
                const result = await api.unpackArchive(`firmware/${file.name}`, studyName);
                say(`extraction ${studyName} : ${summarizeRun(result)}`);
                await refresh();
              })}>extraire</button>
            </li>
          ))}
          {(listing?.firmware ?? []).length === 0 && <li className="text-xs text-zinc-500 py-2">aucun firmware dans l’espace de travail</li>}
        </ul>
        <label className="block text-[11px] font-mono text-zinc-400 mt-2">nom du dossier d’étude
          <input className={`${field} mt-1`} value={studyName} onChange={e => setStudyName(e.target.value)} />
        </label>
      </section>

      <section className={card}>
        <h3 className="text-sm font-bold text-zinc-200">3. Intégrer des modifications</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
          <label className="text-[11px] font-mono text-zinc-400">dossier d’étude
            <select className={`${field} mt-1`} value={study} onChange={e => setStudy(e.target.value)}>
              <option value="">—</option>
              {(listing?.study ?? []).map(name => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <label className="text-[11px] font-mono text-zinc-400">sortie
            <input className={`${field} mt-1`} value={output} onChange={e => setOutput(e.target.value)} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2 mt-2">
          <button className={btn} disabled={busy !== null || !study} onClick={() => void run('plugins', async () => {
            const { imported } = await api.importPlugins();
            if (imported.length === 0) { say('aucun fichier choisi'); return; }
            const result = await api.installPlugins(study, imported);
            setInstalled(result.installed);
            say(`${result.installed.length} plugin(s) copiés dans ${result.study}`);
          })}>ajouter des .knl</button>
          <button className={btn} disabled={busy !== null || !study} onClick={() => void run('repack', async () => {
            const result = await api.repackArchive(study, output);
            say(`reconstruction ${output} : ${summarizeRun(result)}`);
            await refresh();
          })}>reconstruire l’archive</button>
        </div>
        {installed.length > 0 && (
          <ul className="mt-2 text-[11px] font-mono text-zinc-400">
            {installed.map(item => <li key={item.name}>{item.name} — {humanBytes(item.bytes)} — {item.sha256.slice(0, 16)}…</li>)}
          </ul>
        )}
        <p className="mt-2 text-[11px] text-zinc-500">
          Le repack reste une reconstruction d’étude : ni installabilité, ni bit-identique. Rien n’est flashé.
        </p>
      </section>

      <section className={card}>
        <h3 className="text-sm font-bold text-zinc-200">Journal</h3>
        <pre className="mt-2 text-[11px] font-mono text-zinc-400 whitespace-pre-wrap max-h-40 overflow-auto">
{log.length ? log.join('\n') : 'rien pour l’instant'}
        </pre>
      </section>
    </div>
  );
};
