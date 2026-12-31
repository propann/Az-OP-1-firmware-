import { describe, expect, it } from 'vitest';
import { parseJsonStdout, summarizeRun } from './api';

const run = (over: Partial<{ code: number; stdout: string; stderr: string }> = {}) => (
  { code: 0, stdout: '', stderr: '', ...over }
);

describe('summarizeRun', () => {
  it('résume un succès par sa première ligne', () => {
    expect(summarizeRun(run({ stdout: '{"ok": true}\nreste' }))).toBe('{"ok": true}');
  });

  it('dit « terminé » quand il n’y a rien à dire', () => {
    expect(summarizeRun(run())).toBe('terminé');
  });

  it('remonte l’échec avec le code et la dernière ligne d’erreur', () => {
    const message = summarizeRun(run({ code: 2, stderr: 'avertissement\nValueError: bad crc' }));
    expect(message).toContain('code 2');
    expect(message).toContain('ValueError: bad crc');
  });

  it('affiche l’erreur JSON de op1lab même si stderr est vide', () => {
    expect(summarizeRun(run({code:2,stdout:'{"error":"sortie existante"}'}))).toContain('sortie existante');
  });

  it('tronque les messages trop longs', () => {
    const message = summarizeRun(run({ code: 1, stderr: 'x'.repeat(1000) }));
    expect(message.length).toBeLessThan(300);
  });
});

describe('parseJsonStdout', () => {
  it('lit un objet JSON', () => {
    expect(parseJsonStdout<{ a: number }>('{"a":1}')).toEqual({ a: 1 });
  });

  it('renvoie null pour autre chose', () => {
    expect(parseJsonStdout('pas du json')).toBeNull();
    expect(parseJsonStdout('{cassé')).toBeNull();
  });
});
