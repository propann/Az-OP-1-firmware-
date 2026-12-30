// Lecture et validation d'un fichier .knl (plugin kennel R246).
// Règles reprises du SDK 3.3.3 :
//  - ext/kennel/docs/plugin-format.md : table complète de l'en-tête de 144 octets ;
//  - synth_sdk/kennel/kn_load.c (header_offset, kn_parse) : l'en-tête est à
//    l'offset 0, ou après le SVG d'écran (et ses chunks de panneau), aligné sur 4 ;
//  - synth_sdk/kennel/kn_boot.c (svg_err) : commandes M L H V C S Z et 4 décimales max.
// Ce module ne fait qu'observer des octets : il n'exécute rien.

export const KNL_MAGIC = 'KNPL';
export const KNL_FORMAT_VERSION = 1;
export const KNL_HEADER_SIZE = 144;
export const MAX_KNL_BYTES = 512 * 1024;
export const SVG_MAX_DECIMALS = 4;
export const SVG_PATH_COMMANDS = 'mlhvcsz';

export type KnlKind = 'synth' | 'fx' | 'feature' | 'inconnu';

export interface KnlHeader {
  magic: string;
  formatVersion: number;
  headerSize: number;
  fileSize: number;
  crc32: number;
  apiVersion: number;
  kind: KnlKind;
  legacyOrder: number;
  typeName: string;
  flags: number;
  defaults: number[];
  page2Defaults: number[];
  textSize: number;
  rodataOffset: number;
  rodataSize: number;
  dataOffset: number;
  dataSize: number;
  bssOffset: number;
  bssSize: number;
  imageSize: number;
  imageAlign: number;
  entryOffset: number;
  screenOffset: number;
  imageFileOffset: number;
  relocOffset: number;
  relocCount: number;
  importOffset: number;
  importCount: number;
  stringsOffset: number;
  stringsSize: number;
  svgOffset: number;
  svgSize: number;
  svgName: number;
  extOffset: number;
}

export interface KnlReport {
  ok: boolean;
  errors: string[];
  warnings: string[];
  headerOffset: number;
  header: KnlHeader | null;
  svg: string | null;
  panelChunks: { code: string; bytes: number }[];
  declaredSavedName: string | null;
  expectedSavedName: string | null;
  extTags: number[];
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** CRC du fichier entier, les 4 octets du champ CRC (header + 12) étant pris comme zéro. */
export function knlCrc(bytes: Uint8Array, headerOffset = 0): number {
  const copy = bytes.slice();
  for (let i = 0; i < 4; i++) if (headerOffset + 12 + i < copy.length) copy[headerOffset + 12 + i] = 0;
  return crc32(copy);
}

const decoder = new TextDecoder('utf-8', { fatal: false });
const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const i16v = (b: Uint8Array, o: number) => { const v = u16(b, o); return v >= 0x8000 ? v - 0x10000 : v; };
const isMagic = (b: Uint8Array, o: number) => b[o] === 0x4b && b[o + 1] === 0x4e && b[o + 2] === 0x50 && b[o + 3] === 0x4c;

function kindOf(v: number): KnlKind { return v === 1 ? 'synth' : v === 2 ? 'fx' : v === 3 ? 'feature' : 'inconnu'; }

function readCString(b: Uint8Array, offset: number, max: number): string {
  let end = offset;
  while (end < offset + max && end < b.length && b[end] !== 0) end++;
  return decoder.decode(b.subarray(offset, end));
}

/** Chunks d'art par panneau : 'K' 'V' code 0 | u32 size | texte | NUL (kn_svgvar.c). */
export function walkPanelChunks(bytes: Uint8Array, start: number): { chunks: { code: string; bytes: number }[]; errors: string[]; end: number } {
  const chunks: { code: string; bytes: number }[] = [];
  const errors: string[] = [];
  let i = start;
  while (i + 8 <= bytes.length && bytes[i] === 0x4b && bytes[i + 1] === 0x56) {
    const code = String.fromCharCode(bytes[i + 2]);
    const size = u32(bytes, i + 4);
    if (bytes[i + 3] !== 0 || size < 10 || i + size > bytes.length || bytes[i + size - 1] !== 0) {
      errors.push(`morceau d’art panneau « ${code} » malformé`);
      return { chunks, errors, end: i };
    }
    chunks.push({ code, bytes: size });
    i += size;
  }
  return { chunks, errors, end: i };
}

/**
 * Même règle que kn_load.c::header_offset : 0 si le fichier commence par KNPL,
 * sinon après le SVG (et ses chunks), aligné sur 4. -1 si introuvable.
 */
export function headerOffset(bytes: Uint8Array): { offset: number; svg: string | null; chunks: { code: string; bytes: number }[]; errors: string[] } {
  if (bytes.length >= 8 && isMagic(bytes, 0)) return { offset: 0, svg: null, chunks: [], errors: [] };
  if (bytes.length === 0 || bytes[0] !== 0x3c) return { offset: -1, svg: null, chunks: [], errors: [] };
  let end = 0;
  while (end < bytes.length && bytes[end] !== 0) end++;
  if (end === bytes.length) return { offset: -1, svg: null, chunks: [], errors: ['SVG sans NUL terminal'] };
  const svg = decoder.decode(bytes.subarray(0, end));
  const walked = walkPanelChunks(bytes, end + 1);
  const aligned = (walked.end + 3) & ~3;
  if (aligned + 8 > bytes.length || !isMagic(bytes, aligned)) {
    return { offset: -1, svg, chunks: walked.chunks, errors: [...walked.errors, `en-tête KNPL absent à l’offset aligné ${aligned}`] };
  }
  return { offset: aligned, svg, chunks: walked.chunks, errors: walked.errors };
}

export function parseKnlHeader(bytes: Uint8Array, offset = 0): KnlHeader {
  if (bytes.length < offset + KNL_HEADER_SIZE) throw new Error('fichier plus court que l’en-tête de 144 octets');
  return {
    magic: String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]),
    formatVersion: u16(bytes, offset + 4),
    headerSize: u16(bytes, offset + 6),
    fileSize: u32(bytes, offset + 8),
    crc32: u32(bytes, offset + 12),
    apiVersion: u16(bytes, offset + 16),
    kind: kindOf(bytes[offset + 18]),
    legacyOrder: bytes[offset + 19],
    typeName: readCString(bytes, offset + 20, 16),
    flags: u32(bytes, offset + 36),
    defaults: [i16v(bytes, offset + 40), i16v(bytes, offset + 42), i16v(bytes, offset + 44), i16v(bytes, offset + 46)],
    page2Defaults: [i16v(bytes, offset + 48), i16v(bytes, offset + 50), i16v(bytes, offset + 52), i16v(bytes, offset + 54)],
    textSize: u32(bytes, offset + 56),
    rodataOffset: u32(bytes, offset + 60),
    rodataSize: u32(bytes, offset + 64),
    dataOffset: u32(bytes, offset + 68),
    dataSize: u32(bytes, offset + 72),
    bssOffset: u32(bytes, offset + 76),
    bssSize: u32(bytes, offset + 80),
    imageSize: u32(bytes, offset + 84),
    imageAlign: u32(bytes, offset + 88),
    entryOffset: u32(bytes, offset + 92),
    screenOffset: u32(bytes, offset + 96),
    imageFileOffset: u32(bytes, offset + 100),
    relocOffset: u32(bytes, offset + 104),
    relocCount: u32(bytes, offset + 108),
    importOffset: u32(bytes, offset + 112),
    importCount: u32(bytes, offset + 116),
    stringsOffset: u32(bytes, offset + 120),
    stringsSize: u32(bytes, offset + 124),
    svgOffset: u32(bytes, offset + 128),
    svgSize: u32(bytes, offset + 132),
    svgName: u32(bytes, offset + 136),
    extOffset: u32(bytes, offset + 140),
  };
}

