// La machine, dessinée avec le vrai panneau de l'OP-1.
//
// Le dessin vient du panneau SVG de op1emu (MIT, voir public/op1/LICENSE-op1emu.txt) : 1204 × 434,
// avec les positions réelles des contrôles (`layout.json`). On ne redessine donc rien à la main :
// on pose l'image, puis on allume par-dessus ce que l'appareil envoie.
//
// Ce que l'appareil pilote : les touches tenues, la position des quatre encodeurs, et l'écran du
// firmware choisi, affiché exactement dans la découpe de l'écran (231 × 115,5 pour du 320 × 160).

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { frameToRgba } from '../emulator/frame';
import { ENCODERS, type EncoderId } from '../midi/keyLayout';
import {
  DISPLAY, ENCODER_CENTERS, ENCODER_RADIUS, PANEL_HEIGHT, PANEL_KEYS, PANEL_WIDTH,
  encoderArcPath, panelKeyForNote, toPercent,
} from '../midi/panelGeometry';

interface Op1MachineProps {
  /** Contenu de l'écran, déjà prêt à afficher (data-URI du SVG du firmware). */
  screen: React.ReactNode;
  /** Notes MIDI actuellement tenues sur l'appareil. */
  notes: number[];
  /** Position des encodeurs, 0..100. */
  encoders: Record<EncoderId, number>;
  /** Légende sous l'écran (nom du fichier d'écran, par exemple). */
  caption?: string;
  /** Joue une note depuis le clavier dessiné (l'atelier la passe au moteur de synthèse). */
  onPlayNote?: (note: number) => void;
  /**
   * Dernière image de l'émulateur. Quand elle existe, elle remplace le SVG du firmware dans la
   * découpe : c'est alors la mémoire vidéo du vrai cœur émulé, pas un dessin.
   */
  emulatorFrame?: { width: number; height: number; pixels: ArrayBuffer } | null;
}

/** Dessine une frame RGB565 de l'émulateur, tournée et convertie par `frameToRgba`. */
const EmulatorCanvas: React.FC<{ frame: { width: number; height: number; pixels: ArrayBuffer } }> = ({ frame }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const converted = frameToRgba(frame.pixels, frame.width, frame.height);
    canvas.width = converted.width;
    canvas.height = converted.height;
    // createImageData plutôt que new ImageData : les types du DOM exigent un tableau non partagé.
    const image = context.createImageData(converted.width, converted.height);
    image.data.set(converted.data);
    context.putImageData(image, 0, 0);
  }, [frame]);

  return <canvas ref={ref} className="h-full w-full" data-emulator-frame />;
};

const ENCODER_COLORS: Record<EncoderId, string> = ENCODERS.reduce((accumulator, encoder) => {
  accumulator[encoder.id] = encoder.color;
  return accumulator;
}, {} as Record<EncoderId, string>);

