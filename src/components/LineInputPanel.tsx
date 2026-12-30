import React, { useCallback, useEffect, useRef, useState } from 'react';
import { desktopApi, type RecordingSaved } from '../desktop/api';
import {
  LineInput, describeLevel, isMachineInput, listInputs, listOutputs, pickInput, pickOutput,
  playTestTone, verdictFor, type AudioInput, type NoiseReadout,
} from '../audio/lineInput';

const card = 'rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5';
const label = 'text-[11px] uppercase tracking-widest text-zinc-500';
const select = 'w-full rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-xs font-mono text-zinc-100 focus:border-cyan-600 focus:outline-none';
const btn = 'inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-mono text-zinc-100 hover:bg-zinc-700 disabled:opacity-40';
const btnOn = 'inline-flex items-center gap-2 rounded-lg border border-cyan-700 bg-cyan-950 px-3 py-1.5 text-xs font-mono text-cyan-200 hover:bg-cyan-900 disabled:opacity-40';
const btnRec = 'inline-flex items-center gap-2 rounded-lg border border-red-800 bg-red-950/60 px-3 py-1.5 text-xs font-mono text-red-200 hover:bg-red-900/60 disabled:opacity-40';

/**
 * Entrée ligne : le chemin par lequel le son de la machine arrive dans l'atelier.
 *
 * L'OP-1 expose deux nœuds audio : « Haut-parleurs (OP-1) » en sortie et « Synthétiseur (OP-1) »
 * en entrée. Le panneau ouvre l'entrée — USB d'abord, jack en second — mesure son niveau, peut
 * l'écouter et l'enregistrer. L'écoute ne retourne jamais dans la machine : si la sortie par
 * défaut de Windows est l'OP-1, le panneau route le son ailleurs ou refuse.
 * Le son fabriqué par l'application reste coupé : il n'y a qu'un seul son, celui de la machine.
 */