/** Règles de kn_boot.c::svg_err : commandes M L H V C S Z, et 4 décimales maximum. */
export function svgSubsetErrors(svg: string): string[] {
  const errors: string[] = [];
  if (!svg.startsWith('<')) errors.push('le SVG d’écran doit commencer par <');
  if (svg.includes('\u0000')) errors.push('le SVG d’écran ne doit contenir aucun octet NUL');
  if (svg.length > 64 * 1024) errors.push('SVG d’écran de plus de 64 Kio');
  for (const match of svg.matchAll(/\sd="([^"]*)"/g)) {
    for (const command of match[1]) {
      const lower = command.toLowerCase();
      if (lower >= 'a' && lower <= 'z' && !SVG_PATH_COMMANDS.includes(lower)) {
        errors.push(`commande de tracé « ${command} » absente du parseur R246 (seules M L H V C S Z)`);
        break;
      }
    }
  }
  const tooPrecise = (svg.match(/\d+\.\d+/g) ?? []).find(n => n.split('.')[1].length > SVG_MAX_DECIMALS);
  if (tooPrecise) errors.push(`nombre à plus de ${SVG_MAX_DECIMALS} décimales : ${tooPrecise}`);
  return [...new Set(errors)];
}

const isPowerOfTwo = (n: number) => n > 0 && (n & (n - 1)) === 0;

export interface ValidateOptions {
  expectedId?: string;
  expectedSavedName?: string;
}

