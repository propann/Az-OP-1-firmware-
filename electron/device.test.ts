import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error module CommonJS sans types, testé à l'exécution
import device from './device.cjs';

const {
  isPluginFile, pluginId, idIssue, classifyVolume, canSendPlugins, pluginDirectory, planSend, describePlan,
  MAX_PLUGIN_BYTES,
} = device as {
  isPluginFile(v: unknown): boolean;
  pluginId(name: string): string;
  idIssue(name: string): string | null;
  classifyVolume(entries: { name: string; isDirectory: boolean }[]): {
    isOp1: boolean; layout: 'user' | 'firmware' | null; contentDir: string | null; userDirs: string[]; reasons: string[];
  };
  canSendPlugins(classification: { layout: 'user' | 'firmware' | null }): boolean;
  pluginDirectory(root: string, contentDir: string | null): string;
  planSend(
    existing: { name: string; bytes?: number; sha256?: string }[],
    incoming: { name: string; bytes?: number; sha256?: string }[],
    options?: { allowReplace?: boolean },
  ): {
    add: { name: string; warning: string | null }[];
    replace: { name: string }[];
    skip: { name: string }[];
    refused: { name: string; reason: string }[];
  };
  describePlan(plan: { add: unknown[]; replace: unknown[]; skip: unknown[]; refused: unknown[] }): string;
  MAX_PLUGIN_BYTES: number;
};

const dir = (name: string) => ({ name, isDirectory: true });
const file = (name: string) => ({ name, isDirectory: false });

describe('isPluginFile', () => {
  it('accepte .knl et .op1p', () => {
    expect(isPluginFile('content_amp.knl')).toBe(true);
    expect(isPluginFile('dx_bank.OP1P')).toBe(true);
  });

  it('refuse séparateurs, fichiers cachés et erreurs de type', () => {
    expect(isPluginFile('../evil.knl')).toBe(false);
    expect(isPluginFile('a\\b.knl')).toBe(false);
    expect(isPluginFile('.cache.knl')).toBe(false);
    expect(isPluginFile('patch.aif')).toBe(false);
    expect(isPluginFile(null)).toBe(false);
    expect(isPluginFile(' espace.knl')).toBe(false);
  });
});

describe('idIssue', () => {
  it('accepte un identifiant conforme', () => {
    expect(idIssue('content_clouds.knl')).toBeNull();
  });

  it('avertit sans bloquer quand le nom sort du format du chargeur', () => {
    expect(idIssue('Mon Plugin.knl')).toContain('hors format');
    expect(idIssue('abcdefghijklmnop.knl')).toContain('hors format');
  });
});

describe('classifyVolume', () => {
  it('reconnaît un OP-1 (content/ + plugins/)', () => {
    const result = classifyVolume([dir('content'), dir('plugins'), file('OP1_vdk.ldr')]);
    expect(result.isOp1).toBe(true);
    expect(result.contentDir).toBe('content');
    expect(result.reasons.length).toBeGreaterThanOrEqual(2);
  });

  it('reconnaît un OP-1 avec content/ et fichiers .ldr', () => {
    expect(classifyVolume([dir('content'), file('te-boot.ldr'), file('op1.db')]).isOp1).toBe(true);
  });

  it('refuse une clé USB quelconque', () => {
    const result = classifyVolume([dir('DCIM'), file('photo.jpg'), dir('Musique')]);
    expect(result.isOp1).toBe(false);
    expect(result.reasons).toEqual([]);
  });

  it('reconnaît un OP-1 en disk mode réel (album/drum/synth/tape)', () => {
    const result = classifyVolume([dir('album'), dir('drum'), dir('synth'), dir('tape'), dir('System Volume Information')]);
    expect(result.isOp1).toBe(true);
    expect(result.layout).toBe('user');
    expect(result.userDirs).toEqual(['album', 'drum', 'synth', 'tape']);
    expect(result.reasons).toContain('album/ drum/ synth/ tape/');
  });

  it('ne donne pas accès aux plugins en disk mode', () => {
    expect(canSendPlugins(classifyVolume([dir('album'), dir('drum'), dir('synth'), dir('tape')]))).toBe(false);
  });

  it('donne accès aux plugins sur un arbre firmware', () => {
    const result = classifyVolume([dir('content'), dir('plugins'), file('OP1_vdk.ldr')]);
    expect(result.layout).toBe('firmware');
    expect(canSendPlugins(result)).toBe(true);
  });

  it('refuse un dossier vide ou une entrée invalide', () => {
    expect(classifyVolume([]).isOp1).toBe(false);
    // @ts-expect-error entrée volontairement invalide
    expect(classifyVolume(undefined).isOp1).toBe(false);
  });
});

describe('pluginDirectory', () => {
  it('place plugins/ à côté de content/', () => {
    expect(pluginDirectory('/media/OP-1', 'content')).toBe(path.join('/media/OP-1', 'plugins'));
  });

  it('retombe sur la racine sans content/', () => {
    expect(pluginDirectory('/media/OP-1', null)).toBe(path.join('/media/OP-1', 'plugins'));
  });
});

describe('planSend', () => {
  const existing = [
    { name: 'content_amp.knl', bytes: 1000, sha256: 'aa' },
    { name: 'content_arc.knl', bytes: 1000, sha256: 'bb' },
  ];

  it('ajoute un plugin absent', () => {
    const plan = planSend(existing, [{ name: 'content_clouds.knl', bytes: 2000, sha256: 'cc' }]);
    expect(plan.add.map(i => i.name)).toEqual(['content_clouds.knl']);
    expect(plan.refused).toEqual([]);
  });

  it('ignore un fichier identique déjà présent', () => {
    const plan = planSend(existing, [{ name: 'content_amp.knl', bytes: 1000, sha256: 'aa' }]);
    expect(plan.skip.map(i => i.name)).toEqual(['content_amp.knl']);
    expect(plan.replace).toEqual([]);
  });

  it('refuse de remplacer sans confirmation', () => {
    const plan = planSend(existing, [{ name: 'content_amp.knl', bytes: 1000, sha256: 'zz' }]);
    expect(plan.refused[0].reason).toContain('confirmation');
    expect(plan.replace).toEqual([]);
  });

  it('remplace quand c’est demandé, en gardant la trace de l’ancien', () => {
    const plan = planSend(existing, [{ name: 'content_amp.knl', bytes: 1200, sha256: 'zz' }], { allowReplace: true });
    expect(plan.replace).toHaveLength(1);
    expect((plan.replace[0] as unknown as { previous: string }).previous).toBe('aa');
  });

  it('refuse un fichier trop gros ou mal nommé', () => {
    const plan = planSend([], [
      { name: 'gros.knl', bytes: MAX_PLUGIN_BYTES + 1 },
      { name: 'note.txt', bytes: 10 },
    ]);
    expect(plan.refused).toHaveLength(2);
    expect(plan.add).toEqual([]);
  });

  it('borne le nombre de plugins par envoi', () => {
    const many = Array.from({ length: 65 }, (_, i) => ({ name: `p${i}.knl`, bytes: 10 }));
    expect(planSend([], many).refused[0].reason).toContain('64');
  });

  it('résume le plan en une ligne', () => {
    const plan = planSend(existing, [{ name: 'content_clouds.knl', bytes: 10 }]);
    expect(describePlan(plan)).toContain('1 ajout(s)');
  });
});

describe('pluginId', () => {
  it('retire l’extension', () => {
    expect(pluginId('content_clouds.knl')).toBe('content_clouds');
    expect(pluginId('bank.OP1P')).toBe('bank');
  });
});
