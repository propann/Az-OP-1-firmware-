import React, { useEffect, useRef, useState } from 'react';
import { BinaryStudy, experimentalFilename, HEX_PAGE_BYTES, hexByte, hexOffset, MAX_BINARY_BYTES, parseHexInteger } from '../editor/binaryStudy';

const control = 'rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-mono text-zinc-100';
const button = 'rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-100 hover:bg-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed';

export const BinaryStudyPanel: React.FC = () => {
  const [study, setStudy] = useState<BinaryStudy | null>(null);
  const [name, setName] = useState('');
  const [page, setPage] = useState(0);
  const [offset, setOffset] = useState('0');
  const [value, setValue] = useState('00');
  const [status, setStatus] = useState('');
  const [reading, setReading] = useState(false);
  const [, refresh] = useState(0);
  const loadSequence = useRef(0);

  useEffect(() => () => { loadSequence.current++; }, []);

  const changed = () => refresh(x => x + 1);
  const openBytes = (fileName: string, bytes: Uint8Array) => {
    const next = new BinaryStudy(bytes);
    setStudy(next);
    setName(fileName);
    setPage(0);
    setOffset('0');
    setValue(hexByte(next.read(0)));
    setStatus(`Copie en mémoire : ${fileName} (${next.length.toLocaleString('fr-FR')} octets).`);
  };

  const openFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file || study?.changeCount) return;
    if (!file.size || file.size > MAX_BINARY_BYTES) {
      setStatus('Fichier refusé : taille maximale 32 Mio, fichier non vide requis.');
      return;
    }
    const sequence = ++loadSequence.current;
    setReading(true);
    try {
      const buffer = await file.arrayBuffer();
      if (sequence !== loadSequence.current) return;
      openBytes(file.name, new Uint8Array(buffer));
    } catch (error) {
      if (sequence === loadSequence.current) setStatus(error instanceof Error ? error.message : 'Lecture impossible.');
    } finally {
      if (sequence === loadSequence.current) setReading(false);
    }
  };

  const selectOffset = (n: number) => {
    if (!study) return;
    setPage(Math.floor(n / HEX_PAGE_BYTES) * HEX_PAGE_BYTES);
    setOffset(hexOffset(n));
    setValue(hexByte(study.read(n)));
  };

  const offsetN = parseHexInteger(offset);
  const offsetValid = study !== null && offsetN !== null && offsetN < study.length;
  const valueN = /^[0-9a-f]{2}$/i.test(value.trim()) ? Number.parseInt(value, 16) : null;

  const apply = () => {
    if (!study || offsetN === null || valueN === null || !offsetValid) {
      setStatus('Offset valide et octet hexadécimal de deux chiffres requis.');
      return;
    }
    try {
      setStatus(study.edit(offsetN, valueN) ? 'Un octet remplacé dans la copie.' : 'Octet déjà identique.');
      setPage(Math.floor(offsetN / HEX_PAGE_BYTES) * HEX_PAGE_BYTES);
      changed();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Modification refusée.');
    }
  };

  const updateAfterHistory = (message: string) => {
    if (study && offsetN !== null && offsetValid) setValue(hexByte(study.read(offsetN)));
    changed();
    setStatus(message);
  };

  const exportEdited = () => {
    if (!study?.changeCount) return;
    const bytes = study.exportCopy();
    const url = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: 'application/octet-stream' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = experimentalFilename(name);
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('Copie expérimentale exportée. Aucun contrôle de démarrage, CRC ou signature effectué.');
  };

  const bytes = study?.page(page) ?? new Uint8Array();
  const rows = Array.from({ length: Math.ceil(bytes.length / 16) }, (_, i) => bytes.slice(i * 16, i * 16 + 16));
  const edits = study?.changes() ?? [];

  return (
    <section aria-label="Éditeur hexadécimal local" className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      <div>
        <h2 className="text-xl font-mono font-bold text-cyan-300">Éditeur hexadécimal — étude locale</h2>
        <p className="mt-1 text-sm text-zinc-400">Ouvrez une copie (.op1, .ldr ou autre binaire) puis remplacez des octets précis. L'original reste intact, aucune donnée n'est envoyée ni enregistrée par cet éditeur. Travail en mémoire pour la session.</p>
        <p className="mt-2 text-sm text-amber-300">Étude expérimentale uniquement : aucune décompression ni réparation du conteneur, CRC ou signature. N’installer aucun fichier issu de cet éditeur sur un OP-1.</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-zinc-400">Fichier local (32 Mio max.)
          <input type="file" aria-label="Ouvrir un binaire local" disabled={reading || !!study?.changeCount} onChange={openFile} className={control} />
        </label>
        <button type="button" className={button} disabled={reading || !!study?.changeCount} onClick={() => openBytes('fixture-synthetique.bin', Uint8Array.from({ length: 270 }, (_, i) => i & 0xff))}>Charger une fixture synthétique</button>
        {reading && <span className="text-xs text-zinc-400">Lecture en cours…</span>}
        {!!study?.changeCount && <span className="text-xs text-amber-300">Réinitialisez les modifications avant d’ouvrir un autre fichier.</span>}
      </div>
      {study && (
        <>
          <div className="flex flex-wrap gap-3 text-xs font-mono text-zinc-300">
            <span className="break-all">{name}</span>
            <span>{study.length.toLocaleString('fr-FR')} octets</span>
            <strong className="text-cyan-300">{study.changeCount} octet(s) modifié(s)</strong>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-xs text-zinc-400">Offset HEX
              <input aria-label="Offset HEX" autoComplete="off" value={offset} onChange={e => setOffset(e.target.value)} className={control} maxLength={10} />
            </label>
            <button type="button" className={button} disabled={!offsetValid} onClick={() => { if (offsetN !== null && offsetValid) selectOffset(offsetN); }}>Lire / aller</button>
            <label className="flex flex-col gap-1 text-xs text-zinc-400">Nouvel octet HEX
              <input aria-label="Nouvel octet HEX" autoComplete="off" value={value} onChange={e => setValue(e.target.value)} className={`${control} w-24`} maxLength={2} />
            </label>
            <button type="button" className={button} disabled={!offsetValid || valueN === null || !study.canEdit} onClick={apply}>Appliquer à la copie</button>
            <button type="button" className={button} disabled={!study.canUndo} onClick={() => { if (study.undo()) updateAfterHistory('Dernière modification annulée.'); }}>Annuler</button>
            <button type="button" className={button} disabled={!study.canUndo && !study.changeCount} onClick={() => { study.reset(); updateAfterHistory('Copie restaurée à l’identique.'); }}>Réinitialiser</button>
            <button type="button" className={button} disabled={!study.changeCount} onClick={exportEdited}>Exporter copie .bin</button>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className={button} disabled={page === 0} onClick={() => setPage(p => p - HEX_PAGE_BYTES)}>← Page</button>
            <span className="text-xs font-mono text-zinc-400">0x{hexOffset(page)} – 0x{hexOffset(page + bytes.length - 1)}</span>
            <button type="button" className={button} disabled={page + HEX_PAGE_BYTES >= study.length} onClick={() => setPage(p => p + HEX_PAGE_BYTES)}>Page →</button>
          </div>
          <div className="overflow-x-auto rounded-lg border border-zinc-800 bg-black">
            <table aria-label="Octets et texte ASCII" className="w-full min-w-max text-left text-xs font-mono">
              <thead className="text-zinc-400"><tr><th scope="col" className="px-3 py-2">Offset</th>{Array.from({ length: 16 }, (_, i) => <th scope="col" className="px-1 text-center" key={i}>{i.toString(16).toUpperCase()}</th>)}<th scope="col" className="px-3">ASCII</th></tr></thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={page + i * 16} className="border-t border-zinc-900">
                    <th scope="row" className="px-3 font-normal text-zinc-400">0x{hexOffset(page + i * 16)}</th>
                    {Array.from({ length: 16 }, (_, col) => {
                      if (col >= row.length) return <td key={col} />;
                      const index = page + i * 16 + col;
                      return <td key={col} className="p-0.5"><button type="button" aria-label={`Offset ${hexOffset(index)} : ${hexByte(row[col])}`} aria-pressed={offsetValid && offsetN === index} onClick={() => selectOffset(index)} className={`px-1 py-1 hover:bg-zinc-700 ${study.isChanged(index) ? 'bg-amber-950 text-amber-300' : 'text-zinc-100'} ${offsetValid && offsetN === index ? 'outline outline-cyan-400' : ''}`}>{hexByte(row[col])}</button></td>;
                    })}
                    <td className="px-3 whitespace-pre text-zinc-400">{Array.from(row, b => b >= 32 && b <= 126 ? String.fromCharCode(b) : '.').join('')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="text-sm font-bold text-zinc-200">Différence avec l’original ({edits.length})</h3>
          {!edits.length ? <p className="text-xs text-zinc-400">Aucune modification.</p> : (
            <div className="max-h-44 overflow-y-auto rounded-lg border border-zinc-800">
              <table className="w-full text-left text-xs font-mono">
                <thead className="text-zinc-400"><tr><th className="px-2 py-1">Offset</th><th>Avant</th><th>Après</th></tr></thead>
                <tbody>{edits.map(edit => <tr key={edit.offset} className="border-t border-zinc-800"><td><button className="px-2 py-1 text-cyan-300 underline" type="button" onClick={() => selectOffset(edit.offset)}>0x{hexOffset(edit.offset)}</button></td><td className="text-zinc-300">{hexByte(edit.before)}</td><td className="text-amber-300">{hexByte(edit.after)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </>
      )}
      <p role="status" aria-live="polite" className="text-xs text-zinc-300">{status}</p>
    </section>
  );
};