export function validateKnl(bytes: Uint8Array, options: ValidateOptions = {}): KnlReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const report: KnlReport = {
    ok: false, errors, warnings, headerOffset: -1, header: null, svg: null,
    panelChunks: [], declaredSavedName: null, expectedSavedName: options.expectedSavedName ?? null, extTags: [],
  };

  if (bytes.length === 0) { errors.push('fichier vide'); return report; }
  if (bytes.length > MAX_KNL_BYTES) { errors.push(`fichier de plus de ${MAX_KNL_BYTES} octets`); return report; }
  if (bytes.length % 4 !== 0) errors.push('taille de fichier non multiple de 4');
  if (bytes.length < 8) { errors.push('fichier trop court pour un en-tête'); return report; }

  const located = headerOffset(bytes);
  report.svg = located.svg;
  report.panelChunks = located.chunks;
  errors.push(...located.errors);
  if (located.svg) errors.push(...svgSubsetErrors(located.svg));
  if (located.offset < 0) return report;

  let header: KnlHeader;
  try { header = parseKnlHeader(bytes, located.offset); } catch (error) { errors.push((error as Error).message); return report; }

  report.header = header;
  report.headerOffset = located.offset;
  report.declaredSavedName = header.typeName || null;

  if (header.magic !== KNL_MAGIC) errors.push(`magic « ${header.magic} » au lieu de ${KNL_MAGIC}`);
  if (header.formatVersion !== KNL_FORMAT_VERSION) errors.push(`format_version ${header.formatVersion} : le loader refuse tout autre que 1`);
  if (header.headerSize < KNL_HEADER_SIZE) errors.push(`header_size ${header.headerSize} < ${KNL_HEADER_SIZE}`);
  if (located.offset + header.headerSize > bytes.length) errors.push('en-tête déclaré hors fichier');
  if (header.fileSize !== bytes.length) errors.push(`file_size ${header.fileSize} différent de la taille lue ${bytes.length}`);
  const computed = knlCrc(bytes, located.offset);
  if (computed !== header.crc32) errors.push(`CRC32 ${header.crc32.toString(16)} ≠ calculé ${computed.toString(16)}`);
  if (header.kind === 'inconnu') errors.push(`kind ${bytes[located.offset + 18]} inconnu (1 synth, 2 fx, 3 feature)`);
  if (header.legacyOrder > 31) errors.push(`legacy_order ${header.legacyOrder} hors 0..31`);
  if (header.typeName.length === 0 || header.typeName.length > 15) errors.push('type_name doit faire 1..15 caractères');
  if (/[^\x20-\x7e]/.test(header.typeName)) errors.push('type_name doit être de l’ASCII imprimable');

  const expectedSaved = options.expectedSavedName ?? (options.expectedId ? options.expectedId.replace(/_/g, ' ') : null);
  if (expectedSaved) {
    report.expectedSavedName = expectedSaved;
    const frozen = header.typeName === 'drum+' && expectedSaved === 'drumplus';
    if (header.typeName !== expectedSaved && !frozen) {
      errors.push(`type_name « ${header.typeName} » ≠ nom sauvegardé attendu « ${expectedSaved} »`);
    }
  }

  if (header.imageSize !== header.dataOffset + header.dataSize) errors.push('image_size ≠ data_offset + data_size');
  if (!isPowerOfTwo(header.imageAlign) || header.imageAlign < 4) errors.push('image_align doit être une puissance de deux ≥ 4');
  if (header.bssOffset < header.imageSize) errors.push('bss_offset inférieur à image_size');
  if (header.imageFileOffset % 4 !== 0) warnings.push('image_file_offset non aligné sur 4');
  if (header.relocCount * 12 > bytes.length) errors.push('table de relocations hors fichier');
  if (header.importCount * 4 > bytes.length) errors.push('table d’imports hors fichier');
  if (header.svgOffset !== 0) warnings.push('svg_offset réservé devrait valoir 0');
  if (header.svgName !== 0xffffffff) warnings.push('svg_name réservé devrait valoir 0xFFFFFFFF');

  if (header.svgSize > 0) {
    if (!located.svg) errors.push('svg_size > 0 mais aucun SVG en tête de fichier');
    else if (located.svg.length + 1 !== header.svgSize) {
      errors.push(`svg_size ${header.svgSize} ≠ longueur du SVG + NUL (${located.svg.length + 1})`);
    }
  } else if (located.svg) {
    errors.push('un SVG est présent mais svg_size vaut 0');
  }

  if (header.extOffset) {
    let i = header.extOffset;
    let guard = 0;
    while (i + 4 <= bytes.length && guard++ < 64) {
      const tag = u16(bytes, i);
      if (tag === 0) break;
      const length = u16(bytes, i + 2);
      report.extTags.push(tag);
      i += 4 + ((length + 3) & ~3);
    }
    if (guard >= 64) warnings.push('table d’extensions anormalement longue');
  }

  report.ok = errors.length === 0;
  return report;
}

export function humanBytes(n: number): string {
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} Kio`;
  return `${(n / (1024 * 1024)).toFixed(2)} Mio`;
}

/**
 * Ce qu'un fichier de plugin est réellement, d'après ses premiers octets.
 * Mesuré sur un firmware Hundekraft 3.3.3 : sur 88 `.knl`, 29 sont des binaires
 * kennel (KNPL) et 59 du XML/SVG — l'extension ne dit donc pas le format.
 */
export type PluginKind = 'kennel' | 'op1r-xml' | 'svg' | 'opmod' | 'inconnu';

export function detectPluginKind(head: Uint8Array | null): PluginKind {
  if (!head || head.length < 4) return 'inconnu';
  const magic = String.fromCharCode(...Array.from(head.slice(0, 4)));
  if (magic === 'KNPL') return 'kennel';
  if (magic === 'OPMD') return 'opmod';
  if (magic.startsWith('<svg')) return 'svg';
  if (magic.startsWith('<?xm')) return 'op1r-xml';
  return 'inconnu';
}
