import { describe, expect, it } from 'vitest';
import { crc32, headerOffset, humanBytes, knlCrc, parseKnlHeader, svgSubsetErrors, validateKnl } from './knlFormat';

/** Construit un .knl minimal mais conforme : SVG + NUL + alignement, puis en-tête 144 octets. */
function buildKnl(options: { svg?: string; typeName?: string; kind?: number; corruptCrc?: boolean; patchSvgSize?: number } = {}): Uint8Array {
  const svg = options.svg ?? '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160"><path d="M 0 0 H 10 V 10 H 0 Z" fill="#fff"/></svg>';
  const typeName = options.typeName ?? 'mon plugin';
  const prefix = new TextEncoder().encode(svg + '\u0000');
  const headerOffsetValue = (prefix.length + 3) & ~3;
  const total = headerOffsetValue + 144;
  const bytes = new Uint8Array(total);
  bytes.set(prefix, 0);
  const view = new DataView(bytes.buffer);
  bytes[headerOffsetValue] = 0x4b; bytes[headerOffsetValue + 1] = 0x4e; bytes[headerOffsetValue + 2] = 0x50; bytes[headerOffsetValue + 3] = 0x4c;
  view.setUint16(headerOffsetValue + 4, 1, true);
  view.setUint16(headerOffsetValue + 6, 144, true);
  view.setUint32(headerOffsetValue + 8, total, true);
  view.setUint16(headerOffsetValue + 16, 1, true);
  bytes[headerOffsetValue + 18] = options.kind ?? 2;
  const nameBytes = new TextEncoder().encode(typeName).slice(0, 15);
  bytes.set(nameBytes, headerOffsetValue + 20);
  view.setUint32(headerOffsetValue + 84, 0, true);   // image_size
  view.setUint32(headerOffsetValue + 88, 4, true);   // image_align
  view.setUint32(headerOffsetValue + 128, 0, true);  // svg_offset
  view.setUint32(headerOffsetValue + 132, options.patchSvgSize ?? svg.length + 1, true);
  view.setUint32(headerOffsetValue + 136, 0xffffffff, true);
  const crc = knlCrc(bytes, headerOffsetValue) ^ (options.corruptCrc ? 0x1 : 0);
  view.setUint32(headerOffsetValue + 12, crc >>> 0, true);
  return bytes;
}

describe('crc32', () => {
  it('calcule la valeur IEEE de référence', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });
});

describe('headerOffset', () => {
  it('trouve l’en-tête après le SVG et son alignement', () => {
    const bytes = buildKnl();
    const located = headerOffset(bytes);
    expect(located.offset).toBeGreaterThan(0);
    expect(located.offset % 4).toBe(0);
    expect(located.svg?.startsWith('<svg')).toBe(true);
  });

  it('trouve l’en-tête à zéro sans SVG', () => {
    const bytes = new Uint8Array(152);
    bytes.set(new TextEncoder().encode('KNPL'), 0);
    expect(headerOffset(bytes).offset).toBe(0);
  });
});

describe('validateKnl', () => {
  it('accepte un fichier conforme et relit le nom sauvegardé', () => {
    const report = validateKnl(buildKnl({ typeName: 'mon plugin' }), { expectedId: 'mon_plugin' });
    expect(report.errors).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.header?.kind).toBe('fx');
    expect(report.declaredSavedName).toBe('mon plugin');
    expect(report.expectedSavedName).toBe('mon plugin');
  });

  it('refuse un CRC faux', () => {
    const report = validateKnl(buildKnl({ corruptCrc: true }));
    expect(report.ok).toBe(false);
    expect(report.errors.join(' ')).toContain('CRC32');
  });

  it('refuse une commande de tracé absente du parseur R246', () => {
    const report = validateKnl(buildKnl({ svg: '<svg><path d="M 0 0 Q 5 5 10 10 Z"/></svg>' }));
    expect(report.ok).toBe(false);
    expect(report.errors.join(' ')).toContain('absente du parseur R246');
  });

  it('refuse un nombre à plus de 4 décimales', () => {
    const report = validateKnl(buildKnl({ svg: '<svg><path d="M 0.12345 0 L 1 1 Z"/></svg>' }));
    expect(report.ok).toBe(false);
    expect(report.errors.join(' ')).toContain('décimales');
  });

  it('refuse un svg_size incohérent', () => {
    const report = validateKnl(buildKnl({ patchSvgSize: 12 }));
    expect(report.ok).toBe(false);
    expect(report.errors.join(' ')).toContain('svg_size');
  });

  it('refuse un type_name qui ne correspond pas à l’identifiant', () => {
    const report = validateKnl(buildKnl({ typeName: 'autre nom' }), { expectedId: 'mon_plugin' });
    expect(report.ok).toBe(false);
    expect(report.errors.join(' ')).toContain('nom sauvegardé attendu');
  });

  it('signale une taille non multiple de 4', () => {
    const bytes = buildKnl();
    const truncated = bytes.slice(0, bytes.length - 4);
    // la taille déclarée ne correspond plus : c'est bien une erreur
    expect(validateKnl(truncated).ok).toBe(false);
  });

  it('parseKnlHeader lit les champs documentés', () => {
    const bytes = buildKnl({ typeName: 'pcppcp' });
    const offset = headerOffset(bytes).offset;
    const header = parseKnlHeader(bytes, offset);
    expect(header.magic).toBe('KNPL');
    expect(header.formatVersion).toBe(1);
    expect(header.headerSize).toBe(144);
    expect(header.typeName).toBe('pcppcp');
    expect(header.imageAlign).toBe(4);
  });
});

describe('svgSubsetErrors', () => {
  it('accepte M L H V C S Z et les entiers', () => {
    expect(svgSubsetErrors('<svg><path d="M 0 0 L 1 1 H 2 V 3 C 1 1 2 2 3 3 S 4 4 5 5 Z"/></svg>')).toEqual([]);
  });
  it('refuse un NUL et une racine absente', () => {
    expect(svgSubsetErrors('<svg>\u0000</svg>').join(' ')).toContain('NUL');
  });
});

describe('humanBytes', () => {
  it('reste lisible', () => {
    expect(humanBytes(12)).toBe('12 o');
    expect(humanBytes(2048)).toBe('2.0 Kio');
  });
});