export const LineInputPanel: React.FC = () => {
  const api = desktopApi();
  const lineRef = useRef<LineInput | null>(null);
  const meterRef = useRef<number | null>(null);
  const tickRef = useRef<number | null>(null);
  const startedAt = useRef(0);
  const openedAt = useRef(0);

  const [inputs, setInputs] = useState<AudioInput[]>([]);
  const [deviceId, setDeviceId] = useState('');
  const [open, setOpen] = useState(false);
  const [monitoring, setMonitoring] = useState(false);
  const [level, setLevel] = useState(0);
  const [channels, setChannels] = useState(1);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [noise, setNoise] = useState<NoiseReadout | null>(null);
  const [humFilter, setHumFilter] = useState(false);
  const [deadInput, setDeadInput] = useState(false);
  const [saved, setSaved] = useState<RecordingSaved | null>(null);
  const [note, setNote] = useState('');

  const refresh = useCallback(async () => {
    try {
      const list = await listInputs();
      setInputs(list);
      setDeviceId(current => (current && list.some(item => item.deviceId === current)
        ? current
        : pickInput(list)?.deviceId ?? ''));
    } catch (error) {
      setNote((error as Error).message);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  // Un endpoint qui s'active (OP-1 en USB, casque rebranché) doit apparaître sans rouvrir l'app :
  // c'est Windows qui prévient, pas nous qui devinons.
  useEffect(() => {
    const media = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;
    if (!media?.addEventListener) return undefined;
    const onChange = () => { void refresh(); };
    media.addEventListener('devicechange', onChange);
    return () => media.removeEventListener('devicechange', onChange);
  }, [refresh]);

  const stopLoop = () => {
    if (meterRef.current !== null) window.clearInterval(meterRef.current);
    if (tickRef.current !== null) window.clearInterval(tickRef.current);
    meterRef.current = null;
    tickRef.current = null;
  };

  const close = useCallback(() => {
    stopLoop();
    lineRef.current?.close();
    lineRef.current = null;
    setOpen(false);
    setMonitoring(false);
    setRecording(false);
    setLevel(0);
    setChannels(1);
    setSeconds(0);
    setNoise(null);
    setDeadInput(false);
  }, []);

  useEffect(() => () => close(), [close]);

  const openLine = async () => {
    setNote('');
    const line = new LineInput();
    try {
      await line.open(deviceId || undefined);
      lineRef.current = line;
      setOpen(true);
      // Les libellés n'arrivent qu'après une première autorisation : on les relit maintenant.
      void refresh();
      // Un intervalle plutôt qu'une boucle d'animation : la mesure continue même quand la
      // fenêtre est masquée ou recouverte, là où requestAnimationFrame est suspendu.
      // Le niveau toutes les 50 ms ; le nom du bruit toutes les 400 ms, c'est assez pour lire.
      let tick = 0;
      openedAt.current = Date.now();
      const loop = () => {
        const line = lineRef.current;
        if (!line) return;
        const peak = line.level().peak;
        setLevel(peak);
        setChannels(line.channels);
        // Une entrée ouverte qui reste plate une seconde et demie n'a rien à faire écouter :
        // le dire vaut mieux que laisser croire à un réglage de volume. Le seuil est en temps
        // réel, pas en nombre de mesures : une fenêtre masquée étrangle ses minuteurs.
        setDeadInput(Date.now() - openedAt.current > 1500 && peak < 0.004);
        tick += 1;
        if (tick % 8 === 0) setNoise(line.readNoise());
      };
      meterRef.current = window.setInterval(loop, 50);
      loop();
    } catch (error) {
      line.close();
      setNote((error as Error).message);
    }
  };

  const toggleListening = async () => {
    const line = lineRef.current;
    if (!line) return;
    if (monitoring) {
      line.setMonitoring(false);
      setMonitoring(false);
      return;
    }
    // Écouter l'entrée de la machine dans sa propre sortie ferait une boucle : on vérifie où va
    // le son avant de l'ouvrir, et on refuse plutôt que de laisser hurler un larsen.
    const { output, why } = pickOutput(await listOutputs().catch(() => []));
    if (!output) {
      setNote(`écoute impossible : ${why}`);
      return;
    }
    if (why) {
      const routed = await line.setOutput(output.deviceId);
      if (!routed.ok) {
        setNote(`écoute impossible : ${routed.reason ?? 'sortie refusée'}`);
        return;
      }
    }
    line.setMonitoring(true);
    setMonitoring(true);
    setNote(why || `le son sort sur « ${output.label} »`);
  };

  const toggleHumFilter = () => {
    const line = lineRef.current;
    if (!line) return;
    const next = !humFilter;
    line.setHumFilter(next);
    setHumFilter(next);
  };

  const toggleRecording = async () => {
    const line = lineRef.current;
    if (!line) return;
    if (!recording) {
      if (!line.startRecording()) { setNote('enregistrement refusé par le moteur audio'); return; }
      startedAt.current = Date.now();
      setSeconds(0);
      setRecording(true);
      setSaved(null);
      tickRef.current = window.setInterval(() => {
        setSeconds(Number(((Date.now() - startedAt.current) / 1000).toFixed(1)));
      }, 200);
      return;
    }
    if (tickRef.current !== null) window.clearInterval(tickRef.current);
    tickRef.current = null;
    setRecording(false);
    const bytes = line.stopRecording();
    const wav = new Uint8Array(bytes);
    if (!api) { setNote(`WAV de ${wav.length} octets en mémoire (application de bureau absente)`); return; }
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const result = await api.saveRecording(`entree-ligne-${stamp}`, wav.buffer as ArrayBuffer);
      setSaved(result);
    } catch (error) {
      setNote((error as Error).message);
    }
  };

  // Le conseil doit coller à la source : « vérifier le câble » n'a aucun sens sur une entrée USB.
  const machineSelected = isMachineInput(inputs.find(item => item.deviceId === deviceId)?.label ?? '');
  const verdict = !open
    ? ''
    : machineSelected && level < 0.004
      ? 'silence numérique — voir le réglage USB AUDIO de la machine'
      : verdictFor(level);
  const tone = level >= 0.999 ? 'bg-red-400' : level > 0.02 ? 'bg-emerald-400' : level > 0.001 ? 'bg-amber-400' : 'bg-zinc-700';

  return (
    <section className={card} data-debug={JSON.stringify(inputs.map(i => i.label))}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={label}>source du son</p>
          <h3 className="mt-1 text-sm font-semibold text-zinc-100">Le son de la machine</h3>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-400">
            L’OP-1 est une <span className="text-zinc-200">carte son USB</span> depuis l’OS #243 : son entrée
            <span className="font-mono text-zinc-200"> Synthétiseur (OP-1)</span> porte son son en numérique,
            sans bruit de masse — elle est choisie d’office quand elle existe. Repli : le câble jack de sa
            sortie vers l’entrée ligne du PC. L’application ne fabrique aucun son : ce que vous écoutez est
            celui de l’appareil.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 text-[11px] font-mono text-zinc-400">
          <span className={`h-2 w-2 rounded-full ${open ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
          {open ? (recording ? 'enregistre' : 'ouvre') : 'fermée'}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="min-w-[16rem] flex-1">
          <span className={label}>entrée ({inputs.length})</span>
          <select
            className={`${select} mt-1`}
            value={deviceId}
            disabled={open}
            onChange={event => setDeviceId(event.target.value)}
            data-shot="line-input-device"
          >
            {inputs.length === 0 && <option value="">entrée par défaut du système</option>}
            {inputs.map(item => (
              <option key={item.deviceId} value={item.deviceId}>
                {item.label || `entrée ${item.deviceId.slice(0, 12)}`}
              </option>
            ))}
          </select>
        </label>
        <button
          className={btn}
          data-shot="line-input-tone"
          onClick={() => {
            void playTestTone().then(result => {
              setNote(result.ok ? 'bip de sortie joué sur le haut-parleur par défaut du PC' : `bip impossible : ${result.reason}`);
            });
          }}
        >test de sortie</button>
        {!open ? (
          <button className={btn} onClick={() => void openLine()} data-shot="line-input-open">ouvrir l’entrée</button>
        ) : (
          <>
            <button className={monitoring ? btnOn : btn} onClick={() => void toggleListening()} data-shot="line-input-listen">
              {monitoring ? 'écoute active' : 'écouter'}
            </button>
            <button className={recording ? btnRec : btn} onClick={() => void toggleRecording()} data-shot="line-input-record">
              {recording ? `arrêter (${seconds.toFixed(1)} s)` : 'enregistrer'}
            </button>
            <button className={btn} onClick={close} data-shot="line-input-close">fermer</button>
          </>
        )}
      </div>

      {!inputs.some(item => isMachineInput(item.label)) && (
        <p className="mt-2 rounded-lg border border-amber-900/60 bg-amber-950/20 p-2 text-[11px] leading-relaxed text-amber-300" data-shot="line-input-no-op1">
          Aucune entrée au nom de la machine. L'OP-1 n'expose que « Haut-parleurs (OP-1) » : côté
          Windows, son entrée <span className="font-mono">Synthétiseur (OP-1)</span> existe mais
          reste inactive. Son → onglet <span className="font-mono">Enregistrement</span> → clic
          droit → <span className="font-mono">Afficher les périphériques désactivés</span> → activer
          <span className="font-mono"> Synthétiseur (OP-1)</span>. Elle apparaîtra ici toute seule.
        </p>
      )}

      {open && (
        <div className="mt-3">
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-950">
            <div
              className={`h-full rounded-full transition-[width] duration-75 ${tone}`}
              style={{ width: `${Math.max(1, Math.min(100, level * 100))}%` }}
            />
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <span className="text-zinc-400">
              {describeLevel(level)} · crête ·{' '}
              <span data-shot="line-input-source">{channels === 2 ? 'stéréo' : 'mono'}</span>
            </span>
            <span className={level > 0.001 ? 'text-emerald-300' : 'text-amber-300'} data-shot="line-input-verdict">{verdict}</span>
          </div>
          {deadInput && (
            <p className="mt-1 text-[11px] font-mono text-red-300" data-shot="line-input-dead">
              cette entrée ne reçoit rien d’exploitable (−48 dBFS ou moins depuis une seconde et demie) :
              la machine n’envoie pas de son ici. Ce n’est pas un réglage de volume de l’application.
            </p>
          )}
          {noise && noise.rms > 1e-5 && (
            <p className="mt-1 text-[11px] font-mono text-zinc-500" data-shot="line-input-noise">
              bruit dominant {noise.dominantHz} Hz ({noise.dominantDbfs} dBFS) · secteur {Math.round(noise.mainsShare * 100)} % · {noise.verdict}
            </p>
          )}
          <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-[11px] font-mono text-zinc-400">
            <input
              type="checkbox"
              checked={humFilter}
              onChange={toggleHumFilter}
              className="h-3.5 w-3.5 accent-cyan-500"
              data-shot="line-input-hum"
            />
            couper le ronflement du secteur (coupe-bandes 50 / 100 / 150 Hz)
          </label>
        </div>
      )}

      {saved && (
        <p className="mt-2 text-[11px] font-mono text-emerald-300" data-shot="line-input-saved">
          écrit : {saved.relative} · {saved.bytes} octets · SHA-256 {saved.sha256.slice(0, 16)}…
        </p>
      )}
      {note && <p className="mt-2 text-[11px] font-mono text-amber-400" data-shot="line-input-note">{note}</p>}
    </section>
  );
};

export default LineInputPanel;
