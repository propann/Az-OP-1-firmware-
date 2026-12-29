// Local study only: an arbitrary binary is not a validated OP-1 firmware.
export const MAX_BINARY_BYTES = 32 * 1024 * 1024;
export const MAX_EDIT_ACTIONS = 4096;
export const HEX_PAGE_BYTES = 256;

export interface ByteChange {
  offset: number;
  before: number;
  after: number;
}

export const hexByte = (n: number): string => n.toString(16).padStart(2, '0').toUpperCase();
export const hexOffset = (n: number): string => n.toString(16).padStart(8, '0').toUpperCase();

export function parseHexInteger(text: string): number | null {
  const clean = text.trim().replace(/^0x/i, '');
  if (!/^[0-9a-f]{1,8}$/i.test(clean)) return null;
  return Number.parseInt(clean, 16);
}

export function experimentalFilename(name: string): string {
  const base = name.replace(/^.*[\\/]/, '').replace(/\.[^.]*$/, '').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  return `${base || 'binary'}-experimental.bin`;
}

/** Holds a private immutable baseline and a bounded sparse edit overlay. */
export class BinaryStudy {
  readonly #original: Uint8Array;
  readonly #edits = new Map<number, number>();
  readonly #history: Array<{ offset: number; before: number }> = [];

  constructor(bytes: Uint8Array) {
    if (bytes.length === 0 || bytes.length > MAX_BINARY_BYTES) {
      throw new RangeError('Fichier vide ou supérieur à 32 Mio.');
    }
    this.#original = new Uint8Array(bytes);
  }

  get length(): number { return this.#original.length; }
  get changeCount(): number { return this.#edits.size; }
  get canUndo(): boolean { return this.#history.length > 0; }
  get canEdit(): boolean { return this.#history.length < MAX_EDIT_ACTIONS; }

  #checkOffset(offset: number): void {
    if (!Number.isInteger(offset) || offset < 0 || offset >= this.length) {
      throw new RangeError('Offset hors du fichier.');
    }
  }

  read(offset: number): number {
    this.#checkOffset(offset);
    return this.#edits.get(offset) ?? this.#original[offset];
  }

  #write(offset: number, value: number): void {
    if (value === this.#original[offset]) this.#edits.delete(offset);
    else this.#edits.set(offset, value);
  }

  edit(offset: number, value: number): boolean {
    this.#checkOffset(offset);
    if (!Number.isInteger(value) || value < 0 || value > 255) {
      throw new RangeError('Un octet doit être compris entre 00 et FF.');
    }
    const before = this.read(offset);
    if (before === value) return false;
    if (!this.canEdit) throw new RangeError('Limite d’historique atteinte : annulez ou réinitialisez.');
    this.#history.push({ offset, before });
    this.#write(offset, value);
    return true;
  }

  undo(): boolean {
    const last = this.#history.pop();
    if (!last) return false;
    this.#write(last.offset, last.before);
    return true;
  }

  reset(): void {
    this.#edits.clear();
    this.#history.length = 0;
  }

  page(offset: number): Uint8Array {
    this.#checkOffset(offset);
    const end = Math.min(offset + HEX_PAGE_BYTES, this.length);
    const result = this.#original.slice(offset, end);
    for (let i = offset; i < end; i++) {
      const replacement = this.#edits.get(i);
      if (replacement !== undefined) result[i - offset] = replacement;
    }
    return result;
  }

  isChanged(offset: number): boolean {
    this.#checkOffset(offset);
    return this.#edits.has(offset);
  }

  changes(): ByteChange[] {
    return [...this.#edits.entries()].sort(([a], [b]) => a - b).map(([offset, after]) => ({
      offset, before: this.#original[offset], after,
    }));
  }

  exportCopy(): Uint8Array {
    const output = this.#original.slice();
    for (const [offset, value] of this.#edits) output[offset] = value;
    return output;
  }
}
