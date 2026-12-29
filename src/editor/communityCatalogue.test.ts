import { describe, expect, it } from 'vitest';
import { catalogueRows, catalogueOptions, emptyCatalogueFilter, filterCatalogue, safeSourceUrl } from './communityCatalogue';

describe('community catalogue snapshot', () => {
  it('retains all 351 rows and all five source/channel snapshots independently', () => {
    expect(catalogueRows).toHaveLength(351);
    expect(new Set(catalogueRows.map(r => r.key)).size).toBe(351);
    expect(new Set(catalogueRows.map(r => r.source + ':' + r.channel)).size).toBe(5);
    expect(filterCatalogue(catalogueRows, { ...emptyCatalogueFilter, source: 'Hundekraft', channel: 'stable' })).toHaveLength(95);
    expect(filterCatalogue(catalogueRows, { ...emptyCatalogueFilter, source: 'Hundekraft', channel: 'beta' })).toHaveLength(121);
  });
  it('searches name, qualified id and author; filters independently', () => {
    const rows = filterCatalogue(catalogueRows, { ...emptyCatalogueFilter, query: '  LSF/BITSY ', format: 'knl', category: 'fx' });
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe('Bitsy'); expect(rows[0].packageBytes).toBe(20868);
    expect(rows[0].memoryBytes).toBe(72826); expect(rows[0].author).toBe('lessavyfav');
    expect(rows[0].licenseDeclared).toBe('GPL 3.0 or later');
    expect(filterCatalogue(catalogueRows, { ...emptyCatalogueFilter, query: 'nonexistent' })).toEqual([]);
  });
  it('preserves unknown vs empty claims and separates declarations from catalogue format', () => {
    const wavetable = catalogueRows.find(r => r.id === 'wavetable' && r.channel === 'stable')!;
    expect(wavetable.claims).toEqual([]); expect(wavetable.conflicts).toBeNull();
    const op1r = catalogueRows.find(r => r.source === 'op1r source SDK' && r.id === 'aether')!;
    expect(op1r.format).toBe('op1p (SDK)'); expect(op1r.packageName).toBeNull(); expect(op1r.claims).toBeNull();
    const acid = catalogueRows.find(r => r.source === 'op1-sdk' && r.id === 'acid')!;
    expect(acid.authorStatus).toBe('sim-verified'); expect(acid.conflicts).toEqual([]);
    expect(acid.claims?.length).toBeGreaterThan(0);
    expect(catalogueOptions(catalogueRows, 'format')).toContain('opmod');
  });
  it('permits only known documentary source URLs, not direct binary links', () => {
    expect(safeSourceUrl('https://github.com/Hundekraft/op1-workshop/blob/abc/release.json')).not.toBeNull();
    expect(safeSourceUrl('https://oplug1.dev/lsf/bitsy/')).not.toBeNull();
    for (const url of ['javascript:alert(1)', 'http://github.com/foo/bar', 'https://github.com.evil.test/foo',
      'https://evil@github.com/foo', 'https://github.com/foo/bar/releases/download/1/p.knl',
      'https://github.com/foo/bar/raw/main/a.json', 'https://oplug1.dev/lsf/plugin.opmod'])
      expect(safeSourceUrl(url)).toBeNull();
  });
});
