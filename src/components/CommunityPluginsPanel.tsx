import React, { useMemo, useState } from 'react';
import { catalogueInfo, catalogueRows, catalogueOptions, emptyCatalogueFilter, filterCatalogue, type CatalogueFilter, type CatalogueRow } from '../editor/communityCatalogue';

const label = 'block text-xs text-zinc-300';
const input = 'mt-1 block w-full min-w-0 bg-zinc-950 border border-zinc-700 rounded p-2 text-sm text-zinc-200';
const button = 'px-3 py-2 rounded border border-cyan-700 bg-cyan-950 text-xs text-cyan-200 disabled:opacity-40';
const unknown = 'Non renseigné';
const formatBytes = (value: number | null) => value === null ? unknown : value.toLocaleString('fr-FR') + ' octets';
const list = (value: string[] | null) => value === null ? unknown : value.length ? value.join(', ') : 'Aucun déclaré';
const pageSize = 24;

const Detail: React.FC<{ row: CatalogueRow }> = ({ row: r }) => {
  const values: [string, string][] = [
    ['Identifiant', r.id], ['Source / canal', r.source + ' / ' + r.channel],
    ['Version source', r.sourceVersion ?? unknown], ['Révision source', r.sourceRef],
    ['Auteur déclaré', r.author ?? unknown], ['Version plugin', r.version ?? unknown],
    ['Catégorie source', r.categoryOriginal ?? unknown], ['Format', r.format + ' · ' + r.formatBasis],
    ['Licence déclarée par module', r.licenseDeclared ?? unknown], ['Licence du dépôt source', r.sourceLicense ?? unknown],
    ['Statut déclaré par auteur', r.authorStatus ?? unknown], ['Qualification locale', 'Non testée — catalogue documentaire'],
    ['Nom de paquet déclaré', r.packageName ?? unknown], ['SHA-256 déclaré du paquet', r.packageSha ?? unknown],
    ['Taille paquet déclarée', formatBytes(r.packageBytes)], ['Mémoire arena déclarée', formatBytes(r.memoryBytes)],
    ['Dépendances déclarées', list(r.requires)], ['Conflits déclarés', list(r.conflicts)],
    ['Cibles déclarées', list(r.targets)], ['Compatibilité déclarée', r.compatibility ?? unknown],
    ['Remplacement déclaré', r.replacement ?? unknown], ['Manifeste source', r.manifest ?? unknown],
    ['Blob du manifeste', r.manifestBlob ?? unknown], ['Fichiers source recensés', list(r.sourceFiles)], ['Tests recensés', list(r.tests)],
  ];
  return <article aria-label="Fiche plugin" className="space-y-3 border border-zinc-700 rounded-xl bg-zinc-950/80 p-4">
    <h3 className="text-lg text-cyan-300 font-bold break-all">{r.name}</h3>
    <p className="text-xs text-amber-300">Les tailles, licences, statuts et compatibilités sont des déclarations du catalogue, non des mesures ou autorisations d’installation. Aucun paquet n’est inclus, téléchargé ou exécuté.</p>
    <dl className="grid gap-2 text-xs">
      {values.map(([key, value]) => <div key={key} className="grid grid-cols-1 sm:grid-cols-[145px_1fr] gap-1 border-b border-zinc-800 pb-1"><dt className="text-zinc-400">{key}</dt><dd className="break-all">{value}</dd></div>)}
      <div><dt className="text-zinc-400">Contrôles revendiqués (déclarations)</dt><dd className="break-all whitespace-pre-wrap">{r.claims === null ? unknown : r.claims.length === 0 ? 'Aucun déclaré' : r.claims.map((claim, index) => <div key={index}>{typeof claim === 'string' ? claim : JSON.stringify(claim)}</div>)}</dd></div>
    </dl>
    <div className="flex flex-wrap gap-2">
      {r.sourceLink && <a className={button} href={r.sourceLink} target="_blank" rel="noopener noreferrer">Source Git épinglée ↗</a>}
      {r.itemLink && <a className={button} href={r.itemLink} target="_blank" rel="noopener noreferrer">Page du plugin ↗</a>}
    </div>
  </article>;
};

