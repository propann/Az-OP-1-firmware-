import { describe, expect, it } from 'vitest';
import { compareToManifest, missingFromCatalog, parseCatalog, parseManifest } from './hundekraft';

const catalog = (over: Record<string, unknown> = {}) => JSON.stringify({
  schema: 1,
  base: 'kennel30-plugins',
  synths: [
    {
      id: 'wavetable', marker: 21252, name: 'Wavetable', file: 'wavetable.knl',
      type: 'wavetable + analog filter', color: 'blue', needs: [],
      controls: [{ name: 'Wave', description: 'Morph through eight wave shapes' }],
    },
  ],
  effects: [{ id: 'washer', marker: 21254, name: 'Washer', file: 'washer.knl', needs: ['wavetable'] }],
  utilities: [{ id: 'file', name: 'File', file: 'file.knl', needs: [] }],
  op1r_plugins: [{ id: 'supersaw', kind: 'synth', name: 'Supersaw', file: 'supersaw.knl', needs: [] }],
  ...over,
});

describe('parseCatalog', () => {
  it('lit un catalogue schéma 1 et compte chaque famille', () => {
    const report = parseCatalog(catalog());
    expect(report.schema).toBe(1);
    expect(report.base).toBe('kennel30-plugins');
    expect(report.counts).toMatchObject({ synth: 1, fx: 1, util: 1, op1r: 1 });
    expect(report.entries[0]).toMatchObject({ id: 'wavetable', kind: 'synth', marker: 21252 });
    expect(report.entries[0].controls[0].name).toBe('Wave');
    expect(report.issues).toEqual([]);
  });

  it('refuse un schéma inconnu et un JSON cassé', () => {
    expect(parseCatalog(catalog({ schema: 2 })).issues.join(' ')).toContain('schéma 2');
    expect(parseCatalog('{cassé').issues).toContain('JSON illisible');
  });

  it('signale un identifiant dupliqué', () => {
    const duplicate = parseCatalog(catalog({
      effects: [{ id: 'wavetable', name: 'Doublon', file: 'wavetable.knl', needs: [] }],
    }));
    expect(duplicate.issues.join(' ')).toContain('id dupliqué');
  });

  it('signale un marqueur hors plage et un fichier mal nommé', () => {
    const bad = parseCatalog(catalog({
      synths: [
        { id: 'wavetable', marker: 0x4000, file: 'autre.knl', needs: [] },
      ],
    }));
    expect(bad.issues.join(' ')).toContain('marqueur');
    expect(bad.issues.join(' ')).toContain('ne porte pas l’identifiant');
  });

  it('signale une dépendance absente du catalogue', () => {
    const report = parseCatalog(catalog({
      effects: [{ id: 'washer', name: 'Washer', file: 'washer.knl', needs: ['fantome'] }],
    }));
    expect(report.issues.join(' ')).toContain('fantome');
  });

  it('liste les fichiers attendus mais absents', () => {
    const report = parseCatalog(catalog());
    expect(missingFromCatalog(report, ['Wavetable.KNL'])).toEqual(['washer.knl', 'file.knl', 'supersaw.knl']);
  });
});

describe('parseManifest', () => {
  const manifest = (over: Record<string, unknown> = {}) => JSON.stringify({
    title: 'OP-1 R246 custom firmware (synth SDK)',
    original: { name: 'op1_246.op1', sha256: 'c5315218f825f143b415ca554516541898abee843d3a236df0b54c04e1fb13a9' },
    patched_files: [{ path: 'OP1_vdk.ldr', orig_sha256: 'a'.repeat(64), result_sha256: 'b'.repeat(64) }],
    added_files: [{ path: 'content/display/amp.svg', blob: 'files/content_display_amp.svg', sha256: 'c'.repeat(64) }],
    ...over,
  });

  it('regroupe patchs et ajouts', () => {
    const report = parseManifest(manifest());
    expect(report.files).toHaveLength(2);
    expect(report.files[0]).toMatchObject({ path: 'OP1_vdk.ldr', origin: 'patch' });
    expect(report.files[1]).toMatchObject({ path: 'content/display/amp.svg', origin: 'ajout' });
    expect(report.originalName).toBe('op1_246.op1');
    expect(report.issues).toEqual([]);
  });

  it('signale un SHA-256 mal formé et un chemin absolu', () => {
    const report = parseManifest(manifest({
      patched_files: [{ path: '/etc/passwd', result_sha256: 'zz' }],
    }));
    expect(report.issues.join(' ')).toContain('SHA-256 mal formé');
    expect(report.issues.join(' ')).toContain('chemin non relatif');
  });

  it('accepte un manifest vide sans jeter', () => {
    const report = parseManifest(JSON.stringify({}));
    expect(report.files).toEqual([]);
    expect(compareToManifest(report, []).summary).toBe('manifest vide');
  });
});

describe('compareToManifest', () => {
  it('confirme les fichiers identiques et nomme les écarts', () => {
    const report = parseManifest(JSON.stringify({
      patched_files: [{ path: 'OP1_vdk.ldr', result_sha256: 'b'.repeat(64) }],
      added_files: [{ path: 'content/display/amp.svg', sha256: 'c'.repeat(64) }],
    }));
    const comparison = compareToManifest(report, [
      { path: 'OP1_vdk.ldr', sha256: 'b'.repeat(64) },
      { path: 'content/display/amp.svg', sha256: 'd'.repeat(64) },
    ]);
    expect(comparison.conform).toEqual(['OP1_vdk.ldr']);
    expect(comparison.mismatch).toHaveLength(1);
    expect(comparison.summary).toContain('1/2');
  });
});
