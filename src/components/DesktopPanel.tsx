import React, { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_DISCOVERY_PAGE, desktopApi, summarizeRun,
  type DesktopInfo, type DeviceScan, type DeviceState, type DiscoverResult,
  type CoreIdentity, type Corpus, type DiffResult, type FetchResult, type PushFirmwareResult, type SendPlanResult,
  type StudyTree, type WorkshopBuilds, type WorkshopOpen, type WorkspaceListing,
} from '../desktop/api';
import { humanBytes } from '../studio/knlFormat';
import { MachineScreenPanel } from './MachineScreenPanel';
import {
  checkBuildAgainstFile, compareToManifest, missingFromCatalog, parseBuild, parseCatalog, parseManifest,
  type ManifestComparison,
} from '../studio/hundekraft';

import { devicePlanKey, studyDirectoryName, type DesktopSection, type FirmwareSource } from '../editor/workspaceFlow';

import { classifyResource } from '../editor/resourceReport';

interface DesktopPanelProps {
  section: DesktopSection;
  onNavigate: (section: 'appareil' | 'ecran' | 'plugins' | 'source' | 'study' | 'control') => void;
  onSourceChange: (source: FirmwareSource | null) => void;
}

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

const card = 'rounded-2xl border border-zinc-800 bg-zinc-900/60 backdrop-blur p-5';
const label = 'text-[11px] uppercase tracking-widest text-zinc-500';
const value = 'text-sm text-zinc-100 font-mono';
const input = 'w-full rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:border-cyan-600 focus:outline-none';
const btnBase = 'inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-mono transition disabled:opacity-40 disabled:cursor-not-allowed';
const btn = cx(btnBase, 'border border-zinc-700 bg-zinc-800 text-zinc-100 hover:bg-zinc-700');
const btnPrimary = cx(btnBase, 'bg-cyan-500 text-zinc-950 hover:bg-cyan-400 font-semibold');
const btnGhost = cx(btnBase, 'border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:border-zinc-600');
const btnDanger = cx(btnBase, 'border border-red-900/70 bg-red-950/40 text-red-300 hover:bg-red-900/40');

