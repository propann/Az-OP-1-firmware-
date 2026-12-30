import { describe, expect, it } from 'vitest';
import {
  buildCommand, emptyScreenSvg, knlFileName, savedName, scaffoldFiles, symbolFor,
  validateManifest, validatePluginId,
} from './pluginSpec';
import { svgSubsetErrors } from './knlFormat';

describe('validatePluginId', () => {
  it('accepte les identifiants conformes', () => {
    for (const id of ['amp', 'in_a_room', 'az-drive', 'a1']) expect(validatePluginId(id)).toEqual([]);
  });

  it('refuse ce que pack.py refuse', () => {
    expect(validatePluginId('')).not.toEqual([]);
    expect(validatePluginId('MonPlugin')).not.toEqual([]);
    expect(validatePluginId('un_identifiant_trop_long')).not.toEqual([]);
    expect(validatePluginId('1abc')).not.toEqual([]);
    expect(validatePluginId('abc_')).not.toEqual([]);
    expect(validatePluginId('a__b')).not.toEqual([]);
    expect(validatePluginId('a b')).not.toEqual([]);
  });
});

describe('noms', () => {
  it('dérive le nom sauvegardé de l’identifiant', () => {
    expect(savedName('in_a_room')).toBe('in a room');
    expect(savedName('drumplus')).toBe('drum+');   // exception figée du SDK
    expect(knlFileName('az_drive')).toBe('az_drive.knl');
    expect(symbolFor('az-drive', 'ENGINE')).toBe('ENGINE_az_drive');
  });
});

describe('scaffoldFiles', () => {
  it('produit un manifeste valide et les sources attendues', () => {
    const files = scaffoldFiles({ id: 'mon_fx', kind: 'fx', author: 'atelier', withScreen: true });
    const paths = files.map(f => f.path);
    expect(paths).toContain('plugin.json');
    expect(paths).toContain('mon_fx.c');
    expect(paths).toContain('mon_fx.svg');
    expect(paths).toContain('README.md');

    const manifestRaw = files.find(f => f.path === 'plugin.json')!.content;
    const manifest = JSON.parse(manifestRaw);
    expect(validateManifest(manifest)).toEqual([]);
    expect(manifest.name).toBe('mon_fx');
    expect(manifest.kind).toBe('fx');
    expect(manifest.screen).toEqual({ svg: 'mon_fx.svg', symbol: 'SCREEN_mon_fx' });
    expect(manifest.defaults).toBeUndefined();
  });

  it('ajoute defaults pour un synthé et omet l’écran si demandé', () => {
    const files = scaffoldFiles({ id: 'mon_synth', kind: 'synth', author: 'atelier', withScreen: false });
    const manifest = JSON.parse(files.find(f => f.path === 'plugin.json')!.content);
    expect(manifest.defaults).toEqual([16384, 16384, 16384, 16384]);
    expect(manifest.screen).toBeUndefined();
    expect(files.some(f => f.path.endsWith('.svg'))).toBe(false);
  });

  it('écrit un SVG d’écran vide conforme au sous-ensemble R246', () => {
    expect(svgSubsetErrors(emptyScreenSvg())).toEqual([]);
    expect(emptyScreenSvg()).toContain('width="320"');
  });

  it('refuse un identifiant invalide au lieu de générer du faux', () => {
    expect(() => scaffoldFiles({ id: 'Bad Id', kind: 'fx', author: 'x', withScreen: false })).toThrow();
  });

  it('expose la commande de packaging du SDK', () => {
    expect(buildCommand('mon_fx', '/srv/op1/toolchain')).toContain('pack.py synth_sdk/plugins/mon_fx');
  });
});

describe('validateManifest', () => {
  const base = {
    name: 'ok', kind: 'fx', symbol: 'ENGINE_ok', sources: ['ok.c'], loadable: true,
  };

  it('accepte un manifeste minimal', () => {
    expect(validateManifest(base)).toEqual([]);
  });

  it('refuse kind, symbol, sources et loadable incohérents', () => {
    expect(validateManifest({ ...base, kind: 'effet' })).not.toEqual([]);
    expect(validateManifest({ ...base, symbol: 'engine ok' })).not.toEqual([]);
    expect(validateManifest({ ...base, sources: [] })).not.toEqual([]);
    expect(validateManifest({ ...base, sources: ['../evil.c'] })).not.toEqual([]);
    expect(validateManifest({ ...base, loadable: false })).not.toEqual([]);
    expect(validateManifest(null)).toEqual(['manifeste non objet']);
  });

  it('n’autorise saved_name que pour la liste figée', () => {
    expect(validateManifest({ ...base, saved_name: 'autre' })).not.toEqual([]);
    expect(validateManifest({ ...base, name: 'drumplus', saved_name: 'drum+' })).toEqual([]);
  });

  it('borne defaults à quatre entiers 0..32767', () => {
    expect(validateManifest({ ...base, defaults: [0, 1, 2, 3] })).toEqual([]);
    expect(validateManifest({ ...base, defaults: [0, 1, 2] })).not.toEqual([]);
    expect(validateManifest({ ...base, defaults: [0, 1, 2, 40000] })).not.toEqual([]);
  });
});
