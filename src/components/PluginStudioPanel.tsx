import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CANVAS_HEIGHT, CANVAS_WIDTH, ENCODER_COLORS, PANELS, SAFE_AREA, ScreenCanvas,
  canvasToCHeader, canvasToSvg, inkOutsideSafeArea,
} from '../studio/screenModel';
import { svgSubsetErrors, humanBytes, validateKnl, type KnlReport } from '../studio/knlFormat';
import { buildCommand, scaffoldFiles, symbolFor, validatePluginId, type PluginKind } from '../studio/pluginSpec';
import { DISPLAY_CATEGORIES, entryCategory, filterStudioFeed, feedFromCatalogue, feedStats, fetchFeed, type DisplayCategory, type FeedEntry } from '../studio/pluginFeed';
import { buildPreparationPlan, planHeadline } from '../studio/preparationPlan';
import type { FirmwareSource, FirmwareProfile } from '../editor/workspaceFlow';

export type StudioTab = 'library' | 'create' | 'screen' | 'verify' | 'prepare';
type Tool = 'pixel' | 'erase' | 'line' | 'rect' | 'fill';

const TABS: { id: StudioTab; label: string }[] = [
  { id: 'library', label: 'Bibliothèque' },
  { id: 'create', label: 'Créer' },
  { id: 'screen', label: 'Écran' },
  { id: 'verify', label: 'Vérifier un .knl' },
  { id: 'prepare', label: 'Préparer' },
];

const card = 'bg-zinc-900 border border-zinc-800 rounded-xl p-4';
const field = 'bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-sm font-mono text-zinc-100';
const btn = 'px-3 py-1.5 rounded border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-xs font-mono text-zinc-100';

