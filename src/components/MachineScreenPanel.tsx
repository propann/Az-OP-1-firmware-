import React, { useCallback, useEffect, useState } from 'react';
import { desktopApi, type Corpus, type FirmwareScreens } from '../desktop/api';
import { humanBytes } from '../studio/knlFormat';
import { useMidi } from '../midi/MidiContext';
import { Op1Machine } from './Op1Machine';
import { LineInputPanel } from './LineInputPanel';
import { buildControl, buildNoteOff, buildNoteOn, describeOutgoing, IDENTITY_REQUEST } from '../midi/outgoing';
import { defaultEncoderValues } from '../midi/keyLayout';
import type { EmulatorFrame, EmulatorProfile, EmulatorStatus } from '../desktop/api';

const card = 'rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5';
const label = 'text-[11px] uppercase tracking-widest text-zinc-500';
const input = 'w-full rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-xs font-mono text-zinc-100 focus:border-cyan-600 focus:outline-none';
const btn = 'inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-mono text-zinc-100 hover:bg-zinc-700 disabled:opacity-40';

/** Machine OP-1 schématique : l'écran fait exactement 320 × 160, comme l'appareil. */
export const MachineScreenPanel: React.FC = () => {
  const api = desktopApi();
  // Écoute de l'appareil : le même état que le bandeau de l'application, pas une seconde écoute.
  const midi = useMidi();
  const [corpus, setCorpus] = useState<Corpus | null>(null);
  const [source, setSource] = useState('');
  const [screens, setScreens] = useState<FirmwareScreens | null>(null);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState('');
  const [emulator, setEmulator] = useState<EmulatorStatus | null>(null);
  const [emulatorFrame, setEmulatorFrame] = useState<EmulatorFrame | null>(null);
  const [emulatorBusy, setEmulatorBusy] = useState(false);
  const [profiles, setProfiles] = useState<EmulatorProfile[]>([]);
  const [selectedProfile, setSelectedProfile] = useState('');

  useEffect(() => {
    if (!api) return;
    api.firmwareCorpus()
      .then(result => {
        setCorpus(result);
        setSource(current => current || result.items[0]?.path || '');
      })
      .catch(() => undefined);
  }, [api]);

  // Émulateur : on lit son état sans le démarrer, et on garde la dernière image reçue.
  // Le SPORT (float32 stéréo du firmware) se joue par files : chaque salve est planifiée
  // à la suite de la précédente ; tant que l'émulation est plus lente que le temps réel,
  // la file se vide entre deux salves et on entend le son par tronçons — à vitesse réelle
  // elle serait continue.
  const audioOut = React.useRef<{ ctx: AudioContext | null; next: number }>({ ctx: null, next: 0 });
  const ensureAudio = useCallback(() => {
    if (!audioOut.current.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) audioOut.current.ctx = new Ctor({ sampleRate: 44100 });
    }
    if (audioOut.current.ctx && audioOut.current.ctx.state === 'suspended') {
      void audioOut.current.ctx.resume();
    }
    return audioOut.current.ctx;
  }, []);

  useEffect(() => {
    if (!api) return undefined;
    let alive = true;
    api.emulatorStatus().then(status => { if (alive) setEmulator(status); }).catch(() => undefined);
    api.emulatorProfiles().then(list => { if (alive) setProfiles(list); }).catch(() => undefined);
    const offFrame = api.onEmulatorFrame(frame => setEmulatorFrame(frame));
    const offState = api.onEmulatorState(partial => {
      setEmulator(previous => (previous ? { ...previous, ...partial } : (partial as EmulatorStatus)));
    });
    const offAudio = api.onEmulatorAudio(salve => {
      const ctx = ensureAudio();
      if (!ctx) return;
      const bytes = Uint8Array.from(atob(salve.pcm), c => c.charCodeAt(0));
      const interleaved = new Float32Array(bytes.buffer);
      const frames = interleaved.length >> 1;
      if (frames <= 0) return;
      const buffer = ctx.createBuffer(2, frames, 44100);
      const left = new Float32Array(frames);
      const right = new Float32Array(frames);
      for (let i = 0; i < frames; i += 1) {
        left[i] = interleaved[i * 2];
        right[i] = interleaved[i * 2 + 1];
      }
      buffer.copyToChannel(left, 0);
      buffer.copyToChannel(right, 1);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const at = Math.max(ctx.currentTime + 0.05, audioOut.current.next);
      source.connect(ctx.destination);
      source.start(at);
      audioOut.current.next = at + buffer.duration;
    });
    return () => { alive = false; offFrame(); offState(); offAudio(); };
  }, [api, ensureAudio]);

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
            <span className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 text-[11px] font-mono text-zinc-400">
              dessins du firmware · cœur émulé ci-dessous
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

      <Op1Machine
        emulatorFrame={emulatorFrame}
        onPlayNote={note => {
          midi?.playNote(note);
          if (midi && midi.status.state === 'prêt' && midi.status.output) {
            midi.send(buildNoteOn(note, 100));
            window.setTimeout(() => midi.send(buildNoteOff(note)), 400);
          }
        }}
        notes={midi?.status.notes ?? []}
        encoders={midi?.status.encoders ?? defaultEncoderValues()}
        caption={art ? `${art.file} · ${humanBytes(art.bytes)}` : '320 × 160 · RGB565'}
        screen={dataUri ? (
          <img src={dataUri} alt={`écran ${selected}`} className="h-full w-full" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[11px] font-mono text-zinc-600">
            aucun écran
          </div>
        )}
      />

      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className={label}>cœur émulé</p>
            <h3 className="mt-1 text-sm font-semibold text-zinc-100">Émulateur op1emu</h3>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-400">
              Le firmware de l’image NAND tourne pour de vrai (Blackfin, PPI, NAND, DMA) et son écran
              s’affiche dans la découpe ci-dessus. Démarrage manuel : c’est lourd (528 Mo de NAND,
              ~350 Mo de tas), donc rien ne tourne tant que vous ne le demandez pas.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 text-[11px] font-mono text-zinc-400">
            <span className={`h-2 w-2 rounded-full ${
              emulator?.state === 'en marche' ? 'bg-emerald-400'
                : emulator?.state === 'erreur' ? 'bg-red-400'
                  : emulator?.state === 'démarrage' || emulator?.state === 'chargement' ? 'bg-amber-400 animate-pulse'
                    : 'bg-zinc-600'
            }`} />
            {emulator ? `${emulator.state}${emulator.frames ? ` · ${emulator.frames} image(s)` : ''}${emulator.audioSalves ? ` · ${emulator.audioSalves} salve(s) SPORT` : ''}` : 'état inconnu'}
          </span>
        </div>

        {profiles.length > 0 && (
          <div className="mt-3" data-shot="firmware-bench">
            <p className={label}>banc de firmwares — cochez, démarrez, regardez</p>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {profiles.map(profile => (
                <label
                  key={profile.id}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
                    selectedProfile === profile.id
                      ? 'border-cyan-700 bg-cyan-950/30'
                      : 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-700'
                  } ${!profile.ready || emulator?.running ? 'opacity-60' : ''}`}
                  data-shot={`profile-${profile.id}`}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-cyan-500"
                    checked={selectedProfile === profile.id}
                    disabled={!profile.ready || Boolean(emulator?.running)}
                    onChange={() => setSelectedProfile(current => (current === profile.id ? '' : profile.id))}
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-zinc-100">{profile.label}</span>
                    {profile.note && <span className="mt-0.5 block text-[11px] leading-relaxed text-zinc-400">{profile.note}</span>}
                    <span className="mt-0.5 block font-mono text-[10px] text-zinc-500">
                      {profile.ldr} · {profile.ready ? 'prêt' : `manque : ${profile.missing.join(', ')}`}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            className={btn}
            data-shot="emulator-start"
            disabled={emulatorBusy || emulator?.running}
            onClick={() => {
              if (!api) return;
              ensureAudio(); // le geste utilisateur autorise le contexte audio du panneau
              setEmulatorBusy(true);
              api.emulatorStart(selectedProfile ? { profileId: selectedProfile } : undefined)
                .then(result => {
                  setNote(result.ok ? '' : result.reason ?? 'démarrage refusé');
                  return api.emulatorStatus();
                })
                .then(status => setEmulator(status))
                .catch((error: Error) => setNote(error.message))
                .finally(() => setEmulatorBusy(false));
            }}
          >démarrer l’émulateur</button>
          <button
            className={btn}
            data-shot="emulator-stop"
            disabled={emulatorBusy || !emulator?.running}
            onClick={() => {
              if (!api) return;
              setEmulatorBusy(true);
              api.emulatorStop()
                .then(() => api.emulatorStatus())
                .then(status => { setEmulator(status); setEmulatorFrame(null); })
                .catch((error: Error) => setNote(error.message))
                .finally(() => setEmulatorBusy(false));
            }}
          >arrêter</button>
          <span className="text-[11px] font-mono text-zinc-500">{emulator?.dir ?? ''}{emulator?.ldr ? ` · LDR ${emulator.ldr}` : ''}</span>
        </div>

        {emulator && !emulator.ready && (
          <p className="mt-2 rounded-lg border border-amber-900/60 bg-amber-950/20 p-2 text-[11px] leading-relaxed text-amber-300">
            Fichiers manquants dans ce dossier : {emulator.files.filter(file => !file.present && file.required !== false).map(file => file.name).join(', ')}.
            Voir <span className="font-mono">docs/EMULATION-OP1EMU.md</span> pour les reconstituer, ou lancer avec
            <span className="font-mono"> OP1_EMU_DIR</span> pointant sur un dossier complet.
          </p>
        )}
        {emulator?.error && <p className="mt-2 text-[11px] font-mono text-red-400">{emulator.error}</p>}
        {emulatorFrame && (
          <p className="mt-2 text-[11px] font-mono text-emerald-300">
            image reçue : {emulatorFrame.width} × {emulatorFrame.height}, tournée pour l’écran.
          </p>
        )}
        <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
          Mesuré : le loader affiche son menu <span className="font-mono">TE-BOOT v2.28</span> et attend une
          touche. Le bouton <span className="font-mono">T1</span> du panneau — donc la touche 1 de l’appareil —
          bascule sur <span className="font-mono">Firmware Upload</span> : les touches reçues en MIDI agissent
          réellement sur le cœur émulé.
        </p>
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className={label}>branché sur l’appareil</p>
            <h3 className="mt-1 text-sm font-semibold text-zinc-100">Ce que l’OP-1 envoie, à l’écran</h3>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-400">
              Les touches s’allument et les encodeurs tournent avec les messages réellement reçus du port
              <span className="font-mono text-zinc-200"> {midi?.status.inputs.find(port => port.id === midi.status.selected)?.name ?? 'OP-1'}</span>.
              Sans appareil, la machine reste au repos : elle n’invente aucune note.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 text-[11px] font-mono text-zinc-400">
            <span className={`h-2 w-2 rounded-full ${
              midi?.status.state === 'prêt' ? 'bg-emerald-400'
                : midi?.status.state === 'erreur' ? 'bg-red-400'
                  : midi?.status.state === 'demande' ? 'bg-amber-400 animate-pulse'
                    : 'bg-zinc-600'
            }`} />
            {midi ? `MIDI ${midi.status.state}` : 'MIDI hors application de bureau'}
            {midi && midi.status.tempo > 0 && <span className="text-emerald-300">· {Math.round(midi.status.tempo)} BPM</span>}
            {midi && midi.status.count > 0 && <span className="text-zinc-500">· {midi.status.count} msg</span>}
          </span>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <div>
            <p className={label}>derniers messages</p>
            {midi && midi.status.history.length > 0 ? (
              <ul className="mt-1 h-40 space-y-0.5 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-950 p-2 font-mono text-[11px] text-zinc-300">
                {midi.status.history.map(entry => (
                  <li key={entry.id} className="flex justify-between gap-2">
                    <span className={entry.kind === 'note-on' ? 'text-emerald-300'
                      : entry.kind === 'control' ? 'text-cyan-300'
                        : entry.kind === 'clock' ? 'text-zinc-500' : 'text-zinc-300'}>{entry.label}</span>
                    <span className="text-zinc-600">{entry.channel > 0 ? `canal ${entry.channel}` : 'système'}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 rounded-lg border border-dashed border-zinc-800 bg-zinc-950 p-2 text-[11px] font-mono text-zinc-500">
                {midi && midi.status.state === 'prêt'
                  ? 'port ouvert, aucune note encore reçue (l’OP-1 n’envoie que son horloge au repos)'
                  : 'aucune écoute en cours'}
              </p>
            )}
          </div>

          <div>
            <p className={label}>envoyer vers l’appareil</p>
            <div className="mt-1 flex flex-wrap gap-2">
              <button
                className={btn}
                disabled={!midi || midi.status.state !== 'prêt' || !midi.status.output}
                onClick={() => {
                  if (!midi) return;
                  const on = buildNoteOn(60, 100);
                  const sent = midi.send(on);
                  setSent(sent ? `envoyé : ${describeOutgoing(on)}` : 'aucun port de sortie ouvert');
                  setTimeout(() => {
                    if (sent) setSent(`envoyé : ${describeOutgoing(buildNoteOff(60))}`);
                    midi.send(buildNoteOff(60));
                  }, 400);
                }}
                data-shot="note-test"
              >note test C4</button>
              <button
                className={btn}
                disabled={!midi || midi.status.state !== 'prêt' || !midi.status.output}
                onClick={() => {
                  if (!midi) return;
                  [1, 2, 3, 4].forEach(controller => midi.send(buildControl(controller, 100)));
                  setSent('envoyé : CC 1..4 = 100 (les quatre encodeurs)');
                }}
                data-shot="push-encoders"
              >pousser les encodeurs</button>
              <button
                className={btn}
                disabled={!midi || midi.status.state !== 'prêt' || !midi.status.output}
                onClick={() => {
                  if (!midi) return;
                  const sent = midi.send(IDENTITY_REQUEST);
                  setSent(sent ? 'envoyé : demande d’identité SysEx (l’appareil peut ne pas répondre)' : 'aucun port de sortie ouvert');
                }}
                data-shot="identity"
              >demander l’identité</button>
            </div>
            {sent && <p className="mt-2 text-[11px] font-mono text-cyan-300">{sent}</p>}
            <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
              L’écriture sur le port est vérifiée ; le son produit par l’appareil ne l’est pas — il ne
              renvoie aucune confirmation. Le bouton dit « envoyé », jamais « joué ».
            </p>
          </div>
        </div>
      </section>

      <LineInputPanel />

      <section className={card}>
        <h3 className="text-sm font-semibold text-zinc-100">Ce que cette page prouve — et ce qu’elle ne prouve pas</h3>
        <ul className="mt-2 space-y-1 text-xs leading-relaxed text-zinc-400">
          <li>• <span className="text-zinc-200">prouvé</span> : le cœur émulé exécute vraiment des instructions
            Blackfin (le loader affiche son menu, 400 images produites sur 14,3 s de temps invité), et les
            touches reçues en MIDI agissent dessus — <span className="font-mono">T1</span> ouvre
            <span className="font-mono"> Firmware Upload</span>.</li>
          <li>• <span className="text-zinc-200">prouvé</span> : l’écran dessiné dans la découpe est lu dans la
            mémoire émulée (RGB565 320 × 160, tourné à l’affichage), pas une illustration.</li>
          <li>• <span className="text-amber-300">pas encore</span> : le démarrage du firmware applicatif. Le loader
            demande soit un câble USB (envoi direct), soit un NAND dont l’OTP autorise le démarrage direct —
            voir <span className="font-mono">docs/BOOT.md</span>.</li>
          <li>• <span className="text-amber-300">pas</span> : le son de l’appareil, qui n’existe pas dans
            l’émulateur — il s’écoute par le jack, avec le panneau ci-dessus.</li>
        </ul>
        <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
          Les SVG de <span className="font-mono">content/display</span> restent le dessin que le firmware exécute
          pour chaque écran : utiles pour juger un écran avant de mettre à jour, sans rien exécuter.
        </p>
      </section>
    </div>
  );
};

export default MachineScreenPanel;