export const Op1Machine: React.FC<Op1MachineProps> = ({ screen, notes, encoders, caption, onPlayNote, emulatorFrame }) => {
  // Notes tenues à la souris : elles ne viennent pas de l'appareil, mais on les montre pareil.
  const [pointerNotes, setPointerNotes] = useState<number[]>([]);
  const releaseTimers = useRef<number[]>([]);

  useEffect(() => () => { releaseTimers.current.forEach(timer => window.clearTimeout(timer)); }, []);

  const press = useCallback((note: number) => {
    releaseTimers.current.forEach(timer => window.clearTimeout(timer));
    releaseTimers.current = [];
    setPointerNotes(previous => (previous.includes(note) ? previous : [...previous, note]));
    // L'audio peut refuser de démarrer (pas de sortie, contexte bloqué) : la touche doit
    // quand même s'allumer, sinon l'écran donne l'impression que le clic n'a rien fait.
    try { onPlayNote?.(note); } catch { /* visuel prioritaire */ }
    // Un clic rapide doit rester visible : la note s'éteint 900 ms après le relâchement.
    releaseTimers.current.push(window.setTimeout(() => {
      setPointerNotes(previous => previous.filter(item => item !== note));
    }, 900));
  }, [onPlayNote]);

  const allNotes = [...new Set([...notes, ...pointerNotes])];
  const lit = new Set(allNotes.map(note => panelKeyForNote(note)?.name).filter(Boolean) as string[]);
  const held = allNotes
    .map(note => panelKeyForNote(note))
    .filter((key): key is NonNullable<typeof key> => key !== null)
    .map(key => key.name);

  return (
    <section className="rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-800/40 to-zinc-950 p-3 sm:p-4">
      <div
        className="relative mx-auto w-full max-w-[1204px] select-none"
        style={{ aspectRatio: `${PANEL_WIDTH} / ${PANEL_HEIGHT}` }}
      >
        <img
          src="./op1/panel.svg"
          alt="panneau de l’OP-1 : écran, quatre encodeurs, clavier de 24 touches"
          className="absolute inset-0 h-full w-full"
          draggable={false}
        />

        {/* Écran : la découpe réelle du panneau, ratio 2:1 comme les 320 × 160 de l'appareil.
            L'émulateur, quand il tourne, prend la place du SVG : c'est du vécu, pas du dessin. */}
        <div className="absolute overflow-hidden bg-black" style={toPercent(DISPLAY)}>
          {emulatorFrame ? <EmulatorCanvas frame={emulatorFrame} /> : screen}
        </div>

        {/* Touches tenues : on allume la touche dessinée, sans la redessiner. */}
        {PANEL_KEYS.map(key => {
          const on = lit.has(key.name);
          return (
            <div
              key={key.name}
              title={`${key.name} · note ${key.note}`}
              data-key={key.name}
              onClick={onPlayNote ? () => press(key.note) : undefined}
              className={`absolute transition-all duration-75 ${key.black ? 'rounded-full' : 'rounded-[10px]'} ${
                onPlayNote ? 'cursor-pointer' : ''
              } ${
                on
                  ? key.black
                    ? 'bg-cyan-300/85 shadow-[0_0_10px_rgba(34,211,238,0.9)] ring-1 ring-cyan-200'
                    : 'bg-cyan-400/75 shadow-[0_0_12px_rgba(34,211,238,0.9)] ring-1 ring-cyan-200'
                  : ''
              }`}
              style={toPercent(key)}
            />
          );
        })}

        {/* Encodeurs : un arc de course autour du cercle, de butée à butée. */}
        <svg
          viewBox={`0 0 ${PANEL_WIDTH} ${PANEL_HEIGHT}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {ENCODER_CENTERS.map(center => {
            const value = encoders[center.id];
            return (
              <g key={center.id}>
                <circle
                  cx={center.x}
                  cy={center.y}
                  r={ENCODER_RADIUS}
                  fill="none"
                  stroke="rgba(0,0,0,0.28)"
                  strokeWidth={3}
                />
                {/* Un liseré sombre dessous : sans lui l'encodeur blanc disparaît sur le panneau. */}
                <path
                  d={encoderArcPath(center.x, center.y, ENCODER_RADIUS, value / 100)}
                  fill="none"
                  stroke="rgba(0,0,0,0.55)"
                  strokeWidth={6}
                  strokeLinecap="round"
                />
                <path
                  d={encoderArcPath(center.x, center.y, ENCODER_RADIUS, value / 100)}
                  fill="none"
                  stroke={ENCODER_COLORS[center.id]}
                  strokeWidth={3.4}
                  strokeLinecap="round"
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div data-machine-legend className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-mono text-zinc-500">
        <span>{caption ?? '320 × 160'}</span>
        <span className="text-zinc-400">
          {held.length > 0 ? `tenues : ${held.join(' ')}` : 'aucune touche tenue'}
        </span>
        <span className="text-zinc-500">
          {ENCODERS.map(encoder => `${encoder.label}:${encoders[encoder.id]}`).join('  ')}
        </span>
      </div>
    </section>
  );
};

export default Op1Machine;