const Pill: React.FC<{ tone: 'ok' | 'warn' | 'muted' | 'info'; children: React.ReactNode }> = ({ tone, children }) => {
  const tones: Record<string, string> = {
    ok: 'border-emerald-800/70 bg-emerald-950/50 text-emerald-300',
    warn: 'border-amber-800/70 bg-amber-950/40 text-amber-300',
    muted: 'border-zinc-800 bg-zinc-900 text-zinc-400',
    info: 'border-cyan-800/70 bg-cyan-950/40 text-cyan-300',
  };
  return <span className={cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-mono', tones[tone])}>{children}</span>;
};

const Section: React.FC<{ title: string; hint?: string; action?: React.ReactNode; children?: React.ReactNode }> = ({ title, hint, action, children }) => (
  <section className={card}>
    <div className="flex items-start justify-between gap-3">
      <div>
        <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
        {hint && <p className="mt-1 text-xs leading-relaxed text-zinc-500">{hint}</p>}
      </div>
      {action}
    </div>
    {children && <div className="mt-4">{children}</div>}
  </section>
);

const Stat: React.FC<{ title: string; detail: string; mono?: string }> = ({ title, detail, mono }) => (
  <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-4 py-3">
    <p className={label}>{title}</p>
    <p className="mt-1 text-lg font-semibold text-zinc-100">{detail}</p>
    {mono && <p className="mt-0.5 truncate text-[11px] font-mono text-zinc-500" title={mono}>{mono}</p>}
  </div>
);

export const DesktopPanel: React.FC<DesktopPanelProps> = ({ section, onNavigate, onSourceChange }) => {
  const api = desktopApi();
  const [sourcePath, setSourcePath] = useState('');
  const [studyFilter, setStudyFilter] = useState('');
  const [studyQuery, setStudyQuery] = useState('');
  const [inspection, setInspection] = useState<string | null>(null);
  const [info, setInfo] = useState<DesktopInfo | null>(null);
  const [listing, setListing] = useState<WorkspaceListing | null>(null);
  const [scan, setScan] = useState<DeviceScan | null>(null);
  const [volumeId, setVolumeId] = useState('');
  const [state, setState] = useState<DeviceState | null>(null);
  const [page, setPage] = useState(DEFAULT_DISCOVERY_PAGE);
  const [candidates, setCandidates] = useState<DiscoverResult | null>(null);
  const [fetched, setFetched] = useState<FetchResult | null>(null);
  const [studyName, setStudyName] = useState('etude');
  const [study, setStudy] = useState('');
  const [tree, setTree] = useState<StudyTree | null>(null);
  const [output, setOutput] = useState('essai.op1');
  const [selectedPlugins, setSelectedPlugins] = useState<string[]>([]);
  const [planned, setPlanned] = useState<{result: SendPlanResult; key: string} | null>(null);
  const [allowReplace, setAllowReplace] = useState(false);
  const [pushTarget, setPushTarget] = useState('');
  const [pushed, setPushed] = useState<PushFirmwareResult | null>(null);
  const [corpus, setCorpus] = useState<Corpus | null>(null);
  const [diffA, setDiffA] = useState('');
  const [diffB, setDiffB] = useState('');
  const [diff, setDiff] = useState<DiffResult | null>(null);
  const [core, setCore] = useState<CoreIdentity | null>(null);
  const [workshop, setWorkshop] = useState<WorkshopOpen | null>(null);
  const [hfFirmware, setHfFirmware] = useState('');
  const [hfResult, setHfResult] = useState<ManifestComparison | null>(null);
  const [hfError, setHfError] = useState('');
  const [builds, setBuilds] = useState<WorkshopBuilds | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState('');
  const [corpusError, setCorpusError] = useState('');
  const [rebuild, setRebuild] = useState<{name: string; sha256:string; size:number; crc32:string} | null>(null);
  const [showLog, setShowLog] = useState(false);

  const say = useCallback((line: string) => setLog(prev => [line, ...prev].slice(0, 60)), []);
  const volume = scan?.volumes.find(item => item.id === volumeId) ?? scan?.volumes[0] ?? null;

  const run = async (name: string, action: () => Promise<void>) => {
    setBusy(name); setFailure('');
    try { await action(); } catch (error) {
      const message = `${name} : ${(error as Error).message}`; setFailure(message); say(message);
    } finally { setBusy(null); }
  };

  const refresh = useCallback(async () => {
    if (!api) return;
    try {
      const [nextInfo, nextListing] = await Promise.all([api.info(), api.listWorkspace()]);
      setInfo(nextInfo);
      setListing(nextListing);
      setStudy(current => current || nextListing.study[0] || '');
    } catch (error) {
      say((error as Error).message);
    }
  }, [api, say]);

  const findDevice = useCallback(async () => {
    if (!api) return;
    const result = await api.scanDevices();
    setScan(result);
    setVolumeId(result.volumes[0]?.id ?? '');
    say(`appareil : ${result.volumes.length} volume(s) reconnu(s) sur ${result.scanned} scanné(s)`);
    return result;
  }, [api, say]);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    if (!api) return;
    let alive = true;
    api.hundekraftBuilds()
      .then(result => { if (alive) setBuilds(result); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [api, listing]);

  useEffect(() => {
    if (!api) return;
    const preset = api.defaultWorkshopDir;
    if (!preset) return;
    let alive = true;
    api.hundekraftOpen(preset)
      .then(opened => { if (alive && opened && !opened.canceled) setWorkshop(opened); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [api, api?.defaultWorkshopDir]);

  useEffect(() => {
    if (!api) return;
    let alive = true;
    api.firmwareCorpus()
      .then(result => {
        if (!alive) return;
        setCorpus(result); setCorpusError('');
        setDiffA(current => current || result.items[0]?.path || '');
        setDiffB(current => current || result.items[1]?.path || '');
        setHfFirmware(current => current || result.items[0]?.path || '');
      })
      .catch(error => { if (alive) setCorpusError(String(error.message || error)); });
    return () => { alive = false; };
  }, [api, listing]);
  useEffect(() => {
    if (api && !scan && (section === 'appareil' || section === 'plugins')) void findDevice().catch(() => undefined);
  }, [api, scan, findDevice, section]);

  useEffect(() => {
    if (!api || !volume) { setState(null); return; }
    let alive = true;
    api.deviceState(volume.id)
      .then(result => { if (alive) setState(result); })
      .catch(error => { if (alive) say(`état : ${(error as Error).message}`); });
    return () => { alive = false; };
  }, [api, volume, say]);

  useEffect(() => {
    if (!api || !study) { setTree(null); return; }
    let alive = true;
    api.studyTree(study)
      .then(result => { if (alive) setTree(result); })
      .catch(error => { if (alive) say((error as Error).message); });
    return () => { alive = false; };
  }, [api, study, say]);

  const choices = (corpus?.items ?? []).filter(item => /\.op1$/i.test(item.name));
  const sourceItem = choices.find(item => item.path === sourcePath);
  const sourceValid = sourceItem?.crc32_valid === true && sourceItem.valid === true && sourceItem.code === 0 && /^[a-f0-9]{64}$/i.test(sourceItem.sha256);
  useEffect(() => {
    setCore(null); setInspection(null);
  }, [sourceItem?.path,sourceItem?.sha256]);
  useEffect(() => {
    onSourceChange(sourceItem?.sha256 ? {
      name: sourceItem.name, bytes: sourceItem.bytes, sha256: sourceItem.sha256,
      crc32Valid: sourceItem.crc32_valid ?? null, origin: 'desktop',
    } : null);
  }, [sourceItem, onSourceChange]);
  const planContext = devicePlanKey(state?.root ?? null, selectedPlugins, allowReplace, listing?.plugins ?? [])
    + JSON.stringify([volumeId, state?.scannedAt ?? null, state?.plugins ?? []]);
  useEffect(() => { setPlanned(null); }, [planContext]);
  const plan = planned?.key === planContext ? planned.result : null;
  const currentDevice = !!state && state.root === volume?.root;
  const canSend = busy === null && currentDevice && !!state?.canSendPlugins && !!plan
    && plan.plan.refused.length === 0 && plan.plan.add.length + plan.plan.replace.length > 0;
  const visibleStudyEntries = (tree?.study === study ? tree.entries : []).filter(entry => {
    const kind = /\.(?:knl|opmod|op1p)$/i.test(entry.path) ? 'plugin' : classifyResource({name:entry.path,size:entry.bytes,type:'file',mode:'0o600'});
    return (!studyFilter || kind === studyFilter) && entry.path.toLowerCase().includes(studyQuery.trim().toLowerCase());
  });

  if (section === 'idle') return null;
  if (!api) {
    return (
      <section className={card}>
        <h2 className="text-lg font-semibold text-amber-300">Atelier local — application de bureau requise</h2>
        <p className="mt-2 text-xs leading-relaxed text-zinc-400">
          Lire l’appareil, déposer un firmware ou envoyer un plugin écrit sur le disque : ces actions
          n’existent que dans l’application Electron (<span className="font-mono">npm run desktop</span>).
          Le reste de l’atelier fonctionne ici, en lecture seule.
        </p>
      </section>
    );
  }

  const usedPercent = state?.space && state.space.total > 0
    ? Math.min(100, Math.round(((state.space.total - state.space.free) / state.space.total) * 100))
    : null;
  const depositOptions = [
    ...(listing?.firmware ?? []).map(file => ({ path: `firmware/${file.name}`, name: file.name, bytes: file.bytes, note: '' })),
    ...(listing?.built ?? []).map(file => ({ path: file.path, name: file.name, bytes: file.bytes, note: 'reconstruit' })),
  ];

  return (
    <div className="space-y-5">
      {busy && <p role="status" className="rounded-lg border border-cyan-900 bg-cyan-950/30 p-3 text-xs text-cyan-300">En cours : {busy}…</p>}
      {failure && <div role="alert" className="rounded-lg border border-red-900 bg-red-950/30 p-3 text-sm text-red-200 break-words">{failure}</div>}
      {(section === 'appareil' || section === 'plugins' || section === 'ecran') && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-2">
        <p className="text-sm text-zinc-200">Connexion / appareil · outils avancés</p>
        <div className="flex flex-wrap items-center gap-2 px-2">
          {state ? <Pill tone="ok">● {state.label}</Pill> : <Pill tone="muted">○ aucun appareil</Pill>}
          {state?.layout === 'user' && <Pill tone="info">disk mode</Pill>}
          {state?.layout === 'firmware' && <Pill tone="info">arbre firmware</Pill>}
          {state?.canSendPlugins && <Pill tone="ok">plugins joignables</Pill>}
          {state?.space && <Pill tone="muted">{humanBytes(state.space.free)} libres</Pill>}
          <Pill tone={info?.python ? 'muted' : 'warn'}>{info?.python ? 'Python prêt' : 'Python absent'}</Pill>
          <button className={btnGhost} disabled={busy !== null} onClick={() => void run('actualisation', async () => {
            await refresh();
            await findDevice();
          })}>{busy === 'actualisation' ? '…' : 'actualiser'}</button>
        </div>
      </div>}

      {section === 'appareil' && (
        <div className="space-y-4">
          {!scan && <Section title="Recherche de l’appareil" hint="Branchez l’OP-1 en disk mode." />}
          {scan && scan.volumes.length === 0 && (
            <Section
              title="Aucun appareil reconnu"
              hint={`${scan.scanned} volume(s) inspecté(s). Branchez l’OP-1 en disk mode — il montre alors album/ drum/ synth/ tape/ — puis actualisez.`}
            />
          )}
          {scan && scan.volumes.length > 1 && (
            <div className="flex items-center gap-2">
              <span className={label}>volume</span>
              <select className={cx(input, 'max-w-sm')} value={volume?.id ?? ''} onChange={event => { setVolumeId(event.target.value); setState(null); setPlanned(null); }}>
                {scan.volumes.map(item => <option key={item.id} value={item.id}>{item.label} — {item.root}</option>)}
              </select>
            </div>
          )}

          {state && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Stat title="volume" detail={state.root} mono={state.layout === 'user' ? 'partition utilisateur (disk mode)' : 'arbre firmware'} />
                <Stat title="fichiers" detail={String(state.totals.files)} mono={`${state.totals.folders} dossier(s)`} />
                <Stat title="occupation" detail={humanBytes(state.totals.bytes)} mono={state.space ? `${humanBytes(state.space.free)} libres` : 'espace inconnu'} />
                <Stat title="écriture" detail={state.writable ? 'possible' : 'protégée'} mono={state.plugins.length ? `${state.plugins.length} plugin(s)` : 'aucun plugin'} />
              </div>

              {usedPercent !== null && (
                <div className={card}>
                  <div className="flex items-center justify-between">
                    <p className={label}>espace de l’appareil</p>
                    <p className="text-xs font-mono text-zinc-400">{usedPercent}% utilisé</p>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-800">
                    <div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400" style={{ width: `${usedPercent}%` }} />
                  </div>
                  <div className="mt-1 flex justify-between text-[11px] font-mono text-zinc-500">
                    <span>{humanBytes(state.totals.bytes)} de contenu</span>
                    <span>{state.space ? humanBytes(state.space.free) + ' libres' : '—'}</span>
                  </div>
                </div>
              )}

              <Section title="Contenu de l’appareil" hint="Relevé en lecture seule, dossier par dossier.">
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {state.folders.map(folder => (
                    <div key={folder.name} className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
                      <p className="text-xs font-semibold text-zinc-200">{folder.name}/</p>
                      <p className="mt-1 text-[11px] font-mono text-zinc-500">{folder.files} fichier(s) · {humanBytes(folder.bytes)}</p>
                    </div>
                  ))}
                  {state.folders.length === 0 && <p className="text-xs text-zinc-500">aucun dossier utilisateur</p>}
                </div>
                {state.newest.length > 0 && (
                  <div className="mt-4">
                    <p className={label}>fichiers les plus récents</p>
                    <ul className="mt-2 divide-y divide-zinc-800/70">
                      {state.newest.slice(0, 6).map(file => (
                        <li key={file.path} className="flex items-center gap-3 py-1.5 text-[11px] font-mono">
                          <span className="flex-1 truncate text-zinc-300" title={file.path}>{file.path}</span>
                          <span className="text-zinc-500">{humanBytes(file.bytes)}</span>
                          <span className="text-zinc-600">{file.modified.slice(0, 10)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Section>

              <Section
                title="Charger un firmware sur l’appareil"
                hint="Le fichier est copié à la racine du volume, relu et comparé par SHA-256. L’installation reste au menu de démarrage de l’OP-1."
              >
                <div className="flex flex-wrap items-center gap-2">
                  <select className={cx(input, 'max-w-md')} value={pushTarget} onChange={event => setPushTarget(event.target.value)}>
                    <option value="">— choisir un .op1 —</option>
                    {depositOptions.map(option => (
                      <option key={option.path} value={option.path}>
                        {option.name} · {humanBytes(option.bytes)}{option.note ? ` (${option.note})` : ''}
                      </option>
                    ))}
                  </select>
                  <button className={btnPrimary} disabled={busy !== null || !pushTarget || !volume} onClick={() => void run('dépôt', async () => {
                    if (!volume || !window.confirm('Copier ce firmware sur le volume sélectionné ? Ne pas installer sans qualification.')) return;
                    const result = await api.pushFirmware(volume.id, pushTarget);
                    setPushed(result);
                    say(`déposé : ${result.name} · ${humanBytes(result.bytes)} · ${result.sha256.slice(0, 16)}…`);
                    setState(await api.deviceState(volume.id));
                  })}>déposer sur l’appareil</button>
                </div>
                {pushed && (
                  <div className="mt-3 rounded-xl border border-emerald-900/60 bg-emerald-950/20 p-3">
                    <p className="text-xs font-mono text-emerald-300">{pushed.name} · {humanBytes(pushed.bytes)} · SHA-256 {pushed.sha256.slice(0, 16)}… vérifié</p>
                    <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-zinc-400">
                      {pushed.steps.map((step, index) => <li key={index}>• {step}</li>)}
                    </ul>
                  </div>
                )}
              </Section>

              {!state.canSendPlugins && (
                <Section title="Plugins et disk mode" hint="Mesuré sur un OP-1 branché : le disk mode n’expose que album/, drum/, synth/ et tape/.">
                  <p className="text-xs leading-relaxed text-zinc-400">
                    Le firmware lit ses plugins dans <span className="font-mono text-zinc-200">/yaffs2/plugins</span> et
                    <span className="font-mono text-zinc-200"> /yaffs2/content</span> : deux dossiers internes que ce montage
                    ne montre pas. Un <span className="font-mono">.knl</span> copié ici ne serait donc jamais chargé.
                    Pour Hundekraft, utilisez la mise à jour USB MIDI du workshop officiel. L’envoi SysEx n’est pas raccordé à cet atelier. Pour la copie disque, il faut un firmware qui
                    expose l’arbre <span className="font-mono">content/</span>.
                  </p>
                </Section>
              )}
            </>
          )}
        </div>
      )}

      {section === 'ecran' && <MachineScreenPanel />}

      {section === 'source' && (
        <div className="space-y-4">
          <Section title="Firmware du dossier de travail" hint="Importez votre fichier .op1 ou choisissez une copie existante. L’original n’est jamais modifié.">
            <label className="block">
              <span className={label}>Firmware source</span>
              <select aria-label="Firmware source du bureau" className={cx(input,'mt-1')} value={sourcePath} disabled={busy !== null} onChange={event => {
                setSourcePath(event.target.value); setInspection(null); setCore(null); setHfFirmware(event.target.value); setHfResult(null);
              }}>
                <option value="">— choisir une copie —</option>
                {choices.map(item => <option key={item.path} value={item.path}>{item.name} · {humanBytes(item.bytes)}</option>)}
              </select>
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className={btnPrimary} disabled={busy !== null || !api.importFirmware} onClick={() => void run('import firmware', async () => {
                if (!api.importFirmware) return;
                const result = await api.importFirmware();
                if (!result) { say('Import annulé.'); return; }
                await refresh();
                const next = await api.firmwareCorpus();
                setCorpus(next); setCorpusError('');
                if (!next.items.some(item => item.path === result.path && item.sha256 === result.sha256))
                  throw new Error('Copie importée mais absente du corpus : actualisez.');
                setSourcePath(result.path); setHfFirmware(result.path); setHfResult(null);
                say(result.already ? 'Copie déjà présente, identique.' : `Import vérifié : ${result.name}`);
              })}>Importer un .op1…</button>
              <button className={btn} disabled={busy !== null} onClick={() => void run('corpus', async () => {
                await refresh(); const next = await api.firmwareCorpus(); setCorpus(next); setCorpusError(''); say(`corpus : ${next.total} firmware(s)`);
              })}>Actualiser le corpus</button>
            </div>
            {!api.importFirmware && <p className="mt-2 text-xs text-amber-300">Mettez à jour l’application de bureau pour utiliser l’import direct.</p>}
            {corpusError && <p role="alert" className="mt-2 text-xs text-red-300">Corpus : {corpusError}</p>}
            <p className="mt-2 text-xs text-zinc-400 break-all">Copies locales : {listing ? listing.root + '/firmware' : 'dossier firmware de l’atelier'} · aucune transmission réseau.</p>
            {sourceItem && <div className="mt-3 space-y-3 rounded-lg border border-zinc-800 p-3">
              <p className="text-sm text-zinc-200 break-all">{sourceItem.name} · {humanBytes(sourceItem.bytes)}</p>
              <p className="text-xs font-mono break-all">SHA-256 : {sourceItem.sha256}</p>
              <p className={cx('text-xs',sourceValid ? 'text-emerald-300' : 'text-amber-300')}>{sourceValid ? 'Structure et CRC32 conformes' : 'Archive non qualifiée : extraction désactivée'} · {sourceItem.member_count ?? '—'} membres</p>
              {sourceItem.error && <p role="alert" className="text-xs text-red-300 break-words">{sourceItem.error}</p>}
              <div className="flex flex-wrap gap-2">
                <button className={btn} disabled={busy !== null} onClick={() => void run('inspection', async () => {
                  const result = await api.inspectArchive(sourceItem.path);
                  try {
                    const report = JSON.parse(result.stdout);
                    const match = report.sha256 === sourceItem.sha256 && report.size === sourceItem.bytes;
                    const valid = result.code === 0 && report.schema === 1 && report.format === 'op1-container'
                      && report.valid === true && report.crc32_valid === true && Array.isArray(report.errors) && report.errors.length === 0
                      && Number.isInteger(report.member_count);
                    const message = !match ? 'Le fichier a changé : actualisez le corpus.' : valid
                      ? `Structure déclarée conforme · SHA-256 concordant · ${report.member_count} membres`
                      : 'Rapport non valide : ' + (Array.isArray(report.errors) ? report.errors.join(' · ') : 'structure non vérifiée');
                    setInspection(message); say(message);
                  } catch { setInspection('Rapport d’inspection illisible ou incomplet.'); throw new Error('Rapport d’inspection illisible ou incomplet.'); }
                })}>Inspecter la copie</button>
                <button className={btn} disabled={busy !== null} onClick={() => void run('identité', async () => {
                  const identity = await api.firmwareCore(sourceItem.path); setCore(identity); say(`core : ${identity.known ?? identity.sha256.slice(0,16)}`);
                })}>Identifier le core</button>
              </div>
              {inspection && <p role="status" className="text-xs text-zinc-300">{inspection}</p>}
              <label className="block"><span className={label}>Nom du nouveau dossier d’étude</span>
                <input aria-label="Nom de l’étude" className={cx(input,'mt-1')} value={studyName} disabled={busy !== null} onChange={event => setStudyName(event.target.value)} />
              </label>
              <button className={btnPrimary} disabled={busy !== null || !studyName.trim() || !sourceValid} onClick={() => void run('extraction', async () => {
                const target = studyDirectoryName(studyName, sourceItem.name);
                const result = await api.unpackArchive(sourceItem.path, target, sourceItem.sha256);
                say(`extraction : ${summarizeRun(result)}`);
                if (result.code !== 0) throw new Error(summarizeRun(result));
                await refresh();
                setStudy(target); setTree(null); onNavigate('study');
              })}>Extraire une copie d’étude</button>
              <p className="text-xs text-zinc-500">Le backend vérifie avant extraction. Pas de modification de la source, pas de flash.</p>
            </div>}
            {core && (
              <div className="mt-3 rounded-xl border border-cyan-900/60 bg-cyan-950/20 p-3 text-[11px] font-mono">
                <p className="text-cyan-200">{core.file} · {core.core} · {humanBytes(core.bytes)}</p>
                <p className="mt-0.5 break-all text-zinc-400">SHA-256 {core.sha256}</p>
                <p className={core.known ? 'mt-0.5 text-emerald-300' : 'mt-0.5 text-amber-300'}>
                  {core.known ?? 'core non répertorié'}
                </p>
              </div>
            )}
          </Section>
          <details className="rounded-xl border border-zinc-800 p-3">
            <summary className="cursor-pointer text-sm text-zinc-300">Récupération manuelle de firmware</summary>
            <div className="mt-3">
          <Section title="Récupérer un firmware" hint="La page officielle est analysée ; aucun téléchargement sans clic.">
            <div className="flex flex-wrap gap-2">
              <input className={cx(input, 'flex-1 min-w-[18rem]')} value={page} onChange={event => setPage(event.target.value)} />
              <button className={btn} disabled={busy !== null} onClick={() => void run('découverte', async () => {
                const result = await api.discoverFirmware(page);
                setCandidates(result);
                say(`découverte : ${result.candidates.length} lien(s)`);
              })}>analyser</button>
            </div>
            {candidates && (
              <ul className="mt-3 divide-y divide-zinc-800/70">
                {candidates.candidates.map(candidate => (
                  <li key={candidate.url} className="flex flex-wrap items-center gap-2 py-2 text-xs font-mono">
                    <span className="flex-1 truncate text-zinc-300" title={candidate.url}>{candidate.name}</span>
                    <button className={btn} disabled={busy !== null} onClick={() => void run('téléchargement', async () => {
                      const result = await api.fetchFirmware(candidate.url);
                      setFetched(result);
                      say(`récupéré : ${result.name} · ${humanBytes(result.bytes)}`);
                      await refresh();
                    })}>récupérer</button>
                  </li>
                ))}
                {candidates.candidates.length === 0 && <li className="py-2 text-xs text-zinc-500">aucun lien exploitable</li>}
              </ul>
            )}
            {fetched && <p className="mt-2 break-all text-[11px] font-mono text-emerald-400">{fetched.name} — {humanBytes(fetched.bytes)} — SHA-256 {fetched.sha256}</p>}
          </Section>

            </div>
          </details>
        </div>
      )}

      {section === 'plugins' && (
        <div className="space-y-4">
          <Section title="Plugins prêts" hint="Importés depuis votre disque, ils restent dans l’espace de travail jusqu’à l’envoi.">
            <div className="flex flex-wrap gap-2">
              <button className={btn} disabled={busy !== null} onClick={() => void run('import', async () => {
                const result = await api.importPlugins();
                say(result.imported.length ? `${result.imported.length} plugin(s) importés` : 'aucun fichier choisi');
                await refresh();
              })}>importer des .knl</button>
              {state && <Pill tone={state.canSendPlugins ? 'ok' : 'warn'}>{state.canSendPlugins ? 'envoi possible' : 'envoi indisponible'}</Pill>}
            </div>
            <ul className="mt-3 divide-y divide-zinc-800/70">
              {(listing?.plugins ?? []).map(file => (
                <li key={file.name} className="flex items-center gap-2 py-2 text-xs font-mono">
                  <input type="checkbox" className="accent-cyan-500" checked={selectedPlugins.includes(file.name)}
                    disabled={busy !== null} onChange={event => setSelectedPlugins(previous => event.target.checked
                      ? [...previous, file.name]
                      : previous.filter(name => name !== file.name))} />
                  <span className="flex-1 truncate text-zinc-300">{file.name}</span>
                  {file.kind && (
                    <span className={cx('rounded border px-1.5 py-0.5 text-[10px]',
                      file.kind === 'kennel' ? 'border-cyan-800/60 text-cyan-300'
                        : file.kind === 'opmod' ? 'border-amber-800/60 text-amber-300'
                          : file.kind === 'inconnu' ? 'border-red-900/60 text-red-300'
                            : 'border-zinc-700 text-zinc-400')}>
                      {file.kind}
                    </span>
                  )}
                  <span className="text-zinc-500">{humanBytes(file.bytes)}</span>
                </li>
              ))}
              {(listing?.plugins ?? []).length === 0 && <li className="py-2 text-xs text-zinc-500">aucun plugin importé</li>}
            </ul>
          </Section>

          {state?.canSendPlugins ? (
            <Section title="Envoyer sur l’appareil" hint="Plan relu, écriture atomique, SHA-256 vérifié, remplacement sous confirmation.">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                  <input type="checkbox" className="accent-red-500" checked={allowReplace} disabled={busy !== null} onChange={event => setAllowReplace(event.target.checked)} />
                  autoriser le remplacement
                </label>
                <button className={btn} disabled={busy !== null || selectedPlugins.length === 0 || !currentDevice} onClick={() => void run('plan', async () => {
                  const result = await api.planSend(state.root, selectedPlugins, { allowReplace });
                  setPlanned({result, key: planContext});
                  say(`plan : ${result.summary}`);
                })}>préparer l’envoi</button>
                <button className={btnPrimary} disabled={!canSend} onClick={() => void run('envoi', async () => {
                  if (!canSend || !plan || !window.confirm("Envoyer les plugins listés dans ce plan sur l’appareil ?")) return;
                  const result = await api.sendPlugins(state.root, selectedPlugins, { allowReplace });
                  say(`envoi : ${result.summary}`);
                  setSelectedPlugins([]);
                  setPlanned(null);
                  setState(await api.deviceState(state.root));
                })}>envoyer</button>
              </div>
              {plan && (
                <div className="mt-3 space-y-0.5 text-[11px] font-mono">
                  {plan.plan.add.map(item => <p key={`a-${item.name}`} className="text-emerald-400">+ {item.name}</p>)}
                  {plan.plan.replace.map(item => <p key={`r-${item.name}`} className="text-amber-300">~ {item.name}</p>)}
                  {plan.plan.skip.map(item => <p key={`s-${item.name}`} className="text-zinc-500">= {item.name} — {item.reason}</p>)}
                  {plan.plan.refused.map(item => <p key={`x-${item.name}`} className="text-red-400">✗ {item.name || 'envoi'} — {item.reason}</p>)}
                </div>
              )}
            </Section>
          ) : (
            <Section title="Envoi impossible en disk mode" hint="Ce n’est pas un réglage à trouver : le montage n’expose pas le dossier des plugins.">
              <p className="text-xs leading-relaxed text-zinc-400">
                L’OP-1 en disk mode ne montre que <span className="font-mono text-zinc-200">album/ drum/ synth/ tape/</span>.
                Les plugins vivent dans <span className="font-mono text-zinc-200">/yaffs2/plugins</span>, hors de cette vue.
                Deux chemins existent : le protocole USB MIDI (SysEx) du workshop Hundekraft, ou un firmware dont
                l’arbre <span className="font-mono text-zinc-200">content/</span> est exposé. Tant que l’un des deux n’est
                pas en place, l’atelier refuse d’écrire un fichier qui ne serait jamais lu.
              </p>
            </Section>
          )}
        </div>
      )}

      {section === 'study' && (
        <div className="space-y-4">
          <Section title="Modifier une étude" hint="Un dossier extrait : remplacer un son, une image d’écran, un .knl dans content/, ou supprimer ce qui ne doit pas partir.">
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Étude locale" disabled={busy !== null} className={cx(input, 'max-w-xs')} value={study} onChange={event => { setStudy(event.target.value); setTree(null); }}>
                <option value="">— choisir une étude —</option>
                {(listing?.study ?? []).map(name => <option key={name} value={name}>{name}</option>)}
              </select>
              <button className={btnGhost} disabled={busy !== null || !study} onClick={() => void run('arbre', async () => {
                const result = await api.studyTree(study);
                setTree(result);
                say(`étude ${result.study} : ${result.entries.length} fichier(s)`);
              })}>lister</button>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className="text-xs text-zinc-400">Type de ressource
                <select aria-label="Type de ressource de l’étude" className={input} value={studyFilter} onChange={event => setStudyFilter(event.target.value)}>
                  <option value="">Toutes</option><option value="plugin">Plugins</option><option value="svg">Graphismes SVG</option><option value="audio">Audio / presets</option><option value="sqlite">Bases SQLite</option><option value="ldr">Code LDR</option><option value="other">Autres</option>
                </select>
              </label>
              <label className="text-xs text-zinc-400">Filtrer les chemins
                <input aria-label="Filtrer les fichiers de l’étude" value={studyQuery} className={input} onChange={event => setStudyQuery(event.target.value)} />
              </label>
            </div>
            {tree?.study === study && <p className="mt-2 text-xs text-zinc-400">{visibleStudyEntries.length} / {tree.entries.length} fichiers{tree.truncated ? ' (inventaire tronqué)' : ''}</p>}
            {tree?.study === study && (
              <ul className="mt-3 max-h-80 divide-y divide-zinc-800/70 overflow-auto">
                {visibleStudyEntries.map(entry => (
                  <li key={entry.path} className="flex items-center gap-2 py-1.5 text-[11px] font-mono">
                    <span className="flex-1 truncate text-zinc-400" title={entry.path}>{entry.path}</span>
                    <span className="text-zinc-600">{humanBytes(entry.bytes)}</span>
                    {entry.path.split('/').some(part => /^(?:te-boot\.ldr|otp(?:[._-].*)?)$/i.test(part)) ? <Pill tone="warn">Protégé</Pill> : <>
                    <button className={btnGhost} disabled={busy !== null} onClick={() => void run('remplacement', async () => {
                      const result = await api.replaceStudyFile(study, entry.path);
                      say(result.replaced ? `remplacé ${result.replaced}` : 'aucun fichier choisi');
                      if (result.replaced) setTree(await api.studyTree(study));
                    })}>remplacer</button>
                    <button className={btnDanger} disabled={busy !== null} onClick={() => void run('suppression', async () => {
                      if (!window.confirm('Supprimer ce fichier de la copie d’étude ?')) return;
                      const result = await api.deleteStudyFile(study, entry.path);
                      say(`supprimé ${result.removed}`);
                      setTree(await api.studyTree(study));
                    })}>suppr.</button></>}
                  </li>
                ))}
                {visibleStudyEntries.length === 0 && <li className="py-2 text-xs text-zinc-500">Aucun fichier correspondant</li>}
              </ul>
            )}
          </Section>

        </div>
      )}

      {section === 'control' && (
        <div className="space-y-4">
          <Section title="Reconstruire l’archive" hint="Les fichiers de l’étude sont recompressés en LZMA, le CRC32 recalculé et le résultat réinspectorisé.">
            <p className="mb-2 text-xs text-amber-300">Archive d’étude : structure recontrôlée, compatibilité matérielle non prouvée. Ne jamais écraser l’original ni installer sans qualification.</p>
            <label className="mb-3 block text-xs text-zinc-400">Étude à reconstruire
              <select aria-label="Étude à reconstruire" disabled={busy !== null} className={cx(input,'mt-1')} value={study} onChange={event => {setStudy(event.target.value);setTree(null);}}>
                <option value="">— choisir une étude —</option>{(listing?.study ?? []).map(name => <option key={name}>{name}</option>)}
              </select>
            </label>
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex-1 min-w-[14rem]">
                <span className={label}>nom de sortie</span>
                <input className={cx(input, 'mt-1')} aria-label="Nom de l’archive reconstruite" value={output} disabled={busy !== null} onChange={event => { setOutput(event.target.value); setRebuild(null); }} />
              </label>
              <button className={btnPrimary} disabled={busy !== null || !study || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,74}\.op1$/i.test(output) || output.includes('..')} onClick={() => void run('repack', async () => {
                setRebuild(null);
                const result = await api.repackArchive(study, output);
                if (result.code !== 0) throw new Error(summarizeRun(result));
                const report = JSON.parse(result.stdout);
                if (!/^[a-f0-9]{64}$/i.test(report.sha256) || !Number.isInteger(report.size) || !/^[a-f0-9]{8}$/i.test(report.crc32))
                  throw new Error('Rapport de reconstruction illisible.');
                const checked = await api.inspectArchive(`study/${output}`);
                const inspection = JSON.parse(checked.stdout);
                if (checked.code !== 0 || inspection.schema !== 1 || inspection.format !== 'op1-container'
                    || inspection.valid !== true || inspection.crc32_valid !== true
                    || inspection.sha256 !== report.sha256 || inspection.size !== report.size
                    || String(inspection.stored_crc32).toUpperCase() !== report.crc32.toUpperCase())
                  throw new Error('Archive produite mais relecture non conforme : ne pas installer.');
                setRebuild({name:output, sha256:report.sha256, size:report.size, crc32:report.crc32});
                say(`Reconstruction relue : ${output}`);
                await refresh();
              })}>reconstruire</button>
            </div>
            <p className="mt-2 text-xs text-zinc-500">Nom unique, extension .op1, lettres/chiffres et tirets uniquement (points simples autorisés).</p>
            {rebuild && <div role="status" className="mt-3 rounded-lg border border-emerald-900 bg-emerald-950/20 p-3 text-xs text-emerald-200 break-all">
              Archive relue : {rebuild.name} · {humanBytes(rebuild.size)} · CRC32 {rebuild.crc32}<br/>SHA-256 : {rebuild.sha256}<br/>Structure vérifiée, pas de qualification matérielle.
            </div>}
          </Section>
          <Section title="Comparer deux firmwares" hint="Différence réelle des fichiers de deux copies locales.">
            <div className="mt-4 flex flex-wrap items-end gap-2">
              <label className="min-w-[11rem] flex-1">
                <span className={label}>version A</span>
                <select className={cx(input, 'mt-1')} value={diffA} onChange={event => setDiffA(event.target.value)}>
                  <option value="">—</option>
                  {(corpus?.items ?? []).map(item => <option key={item.path} value={item.path}>{item.name}</option>)}
                </select>
              </label>
              <label className="min-w-[11rem] flex-1">
                <span className={label}>version B</span>
                <select className={cx(input, 'mt-1')} value={diffB} onChange={event => setDiffB(event.target.value)}>
                  <option value="">—</option>
                  {(corpus?.items ?? []).map(item => <option key={item.path} value={item.path}>{item.name}</option>)}
                </select>
              </label>
              <button className={btnPrimary} disabled={busy !== null || !diffA || !diffB || diffA === diffB} onClick={() => void run('comparaison', async () => {
                const result = await api.firmwareDiff(diffA, diffB);
                setDiff(result);
                say(`comparaison ${result.left} → ${result.right} : ${result.counts.changed} modifié(s), ${result.counts.added} ajouté(s), ${result.counts.removed} retiré(s)`);
              })}>comparer</button>
            </div>

            {diff && (
              <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-[11px] font-mono">
                <p className="text-zinc-200">
                  {diff.left} → {diff.right} · {diff.counts.added} ajouté(s) · {diff.counts.removed} retiré(s) ·{' '}
                  {diff.counts.changed} modifié(s) · {diff.counts.unchanged} identique(s)
                </p>
                <div className="mt-2 max-h-48 space-y-0.5 overflow-auto">
                  {diff.sample.added.map(path => <p key={`a-${path}`} className="text-emerald-400">+ {path}</p>)}
                  {diff.sample.removed.map(path => <p key={`r-${path}`} className="text-red-400">− {path}</p>)}
                  {diff.sample.changed.map(path => <p key={`c-${path}`} className="text-amber-300">~ {path}</p>)}
                  {diff.counts.added + diff.counts.removed + diff.counts.changed === 0 && (
                    <p className="text-zinc-500">contenu identique fichier par fichier</p>
                  )}
                </div>
                <p className="mt-2 text-zinc-600">extractions conservées dans {diff.folder}</p>
              </div>
            )}

          </Section>
          <details className="rounded-xl border border-zinc-800 p-3"><summary className="text-sm cursor-pointer text-zinc-300">Vérification approfondie Hundekraft</summary><div className="mt-3">
          <Section
            title="Compatibilité Hundekraft"
            hint="Leur atelier se lit par catalog.json (schéma 1) et base/manifest.json : fichiers patchés, fichiers ajoutés, chacun avec son SHA-256. On vérifie un firmware contre ce manifest, sans rien écrire."
            action={(
              <button className={btnGhost} disabled={busy !== null} onClick={() => void run('atelier', async () => {
                const opened = await api.hundekraftOpen();
                if (!opened || opened.canceled) { say('aucun dossier choisi'); return; }
                setWorkshop(opened);
                setHfResult(null);
                setHfError('');
                say(`atelier Hundekraft : ${opened.dir}`);
              })}>ouvrir un atelier…</button>
            )}
          >
            {builds && builds.total > 0 && (
              <div className="mb-3 rounded-xl border border-cyan-900/50 bg-cyan-950/15 p-3">
                <p className={label}>build(s) hundekraft détecté(s)</p>
                <ul className="mt-2 space-y-2">
                  {builds.builds.map(build => {
                    const report = parseBuild(build.buildText);
                    const check = build.sha256
                      ? checkBuildAgainstFile(report, { bytes: build.bytes ?? 0, sha256: build.sha256 })
                      : { matches: false, reasons: ['firmware absent'] };
                    const plugins = report.config.synths.length + report.config.effects.length + report.config.utilities.length;
                    return (
                      <li key={build.firmware} className="text-[11px] font-mono">
                        <p className="text-zinc-200">
                          {build.firmware} · {report.product.name ?? 'Hundekraft'} {report.product.version ?? '?'} · config {report.configId ?? '—'}
                        </p>
                        <p className="text-zinc-500">
                          {plugins} plugin(s) · {report.presets.count ?? '—'} preset(s) · plafond {report.config.presetCap ?? '—'} ·
                          {' '}{report.release.compiler ?? 'compilateur ?'} · op1r {report.release.op1rCommit?.slice(0, 8) ?? '—'}
                        </p>
                        <p className={check.matches ? 'text-emerald-400' : 'text-amber-400'}>
                          {check.matches ? 'SHA-256 et taille conformes au build.json' : check.reasons.join(' · ')}
                        </p>
                        <p className="text-zinc-600">
                          entrée {report.inputSha256?.slice(0, 12) ?? '—'}… → sortie {report.outputSha256?.slice(0, 12) ?? '—'}…
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {!workshop && (
              <p className="text-xs leading-relaxed text-zinc-400">
                Choisissez le dossier qui contient <span className="font-mono text-zinc-200">catalog.json</span> et
                <span className="font-mono text-zinc-200"> base/manifest.json</span> (un clone du workshop Hundekraft).
                L’atelier lit ces deux fichiers, rien de plus.
              </p>
            )}

            {workshop && (() => {
              const catalog = parseCatalog(workshop.catalogText ?? '');
              const manifest = parseManifest(workshop.manifestText ?? '{}');
              const staged = (listing?.plugins ?? []).map(file => file.name);
              const missing = missingFromCatalog(catalog, staged);
              return (
                <div className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <Stat title="atelier" detail={workshop.variants?.length ? `${workshop.variants.length} variante(s)` : '—'} mono={workshop.dir} />
                    <Stat title="catalogue" detail={`schéma ${catalog.schema ?? '?'} · ${catalog.base ?? 'base ?'}`} mono={`${catalog.counts.synth ?? 0} synth · ${catalog.counts.fx ?? 0} fx · ${catalog.counts.util ?? 0} util · ${catalog.counts.op1r ?? 0} op1r`} />
                    <Stat title="manifest" detail={manifest.files.length ? `${manifest.files.length} fichier(s)` : 'absent'} mono={manifest.title ?? '—'} />
                    <Stat title="plugins du catalogue" detail={`${missing.length} absent(s)`} mono={`${staged.length} plugin(s) importé(s) ici`} />
                  </div>

                  {(catalog.issues.length > 0 || manifest.issues.length > 0) && (
                    <ul className="space-y-0.5 text-[11px] font-mono text-amber-300">
                      {catalog.issues.slice(0, 6).map(issue => <li key={`c-${issue}`}>catalogue : {issue}</li>)}
                      {manifest.issues.slice(0, 6).map(issue => <li key={`m-${issue}`}>manifest : {issue}</li>)}
                    </ul>
                  )}

                  <div className="flex flex-wrap items-end gap-2">
                    <label className="min-w-[13rem] flex-1">
                      <span className={label}>firmware à vérifier</span>
                      <select className={cx(input, 'mt-1')} value={hfFirmware} onChange={event => setHfFirmware(event.target.value)}>
                        <option value="">—</option>
                        {(corpus?.items ?? []).map(item => <option key={item.path} value={item.path}>{item.name}</option>)}
                      </select>
                    </label>
                    <button className={btnPrimary} disabled={busy !== null || !hfFirmware || !workshop.dir || !workshop.hasManifest} onClick={() => void run('vérification', async () => {
                      if (!workshop.dir) return;
                      try {
                        setHfError('');
                        const verified = await api.hundekraftVerify(workshop.dir, hfFirmware);
                        const comparison = compareToManifest(manifest, verified.members);
                        setHfResult(comparison);
                        say(`vérification ${verified.firmware} : ${comparison.summary}`);
                      } catch (error) {
                        setHfResult(null);
                        setHfError((error as Error).message);
                      }
                    })}>vérifier contre le manifest</button>
                  </div>

                  {hfError && <p className="text-[11px] font-mono text-red-400">{hfError}</p>}

                  {hfResult && (
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-[11px] font-mono">
                      <p className={hfResult.mismatch.length === 0 ? 'text-emerald-300' : 'text-amber-300'}>{hfResult.summary}</p>
                      <div className="mt-2 max-h-40 space-y-0.5 overflow-auto">
                        {hfResult.mismatch.slice(0, 12).map(item => (
                          <p key={item.path} className="text-zinc-400">
                            <span className="text-red-400">✗</span> {item.path}
                            <span className="text-zinc-600"> · attendu {item.expected.slice(0, 10)}… · {item.got ? `obtenu ${item.got.slice(0, 10)}…` : 'absent du firmware'}</span>
                          </p>
                        ))}
                        {hfResult.mismatch.length === 0 && <p className="text-zinc-500">ce firmware correspond au manifest Hundekraft</p>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </Section>

          </div></details>
          <Section title="Archives d’étude reconstruites" hint="Sorties locales, pas de validation matérielle.">
            <ul className="divide-y divide-zinc-800/70">
              {(listing?.built ?? []).map(file => (
                <li key={file.path} className="flex items-center gap-2 py-2 text-xs font-mono">
                  <span className="flex-1 truncate text-zinc-300">{file.name}</span>
                  <span className="text-zinc-500">{humanBytes(file.bytes)}</span>
                  <button className={btnGhost} disabled={busy !== null} onClick={() => { setPushTarget(file.path); onNavigate('appareil'); }}>Voir l’appareil…</button>
                </li>
              ))}
              {(listing?.built ?? []).length === 0 && <li className="py-2 text-xs text-zinc-500">aucune archive reconstruite</li>}
            </ul>
          </Section>
        </div>
      )}

      {!busy && log.length > 0 && <p role="status" className="rounded-lg border border-zinc-800 p-3 text-xs text-zinc-300 break-all">{busy ? 'En cours : ' + busy : log[0]}</p>}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40">
        <button
          onClick={() => setShowLog(open => !open)}
          className="flex w-full items-center justify-between px-4 py-2 text-xs text-zinc-500 transition hover:text-zinc-200 cursor-pointer"
        >
          <span>Journal · {log.length ? `${log.length} ligne(s)` : 'rien pour l’instant'}</span>
          <span>{showLog ? '▴' : '▾'}</span>
        </button>
        {showLog && (
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap border-t border-zinc-800 px-4 py-3 text-[11px] font-mono text-zinc-400">
{log.length ? log.join('\n') : 'rien pour l’instant'}
          </pre>
        )}
      </div>
    </div>
  );
};

export default DesktopPanel;
