import React, { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_DISCOVERY_PAGE, desktopApi, parseJsonStdout, summarizeRun,
  type DesktopInfo, type DeviceScan, type DiscoverResult, type FetchResult, type InstalledPlugin,
  type PushFirmwareResult, type SendPlanResult, type StudyTree, type WorkspaceListing,
} from '../desktop/api';
import { humanBytes } from '../studio/knlFormat';

const card = 'bg-zinc-900 border border-zinc-800 rounded-xl p-4';
const field = 'bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs font-mono text-zinc-100 w-full';
const btn = 'px-3 py-1.5 rounded border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-xs font-mono text-zinc-100 disabled:opacity-40';
const btnDanger = 'px-3 py-1.5 rounded border border-red-900 bg-red-950 hover:bg-red-900 text-xs font-mono text-red-200 disabled:opacity-40';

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
  const [tree, setTree] = useState<StudyTree | null>(null);
  const [scan, setScan] = useState<DeviceScan | null>(null);
  const [volumeId, setVolumeId] = useState('');
  const [selectedPlugins, setSelectedPlugins] = useState<string[]>([]);
  const [plan, setPlan] = useState<SendPlanResult | null>(null);
  const [allowReplace, setAllowReplace] = useState(false);
  const [pushTarget, setPushTarget] = useState('');
  const [pushed, setPushed] = useState<PushFirmwareResult | null>(null);

  const say = useCallback((line: string) => setLog(prev => [line, ...prev].slice(0, 40)), []);
  const volume = scan?.volumes.find(item => item.id === volumeId) ?? scan?.volumes[0] ?? null;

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

  useEffect(() => {
    if (!api || !study) { setTree(null); return; }
    let alive = true;
    api.studyTree(study)
      .then(result => { if (alive) setTree(result); })
      .catch(error => { if (alive) say((error as Error).message); });
    return () => { alive = false; };
  }, [api, study, say, installed]);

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
        <h3 className="text-sm font-bold text-zinc-200">4. Modifier l’étude, fichier par fichier</h3>
        <p className="text-[11px] text-zinc-500 mt-1">
          L’arbre extrait est un vrai dossier : remplacez un son ou une image d’écran, ajoutez un .knl dans
          <span className="font-mono"> content/</span>, supprimez ce qui ne doit pas partir — puis reconstruisez à l’étape 3.
        </p>
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <select className={`${field} max-w-xs`} value={study} onChange={e => setStudy(e.target.value)}>
            <option value="">—</option>
            {(listing?.study ?? []).map(name => <option key={name} value={name}>{name}</option>)}
          </select>
          <button className={btn} disabled={busy !== null || !study} onClick={() => void run('arbre', async () => {
            const result = await api.studyTree(study);
            setTree(result);
            say(`étude ${result.study} : ${result.entries.length} fichier(s)`);
          })}>lister</button>
        </div>
        {tree && (
          <>
            <ul className="mt-2 max-h-64 overflow-auto divide-y divide-zinc-800">
              {tree.entries.map(entry => (
                <li key={entry.path} className="flex items-center gap-2 py-1 text-[11px] font-mono">
                  <span className="flex-1 truncate text-zinc-400" title={entry.path}>{entry.path}</span>
                  <span className="text-zinc-600">{humanBytes(entry.bytes)}</span>
                  <button className={btn} disabled={busy !== null} onClick={() => void run('remplacement', async () => {
                    const result = await api.replaceStudyFile(study, entry.path);
                    if (!result.replaced) { say('aucun fichier choisi'); return; }
                    say(`remplacé ${result.replaced} par ${result.source} · ${result.sha256?.slice(0, 12)}…`);
                  })}>remplacer</button>
                  <button className={btnDanger} disabled={busy !== null} onClick={() => void run('suppression', async () => {
                    const result = await api.deleteStudyFile(study, entry.path);
                    say(`supprimé ${result.removed} (${humanBytes(result.bytes)})`);
                    setTree(await api.studyTree(study));
                  })}>suppr.</button>
                </li>
              ))}
              {tree.entries.length === 0 && <li className="text-[11px] text-zinc-500 py-1">dossier vide</li>}
            </ul>
            {tree.truncated && <p className="text-[11px] text-amber-400 mt-1">liste tronquée à {tree.limit} fichiers</p>}
          </>
        )}
      </section>

      <section className={card}>
        <h3 className="text-sm font-bold text-zinc-200">5. Envoyer sur l’appareil</h3>
        <p className="text-[11px] text-zinc-500 mt-1">
          Branchez l’OP-1 en disk mode : il apparaît comme un disque. Le dossier lu par le firmware est
          <span className="font-mono"> plugins/</span> ; rien n’est écrit sans un plan relu à l’écran.
        </p>
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <button className={btn} disabled={busy !== null} onClick={() => void run('appareil', async () => {
            const result = await api.scanDevices();
            setScan(result);
            setVolumeId(result.volumes[0]?.id ?? '');
            setPlan(null);
            say(`appareil : ${result.volumes.length} volume(s) OP-1 sur ${result.scanned} scanné(s)`);
          })}>chercher l’OP-1</button>
          {scan && (
            <span className="text-[11px] font-mono text-zinc-500">
              {scan.volumes.length} reconnu(s) / {scan.scanned} volume(s) · {humanBytes(scan.pluginLimit)} max par plugin · {scan.pluginCountLimit} plugins par envoi
            </span>
          )}
        </div>

        {scan && scan.volumes.length === 0 && (
          <p className="mt-2 text-[11px] text-amber-400 font-mono">aucun volume reconnu : vérifiez le disk mode et le câble</p>
        )}

        {scan && scan.volumes.length > 1 && (
          <select className={`${field} mt-2`} value={volume?.id ?? ''} onChange={e => { setVolumeId(e.target.value); setPlan(null); }}>
            {scan.volumes.map(item => <option key={item.id} value={item.id}>{item.label} — {item.root}</option>)}
          </select>
        )}

        {volume && (
          <div className="mt-2 text-[11px] font-mono text-zinc-400 space-y-0.5">
            <p>volume : <span className="text-zinc-200">{volume.root}</span> · {volume.writable ? 'inscriptible' : 'protégé en écriture'}</p>
            <p className="break-all">plugins : <span className="text-zinc-200">{volume.pluginDir}</span></p>
            <p>signature : {volume.signature.reasons.join(' · ') || 'aucune'}</p>
            <p>firmware déposé : {volume.firmware.length ? volume.firmware.join(', ') : 'aucun'}</p>
          </div>
        )}

        {volume && (
          <div className="mt-3">
            <p className="text-[11px] font-mono text-zinc-300">déjà sur l’appareil ({volume.plugins.length})</p>
            <ul className="mt-1 divide-y divide-zinc-800">
              {volume.plugins.map(item => (
                <li key={item.name} className="flex items-center gap-2 py-1 text-[11px] font-mono">
                  <span className="flex-1 truncate text-zinc-300">{item.name}</span>
                  <span className="text-zinc-600">{humanBytes(item.bytes)}</span>
                  {item.warning && <span className="text-amber-400" title={item.warning}>⚠</span>}
                  <button className={btnDanger} disabled={busy !== null} onClick={() => void run('retrait', async () => {
                    const result = await api.removeDevicePlugin(volume.id, item.name);
                    say(`retiré ${result.removed} de l’appareil`);
                    setScan(previous => previous ? {
                      ...previous,
                      volumes: previous.volumes.map(entry => entry.id === volume.id ? { ...entry, plugins: result.plugins } : entry),
                    } : previous);
                    setPlan(null);
                  })}>retirer</button>
                </li>
              ))}
              {volume.plugins.length === 0 && <li className="text-[11px] text-zinc-500 py-1">aucun plugin</li>}
            </ul>

            <p className="text-[11px] font-mono text-zinc-300 mt-3">à envoyer ({selectedPlugins.length} sélectionné(s))</p>
            <ul className="mt-1 max-h-40 overflow-auto divide-y divide-zinc-800">
              {(listing?.plugins ?? []).map(item => (
                <li key={item.name} className="flex items-center gap-2 py-1 text-[11px] font-mono">
                  <input type="checkbox" className="accent-cyan-500" checked={selectedPlugins.includes(item.name)}
                    onChange={change => setSelectedPlugins(previous => change.target.checked
                      ? [...previous, item.name]
                      : previous.filter(name => name !== item.name))} />
                  <span className="flex-1 truncate text-zinc-300">{item.name}</span>
                  <span className="text-zinc-600">{humanBytes(item.bytes)}</span>
                </li>
              ))}
              {(listing?.plugins ?? []).length === 0 && <li className="text-[11px] text-zinc-500 py-1">importez d’abord des .knl (étape 3)</li>}
            </ul>

            <label className="flex items-center gap-2 mt-2 text-[11px] font-mono text-zinc-400">
              <input type="checkbox" className="accent-red-500" checked={allowReplace} onChange={change => setAllowReplace(change.target.checked)} />
              autoriser le remplacement d’un plugin déjà présent
            </label>

            <div className="flex flex-wrap gap-2 mt-2">
              <button className={btn} disabled={busy !== null || selectedPlugins.length === 0} onClick={() => void run('plan', async () => {
                const result = await api.planSend(volume.id, selectedPlugins, { allowReplace });
                setPlan(result);
                say(`plan : ${result.summary}`);
              })}>préparer l’envoi</button>
              <button className={btn} disabled={busy !== null || !plan || plan.plan.refused.length > 0 || plan.plan.add.length + plan.plan.replace.length === 0} onClick={() => void run('envoi', async () => {
                const result = await api.sendPlugins(volume.id, selectedPlugins, { allowReplace });
                say(`envoi : ${result.summary} · ${result.sent.length} écrit(s) dans ${result.pluginDir}`);
                setScan(previous => previous ? {
                  ...previous,
                  volumes: previous.volumes.map(entry => entry.id === volume.id ? { ...entry, plugins: result.plugins } : entry),
                } : previous);
                setSelectedPlugins([]);
                setPlan(null);
              })}>envoyer</button>
            </div>

            {plan && (
              <div className="mt-2 text-[11px] font-mono space-y-0.5">
                {plan.plan.add.map(item => <p key={`a-${item.name}`} className="text-emerald-400">+ {item.name}</p>)}
                {plan.plan.replace.map(item => <p key={`r-${item.name}`} className="text-amber-300">~ {item.name} (remplace {item.previous?.slice(0, 8) ?? '?'}…)</p>)}
                {plan.plan.skip.map(item => <p key={`s-${item.name}`} className="text-zinc-500">= {item.name} — {item.reason}</p>)}
                {plan.plan.refused.map(item => <p key={`x-${item.name}`} className="text-red-400">✗ {item.name || 'envoi'} — {item.reason}</p>)}
                {[...plan.plan.add, ...plan.plan.replace].filter(item => item.warning).map(item => (
                  <p key={`w-${item.name}`} className="text-amber-400">{item.name} : {item.warning}</p>
                ))}
              </div>
            )}

            <div className="mt-3 border-t border-zinc-800 pt-2">
              <p className="text-[11px] font-mono text-zinc-300">déposer un firmware préparé</p>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <select className={`${field} max-w-md`} value={pushTarget} onChange={change => setPushTarget(change.target.value)}>
                  <option value="">—</option>
                  {(listing?.firmware ?? []).map(file => <option key={file.name} value={`firmware/${file.name}`}>{file.name} · {humanBytes(file.bytes)}</option>)}
                  {(listing?.built ?? []).map(file => <option key={file.path} value={file.path}>{file.name} · {humanBytes(file.bytes)} (reconstruit)</option>)}
                </select>
                <button className={btn} disabled={busy !== null || !pushTarget} onClick={() => void run('dépôt firmware', async () => {
                  const result = await api.pushFirmware(volume.id, pushTarget);
                  setPushed(result);
                  say(`déposé : ${result.name} · ${humanBytes(result.bytes)} · ${result.sha256.slice(0, 16)}…`);
                })}>déposer sur l’appareil</button>
              </div>
              {pushed && (
                <div className="mt-2 text-[11px] font-mono text-zinc-400 space-y-1">
                  <p className="text-emerald-400">{pushed.name} — {humanBytes(pushed.bytes)} — SHA-256 {pushed.sha256.slice(0, 16)}… vérifié</p>
                  {pushed.steps.map((step, index) => <p key={index}>• {step}</p>)}
                </div>
              )}
            </div>
          </div>
        )}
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
