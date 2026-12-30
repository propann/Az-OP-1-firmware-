import { describe, expect, it } from 'vitest';
// @ts-expect-error module CommonJS sans types, testé à l'exécution
import shared from './shared.cjs';

const { isAllowedUrl, safeName, assertInsidePath, extractCandidates, MAX_CANDIDATES } = shared as {
  isAllowedUrl(v: unknown): boolean;
  safeName(v: unknown, max?: number): string;
  assertInsidePath(root: string, candidate: string): string;
  extractCandidates(html: string, pageUrl: string): { url: string; name: string }[];
  MAX_CANDIDATES: number;
};

describe('isAllowedUrl', () => {
  it('accepte les hôtes officiels en https', () => {
    expect(isAllowedUrl('https://teenage.engineering/downloads/op-1')).toBe(true);
    expect(isAllowedUrl('https://downloads.teenage.engineering/os/op1_246.zip')).toBe(true);
    expect(isAllowedUrl('https://github.com/Hundekraft/op1-workshop')).toBe(true);
  });

  it('refuse tout le reste', () => {
    expect(isAllowedUrl('http://teenage.engineering/x')).toBe(false);
    expect(isAllowedUrl('https://exemple.test/x')).toBe(false);
    expect(isAllowedUrl('https://user:pass@teenage.engineering/x')).toBe(false);
    expect(isAllowedUrl('https://teenage.engineering:8443/x')).toBe(false);
    expect(isAllowedUrl('https://teenage.engineering/../../etc/passwd')).toBe(false);
    expect(isAllowedUrl('file:///etc/passwd')).toBe(false);
    expect(isAllowedUrl(42)).toBe(false);
    expect(isAllowedUrl('')).toBe(false);
  });
});

describe('safeName', () => {
  it('neutralise les caractères dangereux', () => {
    const escaped = safeName('../../etc/passwd');
    expect(escaped).not.toContain('..');
    expect(escaped).not.toContain('/');
    expect(escaped.endsWith('etc_passwd')).toBe(true);
    expect(safeName('op1_246.op1')).toBe('op1_246.op1');
    expect(safeName('...hidden')).toBe('hidden');
    expect(safeName('')).toBe('fichier');
    expect(safeName('a'.repeat(200)).length).toBeLessThanOrEqual(80);
  });
});

describe('assertInsidePath', () => {
  it('accepte un chemin sous la racine', () => {
    expect(assertInsidePath('/tmp/ws', '/tmp/ws/firmware/a.op1')).toContain('firmware');
  });

  it('refuse une évasion', () => {
    expect(() => assertInsidePath('/tmp/ws', '/tmp/ws/../secret')).toThrow();
    expect(() => assertInsidePath('/tmp/ws', '/etc/passwd')).toThrow();
    expect(() => assertInsidePath('/tmp/ws', '/tmp/ws')).toThrow();
  });
});

describe('extractCandidates', () => {
  const page = 'https://teenage.engineering/downloads/op-1';

  it('garde les liens de firmware des hôtes autorisés', () => {
    const html = `
      <a href="/_download/op1_246.zip">op1 246</a>
      <a href="https://downloads.teenage.engineering/os/op1_245.zip">245</a>
      <a href="https://evil.example/op1_999.zip">evil</a>
      <a href="/images/hero.png">image</a>
      <a href="javascript:alert(1)">x</a>
      <a href="/_download/op1_246.zip">doublon</a>`;
    const found = extractCandidates(html, page);
    expect(found).toHaveLength(2);
    expect(found[0].url).toBe('https://teenage.engineering/_download/op1_246.zip');
    expect(found[1].name).toBe('op1_245.zip');
  });

  it('borne le nombre de candidats', () => {
    const html = Array.from({ length: 120 }, (_, i) => `<a href="/os/op1_${i}.zip">x</a>`).join('');
    expect(extractCandidates(html, page).length).toBe(MAX_CANDIDATES);
  });

  it('ignore une page sans lien utile', () => {
    expect(extractCandidates('<a href="/a.png">x</a>', page)).toEqual([]);
  });
});
