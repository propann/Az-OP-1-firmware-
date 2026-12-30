import React, { useCallback, useEffect, useState } from 'react';
import { desktopApi, type Corpus, type FirmwareScreens } from '../desktop/api';
import { humanBytes } from '../studio/knlFormat';

const card = 'rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5';
const label = 'text-[11px] uppercase tracking-widest text-zinc-500';
const input = 'w-full rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-xs font-mono text-zinc-100 focus:border-cyan-600 focus:outline-none';
const btn = 'inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-mono text-zinc-100 hover:bg-zinc-700 disabled:opacity-40';

/** Machine OP-1 schématique : l'écran fait exactement 320 × 160, comme l'appareil. */
export const MachineScreenPanel: React.FC = () => {
  const api = desktopApi();
  const [corpus, setCorpus] = useState<Corpus | null>(null);
  const [source, setSource] = useState('');
  const [screens, setScreens] = useState<FirmwareScreens | null>(null);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!api) return;
    api.firmwareCorpus()
      .then(result => {
        setCorpus(result);
        setSource(current => current || result.items[0]?.path || '');
      })
      .catch(() => undefined);
  }, [api]);

  const load = useCallback(async (path: string) => {
    if (!api || !path) return;
    setBusy(true);
    try {
      const result = await api.firmwareScreens(path);
      setScreens(result);
      setSelected(result.screens[0]?.name ?? '');
      setNote(result.screens.length === 0 ? 'aucun SVG dans content/display' : '');
    } catch (error) {
      setScreens(null);
      setNote((error as Error).message);
    } finally {
      setBusy(false);
    }
  }, [api]);

  useEffect(() => { void load(source); }, [source, load]);

  if (!api) {
    return (
      <section className={card}>
        <h2 className="text-lg font-semibold text-amber-300">Écran de l’appareil — application de bureau requise</h2>
        <p className="mt-2 text-xs text-zinc-400">
          Les écrans sont lus dans le contenu du firmware : cela demande l’accès disque de l’application Electron.
        </p>
      </section>
    );
  }

  const art = screens?.screens.find(item => item.name === selected) ?? null;
  const dataUri = art ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(art.svg)}` : null;

  return (
    <div className="space-y-4">
      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className={label}>écran réel du firmware</p>
            <h2 className="mt-1 text-lg font-semibold text-zinc-100">Machine OP-1 — rendu 320 × 160</h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-400">
              Les SVG affichés viennent de <span className="font-mono text-zinc-200">content/display</span> du
              firmware choisi : c’est le dessin que l’appareil exécute pour cet écran, pas une illustration inventée.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-800/70 bg-amber-950/40 px-2.5 py-0.5 text-[11px] font-mono text-amber-300">
              rendu statique · pas d’exécution
            </span>
            <button className={btn} disabled={busy || !source} onClick={() => void load(source)}>
              {busy ? '…' : 'recharger'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-2">
          <label className="min-w-[13rem] flex-1">
            <span className={label}>firmware</span>
            <select className={`${input} mt-1`} value={source} onChange={event => setSource(event.target.value)}>
              <option value="">—</option>
              {(corpus?.items ?? []).map(item => (
                <option key={item.path} value={item.path}>{item.name}</option>
              ))}
            </select>
          </label>
          <label className="min-w-[13rem] flex-1">
            <span className={label}>écran ({screens?.total ?? 0})</span>
            <select className={`${input} mt-1`} value={selected} onChange={event => setSelected(event.target.value)}>
              {(screens?.screens ?? []).map(item => (
                <option key={item.name} value={item.name}>{item.name}</option>
              ))}
            </select>
          </label>
        </div>
        {note && <p className="mt-2 text-[11px] font-mono text-amber-400">{note}</p>}
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-800/40 to-zinc-950 p-4">
        <div className="mx-auto w-full max-w-4xl rounded-3xl border border-zinc-700/80 bg-gradient-to-b from-zinc-300/95 to-zinc-400/95 p-4 shadow-2xl">
          <div className="flex gap-4">
            <div className="shrink-0">
              <div className="rounded-lg bg-zinc-950 p-2 shadow-inner ring-1 ring-black/60">
                <div className="relative aspect-[2/1] w-[320px] max-w-full overflow-hidden rounded-sm bg-black">
                  {dataUri ? (
                    <img src={dataUri} alt={`écran ${selected}`} className="h-full w-full" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[11px] font-mono text-zinc-600">
                      aucun écran
                    </div>
                  )}
                </div>
              </div>
              <p className="mt-1 text-center text-[10px] font-mono text-zinc-700">
                {art ? `${art.file} · ${humanBytes(art.bytes)}` : '320 × 160 · RGB565'}
              </p>
            </div>

            <div className="flex flex-1 flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex gap-2">
                  {[['1', '#0090ff'], ['2', '#00d659'], ['3', '#f4f4f5'], ['4', '#ff5500']].map(([id, color]) => (
                    <div key={id} className="flex flex-col items-center gap-1">
                      <div className="h-9 w-9 rounded-full border border-black/30 shadow-md" style={{ background: color }} />
                      <span className="text-[10px] font-mono text-zinc-700">{id}</span>
                    </div>
                  ))}
                </div>
                <div className="flex gap-1">
                  {['SYNTH', 'DRUM', 'TAPE', 'MIXER'].map(mode => (
                    <span key={mode} className="rounded border border-zinc-500/50 bg-zinc-200/70 px-1.5 py-0.5 text-[9px] font-mono text-zinc-700">
                      {mode}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-12 gap-1">
                {Array.from({ length: 24 }, (_, index) => (
                  <div key={index} className="h-7 rounded-sm border border-zinc-500/60 bg-gradient-to-b from-zinc-100 to-zinc-300 shadow-sm" />
                ))}
              </div>

              <div className="flex items-center justify-between">
                <div className="flex gap-1">
                  {['◀◀', '■', '▶', '▶▶'].map(key => (
                    <span key={key} className="rounded border border-zinc-500/60 bg-zinc-200/80 px-2 py-1 text-[9px] font-mono text-zinc-600">{key}</span>
                  ))}
                </div>
                <span className="text-[10px] font-mono text-zinc-600">
                  vue schématique · écran aux dimensions réelles
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className={card}>
        <h3 className="text-sm font-semibold text-zinc-100">Pourquoi ce n’est pas encore de l’exécution</h3>
        <p className="mt-2 text-xs leading-relaxed text-zinc-400">
          L’émulateur QEMU <span className="font-mono text-zinc-200">op1-bf524</span> du dépôt exécute de vraies
          instructions Blackfin, mais son propre <span className="font-mono">native/README.md</span> liste encore
          l’affichage, la NAND, la DMA et l’audio comme <span className="text-zinc-200">non implémentés</span> :
          il n’a donc aucun framebuffer à lire. Et le rendu de l’onglet « Laboratoire Matériel » est un canvas
          décoratif, pas la mémoire de l’appareil.
        </p>
        <ul className="mt-2 space-y-1 text-xs leading-relaxed text-zinc-400">
          <li>• <span className="text-zinc-200">aujourd’hui</span> : le dessin d’écran réel du firmware est affiché
            fidèlement (SVG, 320 × 160) — utile pour juger un écran avant de le mettre à jour ;</li>
          <li>• <span className="text-zinc-200">pour garantir un comportement identique</span> : soit exécuter sur
            l’appareil, soit compléter QEMU (PPI + NAND + DMA) pour produire un vrai framebuffer ;</li>
          <li>• <span className="text-zinc-200">à ne pas confondre</span> : ce rendu n’exécute aucun code du firmware
            et ne prouve rien sur son comportement.</li>
        </ul>
      </section>
    </div>
  );
};

export default MachineScreenPanel;