interface Props { tab: StudioTab; source: FirmwareSource | null; profile: FirmwareProfile; onPrepare: () => void }
export const PluginStudioPanel: React.FC<Props> = ({ tab, source, profile, onPrepare }) => {
  const feed = useMemo(() => feedFromCatalogue(), []);
  const stats = useMemo(() => feedStats(feed), [feed]);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<DisplayCategory|''>('');
  const [channel, setChannel] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 24;
  useEffect(() => {
    setChannel(profile === 'hk-stable' ? 'stable' : profile === 'hk-beta' ? 'beta' : '');
    setPage(0);
  }, [profile]);
  const [selected, setSelected] = useState<Record<string, FeedEntry>>({});

  // --- création -------------------------------------------------------------
  const [id, setId] = useState('mon_fx');
  const [kind, setKind] = useState<PluginKind>('fx');
  const [author, setAuthor] = useState('atelier');
  const [withScreen, setWithScreen] = useState(true);
  const idErrors = validatePluginId(id);
  const files = useMemo(() => {
    if (idErrors.length) return [];
    try {
      return scaffoldFiles({ id, kind, author, withScreen });
    } catch {
      return [];
    }
  }, [id, kind, author, withScreen, idErrors.length]);
  const [fileName, setFileName] = useState('plugin.json');
  const currentFile = files.find(f => f.path === fileName) ?? files[0];

  // --- écran ---------------------------------------------------------------
  const [screen, setScreen] = useState(() => new ScreenCanvas());
  const [tool, setTool] = useState<Tool>('pixel');
  const [grid, setGrid] = useState(true);
  const [history, setHistory] = useState<ScreenCanvas[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ base: ScreenCanvas; start: { x: number; y: number } } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    const image = context.createImageData(screen.width, screen.height);
    for (let i = 0; i < screen.pixels.length; i++) {
      const on = screen.pixels[i] === 1;
      image.data[i * 4] = on ? 255 : 10;
      image.data[i * 4 + 1] = on ? 255 : 10;
      image.data[i * 4 + 2] = on ? 255 : 12;
      image.data[i * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }, [screen, tab]);

  const commit = useCallback((next: ScreenCanvas) => {
    setHistory(h => [...h.slice(-19), screen]);
    setScreen(next);
  }, [screen]);

  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT);
    return { x: Math.min(CANVAS_WIDTH - 1, Math.max(0, x)), y: Math.min(CANVAS_HEIGHT - 1, Math.max(0, y)) };
  };

  const onDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const { x, y } = point(event);
    const base = screen.clone();
    dragRef.current = { base, start: { x, y } };
    if (tool === 'pixel' || tool === 'erase') {
      const next = base.clone();
      next.set(x, y, tool === 'pixel' ? 1 : 0);
      setScreen(next);
    }
  };

  const onMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const { x, y } = point(event);
    const next = drag.base.clone();
    if (tool === 'pixel' || tool === 'erase') {
      const mask = new ScreenCanvas(next.width, next.height);
      mask.line(drag.start.x, drag.start.y, x, y);
      if (tool === 'erase') {
        for (let i = 0; i < mask.pixels.length; i++) if (mask.pixels[i]) next.pixels[i] = 0;
      } else {
        for (let i = 0; i < mask.pixels.length; i++) if (mask.pixels[i]) next.pixels[i] = 1;
      }
      dragRef.current = { base: drag.base, start: { x, y } };
      setScreen(next);
      return;
    }
    if (tool === 'line') next.line(drag.start.x, drag.start.y, x, y);
    if (tool === 'rect') next.rect(drag.start.x, drag.start.y, x, y);
    if (tool === 'fill') next.fillRect(drag.start.x, drag.start.y, x, y);
    setScreen(next);
  };

  const onUp = () => {
    const completed = dragRef.current;
    dragRef.current = null;
    if (completed) setHistory(h => [...h.slice(-19), completed.base]);
  };

  const svg = useMemo(() => canvasToSvg(screen), [screen]);
  const svgErrors = useMemo(() => svgSubsetErrors(svg), [svg]);
  const outside = useMemo(() => inkOutsideSafeArea(screen), [screen]);

  // --- vérification --------------------------------------------------------
  const [report, setReport] = useState<KnlReport | null>(null);
  const [verifyName, setVerifyName] = useState('');
  const onKnlFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) { setVerifyName(`${file.name} : trop gros`); setReport(null); return; }
    const bytes = new Uint8Array(await file.arrayBuffer());
    setVerifyName(file.name);
    setReport(validateKnl(bytes, { expectedId: file.name.replace(/\.knl$/i, '') }));
  };

  // --- préparation ---------------------------------------------------------
  const chosen = Object.values(selected);
  const plan = useMemo(() => buildPreparationPlan({ entries: chosen, archiveSha256:source?.sha256, archiveBytes:source?.bytes }), [chosen,source]);
  const channelMismatch = chosen.some(entry => (profile === 'hk-stable' && entry.channel !== 'stable') || (profile === 'hk-beta' && entry.channel !== 'beta'));

  // --- flux distant --------------------------------------------------------
  const [feedUrl, setFeedUrl] = useState('');
  const [feedMessage, setFeedMessage] = useState<string | null>(null);

  const filtered = useMemo(() => filterStudioFeed(feed.entries, {query, category, channel, source:sourceFilter}), [feed.entries,query,category,channel,sourceFilter]);
  const lastPage = Math.max(0, Math.ceil(filtered.length / pageSize)-1);
  const visible = filtered.slice(page*pageSize,(page+1)*pageSize);
  const sourceOptions = [...new Set(feed.entries.map(entry=>entry.source))].sort();
  const catLabel = (entry:FeedEntry) => DISPLAY_CATEGORIES.find(([id])=>id===entryCategory(entry))?.[1] ?? 'Non classé';

  return (
    <div className="space-y-4">
      <header className={card}>
        <h2 className="text-lg font-bold text-cyan-300">Studio plugins OP-1</h2>
        <p className="text-xs text-zinc-400 mt-1 font-mono">
          {stats.count} entrées de catalogue · {stats.withSha} avec empreinte · {stats.unknownArena} sans arène déclarée
        </p>
        <p className="mt-1 text-xs text-zinc-500">Sélection documentaire : aucune installation ni exécution depuis ce studio.</p>
      </header>

      {tab === 'library' && (
        <section className={card}>
          <div className="flex flex-wrap gap-2">
            {([['','Tous'],...DISPLAY_CATEGORIES] as const).map(([id,title]) => <button key={id||'all'} type="button" aria-pressed={category===id} className={`${btn} ${category===id?'border-cyan-500 text-cyan-300':''}`} onClick={()=>{setCategory(id);setPage(0);}}>{title}</button>)}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <label className="text-xs text-zinc-400">Recherche<input aria-label="Rechercher dans les modifications" className={`${field} mt-1 block w-full min-w-0`} placeholder="nom ou identifiant" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
            <label className="text-xs text-zinc-400">Canal<select aria-label="Canal des modifications" className={`${field} mt-1 block w-full min-w-0`} value={channel} onChange={e=>{setChannel(e.target.value);setPage(0);}}><option value="">Tous</option><option value="stable">Stable</option><option value="beta">Bêta</option><option value="inconnu">Autres / non renseigné</option></select></label>
            <label className="text-xs text-zinc-400">Provenance<select aria-label="Provenance des modifications" className={`${field} mt-1 block w-full min-w-0`} value={sourceFilter} onChange={e=>{setSourceFilter(e.target.value);setPage(0);}}><option value="">Toutes</option>{sourceOptions.map(value=><option key={value}>{value}</option>)}</select></label>
          </div>
          <p aria-live="polite" className="mt-3 text-xs text-zinc-300">{filtered.length} résultat(s) sur {feed.entries.length} · {chosen.length} sélectionné(s)</p>
          <p className="text-xs text-zinc-500">{feed.rejected.length ? `${feed.rejected.length} entrée(s) exclue(s) du plan (identifiant non conforme) : consulter le catalogue détaillé dans Avancé.` : ''}</p>
          <div className="mt-3 max-h-72 overflow-auto divide-y divide-zinc-800">
            {visible.map(entry => {
              const key = `${entry.source}/${entry.channel}/${entry.id}`;
              return (
                <label key={key} className="flex items-start gap-2 py-1.5 cursor-pointer text-xs font-mono">
                  <input type="checkbox" className="mt-0.5"
                    checked={Boolean(selected[key])}
                    onChange={e => setSelected(prev => {
                      const next = { ...prev };
                      if (e.target.checked) next[key] = entry; else delete next[key];
                      return next;
                    })} />
                  <span className="text-zinc-200 min-w-0 break-all sm:w-32 sm:shrink-0">{entry.id}</span>
                  <span className="text-zinc-400 w-20 shrink-0">{catLabel(entry)}</span>
                  <span className="text-zinc-400 min-w-0 flex-1 break-words">{entry.name} — {entry.source} / {entry.channel}</span>
                  <span className="hidden sm:block text-zinc-500 w-20 text-right">{entry.arenaBytes ? humanBytes(entry.arenaBytes) : 'arène ?'}</span>
                </label>
              );
            })}
            {visible.length === 0 && <p className="text-xs text-zinc-500 py-2">aucune entrée ne correspond</p>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button className={btn} disabled={page===0} onClick={()=>setPage(value=>Math.max(0,value-1))}>Page précédente</button>
            <span className="text-xs text-zinc-400">Page {page+1} / {lastPage+1}</span>
            <button className={btn} disabled={page>=lastPage} onClick={()=>setPage(value=>Math.min(lastPage,value+1))}>Page suivante</button>
            <button className={btn} disabled={!chosen.length} onClick={()=>setSelected({})}>Vider la sélection</button>
            <button className={`${btn} border-cyan-600 text-cyan-200`} onClick={onPrepare}>Voir le plan choisi</button>
          </div>
          <details className="mt-3 rounded-lg border border-zinc-800 p-2"><summary className="text-xs cursor-pointer text-zinc-400">Diagnostic avancé d’un flux externe (ne l’importe pas)</summary>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input className={`${field} flex-1 min-w-56`} placeholder="https://… flux JSON (hôtes github.com, api.github.com, raw.githubusercontent.com, oplug1.dev)"
              value={feedUrl} onChange={e => setFeedUrl(e.target.value)} />
            <button className={btn} onClick={async () => {
              try {
                setFeedMessage('lecture…');
                const remote = await fetchFeed(feedUrl);
                setFeedMessage(`${remote.entries.length} entrées lues, ${remote.rejected.length} rejetées ; non importées`);
              } catch (error) {
                setFeedMessage((error as Error).message);
              }
            }}>diagnostiquer le flux</button>
          </div>
          {feedMessage && <p className="mt-2 text-xs font-mono text-zinc-400">{feedMessage}</p>}
          </details>
          <p className="mt-2 text-[11px] text-zinc-500">
            Le catalogue local ne contient que des liens. Aucun paquet n’est téléchargé ni exécuté ici.
          </p>
        </section>
      )}

      {tab === 'create' && (
        <section className={card}>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <label className="text-xs font-mono text-zinc-400">identifiant
              <input className={`${field} w-full mt-1`} value={id} onChange={e => setId(e.target.value)} />
            </label>
            <label className="text-xs font-mono text-zinc-400">type
              <select className={`${field} w-full mt-1`} value={kind} onChange={e => setKind(e.target.value as PluginKind)}>
                <option value="fx">effet</option>
                <option value="synth">synthé</option>
              </select>
            </label>
            <label className="text-xs font-mono text-zinc-400">auteur
              <input className={`${field} w-full mt-1`} value={author} onChange={e => setAuthor(e.target.value)} />
            </label>
            <label className="text-xs font-mono text-zinc-400 mt-5 flex items-center gap-2">
              <input type="checkbox" checked={withScreen} onChange={e => setWithScreen(e.target.checked)} /> écran SVG
            </label>
          </div>
          {idErrors.length > 0 && (
            <ul className="mt-2 text-xs text-red-400 font-mono list-disc pl-5">
              {idErrors.map(error => <li key={error}>{error}</li>)}
            </ul>
          )}
          {files.length > 0 && (
            <div className="mt-3 grid grid-cols-1 lg:grid-cols-4 gap-3">
              <ul className="space-y-1">
                {files.map(f => (
                  <li key={f.path}>
                    <button className={`${btn} w-full text-left ${currentFile?.path === f.path ? 'border-cyan-500 text-cyan-300' : ''}`}
                      onClick={() => setFileName(f.path)}>{f.path}</button>
                  </li>
                ))}
                <li className="pt-2">
                  <button className={btn} onClick={() => {
                    const blob = new Blob([currentFile?.content ?? ''], { type: 'text/plain' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url; a.download = currentFile?.path ?? 'fichier.txt'; a.click();
                    URL.revokeObjectURL(url);
                  }}>télécharger ce fichier</button>
                </li>
              </ul>
              <pre className="lg:col-span-3 text-[11px] font-mono bg-zinc-950 border border-zinc-800 rounded p-3 overflow-auto max-h-72 text-zinc-300">
                {currentFile?.content}
              </pre>
            </div>
          )}
          <p className="mt-3 text-[11px] text-zinc-500 font-mono">
            {buildCommand(id || 'mon_plugin')}
          </p>
        </section>
      )}

      {tab === 'screen' && (
        <section className={card}>
          <div className="flex flex-wrap items-center gap-2">
            {(['pixel', 'erase', 'line', 'rect', 'fill'] as Tool[]).map(t => (
              <button key={t} className={`${btn} ${tool === t ? 'border-cyan-500 text-cyan-300' : ''}`} onClick={() => setTool(t)}>{t}</button>
            ))}
            <button className={btn} onClick={() => { commit(screen.clone().clear()); }}>effacer</button>
            <button className={btn} onClick={() => { commit(screen.clone().invert()); }}>inverser</button>
            <button className={btn} onClick={() => { const prev = history[history.length - 1]; if (prev) { setScreen(prev); setHistory(h => h.slice(0, -1)); } }}>annuler</button>
            <label className="text-xs font-mono text-zinc-400 flex items-center gap-1">
              <input type="checkbox" checked={grid} onChange={e => setGrid(e.target.checked)} /> grille
            </label>
            <span className="text-xs font-mono text-zinc-400">{screen.countInk()} px</span>
          </div>

          <div className="mt-3 grid grid-cols-1 lg:grid-cols-3 gap-3">
            <div className="lg:col-span-2 relative border border-zinc-700 rounded overflow-hidden bg-black">
              <canvas
                ref={canvasRef}
                width={CANVAS_WIDTH}
                height={CANVAS_HEIGHT}
                className="w-full touch-none"
                style={{ imageRendering: 'pixelated', aspectRatio: '2 / 1' }}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerLeave={onUp}
              />
              {grid && (
                <div className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(to right, rgba(255,255,255,0.06) 0 1px, transparent 1px 32px), repeating-linear-gradient(to bottom, rgba(255,255,255,0.06) 0 1px, transparent 1px 32px)',
                  }} />
              )}
              <div className="pointer-events-none absolute border border-dashed border-cyan-500/40"
                style={{ left: `${(SAFE_AREA.left / CANVAS_WIDTH) * 100}%`, top: `${(SAFE_AREA.top / CANVAS_HEIGHT) * 100}%`,
                  right: `${(SAFE_AREA.right / CANVAS_WIDTH) * 100}%`, bottom: `${(SAFE_AREA.bottom / CANVAS_HEIGHT) * 100}%` }} />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-mono text-zinc-300">validation du SVG émis</p>
              {svgErrors.length === 0
                ? <p className="text-xs font-mono text-emerald-400">conforme : M L H V C S Z, sans décimale</p>
                : <ul className="text-xs font-mono text-red-400 list-disc pl-4">{svgErrors.map(e => <li key={e}>{e}</li>)}</ul>}
              {outside > 0 && (
                <p className="text-xs font-mono text-amber-400">{outside} px hors zone sûre (bas de l’OLED souvent coupé)</p>
              )}
              <p className="text-xs font-mono text-zinc-500">palette encodeurs</p>
              <div className="flex gap-1">
                {ENCODER_COLORS.map(color => (
                  <span key={color} className="w-6 h-4 rounded-sm border border-zinc-700" style={{ background: color }} title={color} />
                ))}
              </div>
              <table className="text-[11px] font-mono text-zinc-400 w-full">
                <tbody>
                  {PANELS.map(panel => (
                    <tr key={panel.id}>
                      <td className="pr-2">{panel.label}</td>
                      <td className="text-right">{panel.width}×{panel.height}</td>
                      <td className="text-right">{panel.scale.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex gap-2 pt-1">
                <button className={btn} onClick={() => navigator.clipboard?.writeText(svg)}>copier le SVG</button>
                <button className={btn} onClick={() => navigator.clipboard?.writeText(canvasToCHeader(screen, symbolFor('ecran', 'SCREEN')))}>copier l’en-tête C</button>
              </div>
              <pre className="text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded p-2 overflow-auto max-h-32 text-zinc-400">{svg}</pre>
            </div>
          </div>
        </section>
      )}

      {tab === 'verify' && (
        <section className={card}>
          <input type="file" accept=".knl,.op1p,application/octet-stream" onChange={onKnlFile} className="text-xs font-mono text-zinc-300" />
          <p className="mt-2 text-[11px] text-zinc-500">Le fichier reste dans le navigateur ; rien n’est exécuté ni envoyé.</p>
          {verifyName && <p className="mt-2 text-xs font-mono text-zinc-300">{verifyName}</p>}
          {report && (
            <div className="mt-3 space-y-2 text-xs font-mono">
              <p className={report.ok ? 'text-emerald-400' : 'text-red-400'}>
                {report.ok ? 'structure conforme' : `${report.errors.length} erreur(s)`} · en-tête à l’offset {report.headerOffset}
              </p>
              {report.errors.length > 0 && <ul className="text-red-400 list-disc pl-4">{report.errors.map(e => <li key={e}>{e}</li>)}</ul>}
              {report.warnings.length > 0 && <ul className="text-amber-400 list-disc pl-4">{report.warnings.map(w => <li key={w}>{w}</li>)}</ul>}
              {report.header && (
                <table className="w-full text-zinc-400">
                  <tbody>
                    <tr><td className="pr-3">type</td><td>{report.header.kind}</td><td className="pl-3">api</td><td>{report.header.apiVersion}</td></tr>
                    <tr><td className="pr-3">nom sauvegardé</td><td>{report.header.typeName}</td><td className="pl-3">ordre</td><td>{report.header.legacyOrder}</td></tr>
                    <tr><td className="pr-3">image</td><td>{humanBytes(report.header.imageSize)}</td><td className="pl-3">align</td><td>{report.header.imageAlign}</td></tr>
                    <tr><td className="pr-3">SVG</td><td>{report.svg ? humanBytes(report.svg.length) : 'aucun'}</td><td className="pl-3">chunks</td><td>{report.panelChunks.map(c => c.code).join(' ') || '—'}</td></tr>
                  </tbody>
                </table>
              )}
            </div>
          )}
        </section>
      )}

      {tab === 'prepare' && (
        <section className={card}>
          <p className="text-sm font-mono text-zinc-200">Plan documentaire : {planHeadline(plan)}</p>
          <p className="mt-1 text-xs text-amber-300">Aucune preuve de compatibilité physique. Le profil de source est déclaré par l’utilisateur, non détecté. Les formats et claims détaillés sont consultables dans Avancé.</p>
          {source && <p className="mt-1 text-xs text-zinc-400 break-all">Source : {source.name} · SHA-256 {source.sha256}</p>}
          {channelMismatch && <p className="mt-1 text-xs text-amber-300">Des modules sélectionnés ne correspondent pas au canal déclaré de la source.</p>}
          <ul className="mt-2 text-xs text-zinc-300 space-y-1">
            {chosen.map(entry=><li key={entry.source+'/'+entry.channel+'/'+entry.id}>{entry.name} — {entry.source} / {entry.channel} <button className="text-cyan-300 underline" onClick={()=>setSelected(prev=>{const next={...prev};delete next[entry.source+'/'+entry.channel+'/'+entry.id];return next;})}>Retirer</button></li>)}
          </ul>
          <button className={`${btn} mt-3`} disabled={!chosen.length} onClick={()=>{
            const url=URL.createObjectURL(new Blob([JSON.stringify({schema:1,kind:'op1-plugin-study-plan',qualification:'documentary-analysis-only',source,profile,entries:chosen,plan},null,2)+'\n'],{type:'application/json'}));
            const anchor=document.createElement('a');anchor.href=url;anchor.download='op1-plugin-study-plan.json';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
          }}>Exporter le plan JSON</button>
          <p className="text-xs text-zinc-400 font-mono mt-1">
            {plan.sums.modules} module(s) · arène déclarée {humanBytes(plan.sums.declaredArenaBytes)} / {humanBytes(plan.sums.arenaLimit)} · paquets {humanBytes(plan.sums.declaredPackageBytes)}
          </p>
          {plan.blockers.length > 0 && <ul className="mt-2 text-xs font-mono text-red-400 list-disc pl-4">{plan.blockers.map(b => <li key={b}>{b}</li>)}</ul>}
          {plan.warnings.length > 0 && <ul className="mt-2 text-xs font-mono text-amber-400 list-disc pl-4">{plan.warnings.map(w => <li key={w}>{w}</li>)}</ul>}
          <ol className="mt-3 space-y-2">
            {plan.steps.map(step => (
              <li key={step.order} className="border border-zinc-800 rounded p-2">
                <p className="text-xs font-mono text-zinc-200">{step.order}. {step.title}</p>
                <p className="text-[11px] text-zinc-400">{step.detail}</p>
                {step.command && <code className="text-[11px] text-cyan-300 block mt-1 break-all">{step.command}</code>}
              </li>
            ))}
          </ol>
          <ul className="mt-3 text-[11px] text-zinc-500 list-disc pl-4">{plan.notes.map(n => <li key={n}>{n}</li>)}</ul>
        </section>
      )}
    </div>
  );
};
