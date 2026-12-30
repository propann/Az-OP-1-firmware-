import { describe, expect, it } from 'vitest';
import { entryCategory, filterStudioFeed, feedFromCatalogue, feedStats, normalizeEntry, parseFeed, safeFeedUrl, FEED_KIND } from './pluginFeed';
import { buildPreparationPlan, planHeadline } from './preparationPlan';
import type { FeedEntry } from './pluginFeed';

const entry = (over: Partial<FeedEntry> = {}): FeedEntry => ({
  id: 'mon_fx', name: 'Mon FX', source: 'Hundekraft', channel: 'stable', version: '1',
  kind: 'fx', format: 'knl', bytes: 1024, arenaBytes: 2048, sha256: 'a'.repeat(64),
  requires: [], conflicts: [], pageUrl: null, packageUrl: null, ...over,
});

describe('safeFeedUrl', () => {
  it('accepte les hôtes connus en https', () => {
    expect(safeFeedUrl('https://github.com/Hundekraft/op1-workshop')?.hostname).toBe('github.com');
    expect(safeFeedUrl('https://api.github.com/repos/x/y')?.hostname).toBe('api.github.com');
  });

  it('refuse tout le reste', () => {
    expect(safeFeedUrl('http://github.com/x')).toBeNull();
    expect(safeFeedUrl('https://exemple.test/x')).toBeNull();
    expect(safeFeedUrl('https://user:pass@github.com/x')).toBeNull();
    expect(safeFeedUrl('https://github.com:8443/x')).toBeNull();
    expect(safeFeedUrl('https://github.com/../etc/passwd')).toBeNull();
    expect(safeFeedUrl(42)).toBeNull();
  });
});

describe('parseFeed', () => {
  it('accepte un flux conforme et compte les rejets', () => {
    const feed = parseFeed({
      schema: 1, kind: FEED_KIND, entries: [
        { id: 'a', name: 'A', source: 'Hundekraft', channel: 'stable', kind: 'fx', format: 'knl' },
        { id: 'b', name: 'B', source: 'Hundekraft', channel: 'stable' },
        { id: 'b', name: 'B bis', source: 'Hundekraft', channel: 'stable' },
        { id: 'ID_INVALIDE', name: 'X' },
      ],
    });
    expect(feed.entries).toHaveLength(2);
    expect(feed.rejected).toHaveLength(2);
    expect(feed.rejected[0].reason).toContain('doublon');
  });

  it('refuse un schéma ou un kind inattendus', () => {
    expect(parseFeed({ schema: 2, kind: FEED_KIND, entries: [] }).entries).toHaveLength(0);
    expect(parseFeed({ schema: 1, kind: 'autre', entries: [] }).rejected[0].reason).toContain('kind');
    expect(parseFeed('texte').rejected[0].reason).toContain('non objet');
  });

  it('normalise une entrée et borne les champs', () => {
    const { entry: good } = normalizeEntry({ id: 'amp', name: 'Amp', kind: 'synth', sha256: 'B'.repeat(64), bytes: 999, arenaBytes: -4 });
    expect(good?.sha256).toBe('b'.repeat(64));
    expect(good?.bytes).toBe(999);
    expect(good?.arenaBytes).toBeNull();
    expect(normalizeEntry({ id: 'un_identifiant_bien_trop_long' }).reason).toContain('id');
  });
});

describe('feedFromCatalogue', () => {
  it('convertit le catalogue local sans jeter', () => {
    const feed = feedFromCatalogue();
    expect(feed.entries.length).toBeGreaterThan(100);
    expect(feedStats(feed).sources.length).toBeGreaterThan(1);
    expect(feed.entries.every(e => /^[a-z0-9_-]{1,15}$/.test(e.id))).toBe(true);
  });
});

describe('catégories affichées', () => {
  it('conserve les catégories réelles sans deviner le genre du plugin', () => {
    const feed = feedFromCatalogue();
    expect(feed.entries.some(e => entryCategory(e)==='seq')).toBe(true);
    expect(feed.entries.some(e => entryCategory(e)==='drum')).toBe(true);
    expect(feed.entries.some(e => entryCategory(e)==='feature')).toBe(true);
    expect(entryCategory(entry({kind:'inconnu',name:'Beat machine'}))).toBe('other');
    const filtered=filterStudioFeed(feed.entries,{query:'',category:'synth',channel:'stable',source:'Hundekraft'});
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every(e=>entryCategory(e)==='synth'&&e.channel==='stable'&&e.source==='Hundekraft')).toBe(true);
    expect(filterStudioFeed(feed.entries,{query:'zzzzz-inexistant',category:'',channel:'',source:''})).toHaveLength(0);
  });
});

describe('buildPreparationPlan', () => {
  it('accepte une sélection saine', () => {
    const plan = buildPreparationPlan({ entries: [entry(), entry({ id: 'autre_fx' })], archiveSha256: 'b'.repeat(64) });
    expect(plan.ok).toBe(true);
    expect(plan.blockers).toEqual([]);
    expect(plan.sums.declaredArenaBytes).toBe(4096);
    expect(plan.steps).toHaveLength(6);
    expect(planHeadline(plan)).toContain('prêt');
  });

  it('bloque au-delà de la limite d’arène', () => {
    const plan = buildPreparationPlan({ entries: [entry({ arenaBytes: 7 * 1024 * 1024 })] });
    expect(plan.ok).toBe(false);
    expect(plan.blockers.join(' ')).toContain('limite');
  });

  it('bloque sur une dépendance absente ou un conflit déclaré', () => {
    const missing = buildPreparationPlan({ entries: [entry({ requires: ['absent'] })] });
    expect(missing.ok).toBe(false);
    expect(missing.missingDependencies).toEqual([{ module: 'mon_fx', requires: 'absent' }]);

    const conflict = buildPreparationPlan({ entries: [entry({ conflicts: ['autre_fx'] }), entry({ id: 'autre_fx' })] });
    expect(conflict.ok).toBe(false);
    expect(conflict.declaredConflicts).toHaveLength(1);
  });

  it('avertit quand une empreinte ou une arène manque', () => {
    const plan = buildPreparationPlan({ entries: [entry({ sha256: null, arenaBytes: null })] });
    expect(plan.ok).toBe(true);
    expect(plan.warnings.join(' ')).toContain('SHA-256');
    expect(plan.sums.unknownArena).toEqual(['mon_fx']);
  });

  it('signale un identifiant invalide et un format non préparable', () => {
    const plan = buildPreparationPlan({ entries: [entry({ id: 'BadId', format: 'opmod' })] });
    expect(plan.ok).toBe(false);
    expect(plan.unsupportedFormats).toEqual([{ module: 'BadId', format: 'opmod' }]);
  });
});