export const CommunityPluginsPanel: React.FC = () => {
  const [filter, setFilter] = useState<CatalogueFilter>(emptyCatalogueFilter);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const filtered = useMemo(() => filterCatalogue(catalogueRows, filter), [filter]);
  const selected = filtered.find(r => r.key === selectedKey);
  const maxPage = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  function change(field: keyof CatalogueFilter, value: string) {
    setFilter(prev => ({ ...prev, [field]: value })); setPage(0); setSelectedKey(null);
  }
  return <section aria-label="Catalogue de plugins communautaires" className="border border-zinc-800 bg-zinc-900/80 rounded-xl p-4 space-y-4 font-mono">
    <header className="space-y-2">
      <h2 className="text-lg font-bold text-cyan-300">Catalogue communautaire OP-1</h2>
      <p className="text-xs text-zinc-300">{catalogueRows.length} entrées de 5 instantanés documentaires, datés du {catalogueInfo.asOf}. {catalogueInfo.target}</p>
      <p className="text-xs text-amber-300">Lecture seule hors ligne. Les doublons entre versions restent distincts. Aucune qualification locale, téléchargement ou installation automatique.</p>
    </header>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
      <label className={label}>Recherche nom, identifiant, auteur
        <input aria-label="Recherche plugin" className={input} value={filter.query} onChange={e => change('query', e.target.value)} />
      </label>
      {([['source', 'Source'], ['channel', 'Canal'], ['category', 'Catégorie'], ['format', 'Format']] as const).map(([field, caption]) =>
        <label key={field} className={label}>{caption}<select aria-label={'Filtre ' + caption} className={input} value={filter[field]} onChange={e => change(field, e.target.value)}>
          <option value="">Tous</option>
          {catalogueOptions(catalogueRows, field).map(value => <option key={value} value={value}>{value}</option>)}
        </select></label>)}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <p aria-live="polite" className="text-xs text-zinc-300">{filtered.length} résultat(s) sur {catalogueRows.length}</p>
      <button className={button} onClick={() => { setFilter(emptyCatalogueFilter); setPage(0); setSelectedKey(null); }}>Réinitialiser filtres</button>
    </div>
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-start">
      <div className="space-y-3 min-w-0">
        <ul className="space-y-1">
          {filtered.slice(page * pageSize, (page + 1) * pageSize).map(r =>
            <li key={r.key}><button aria-pressed={selectedKey === r.key} onClick={() => setSelectedKey(r.key)} className={'text-left w-full rounded border p-2 text-xs ' + (selectedKey === r.key ? 'border-cyan-500 bg-cyan-950/50' : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-600')}>
              <span className="font-bold text-sm text-zinc-100 break-all">{r.name}</span>
              <span className="block text-zinc-400 break-all">{r.id} · {r.source} · {r.channel}</span>
              <span className="text-cyan-300">{r.category} · {r.format}</span>
            </button></li>)}
        </ul>
        {filtered.length === 0 && <p className="text-zinc-400 text-xs">Aucun plugin correspondant.</p>}
        <div className="flex gap-2 items-center">
          <button className={button} disabled={page === 0} onClick={() => { setPage(p => p - 1); setSelectedKey(null); }}>Page précédente</button>
          <span className="text-xs">{page + 1}/{maxPage + 1}</span>
          <button className={button} disabled={page >= maxPage} onClick={() => { setPage(p => p + 1); setSelectedKey(null); }}>Page suivante</button>
        </div>
      </div>
      {selected ? <Detail row={selected} /> : <p className="border border-zinc-800 rounded-xl p-4 text-zinc-400 text-sm">Sélectionnez une entrée pour consulter sa provenance et ses métadonnées.</p>}
    </div>
  </section>;
};
