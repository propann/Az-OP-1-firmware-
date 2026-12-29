import { describe, expect, it } from 'vitest';
import { BinaryStudy, experimentalFilename, HEX_PAGE_BYTES, MAX_BINARY_BYTES, MAX_EDIT_ACTIONS, parseHexInteger } from './binaryStudy';

describe('local binary study', () => {
  it('keeps the original and returned snapshots immutable across edits', () => {
    const source = new Uint8Array([0x12, 0x34, 0x56]);
    const document = new BinaryStudy(source);
    source[0] = 0xff;
    const before = document.exportCopy();
    before[1] = 0x00;
    expect(document.edit(1, 0xAB)).toBe(true);
    expect(document.changes()).toEqual([{offset: 1, before: 0x34, after: 0xAB}]);
    expect(document.exportCopy()).toEqual(new Uint8Array([0x12, 0xAB, 0x56]));
    expect(source).toEqual(new Uint8Array([0xFF, 0x34, 0x56]));
    const editedPage = document.page(0);
    editedPage.fill(0);
    expect(document.read(1)).toBe(0xAB);
    expect(document.isChanged(1)).toBe(true);
  });

  it('undoes multiple edits and handles a byte restored to its original value', () => {
    const doc = new BinaryStudy(new Uint8Array([1, 2]));
    expect(doc.edit(0, 1)).toBe(false);
    expect(doc.canUndo).toBe(false);
    doc.edit(0, 6);
    doc.edit(1, 5);
    doc.edit(0, 1);
    expect(doc.changes()).toEqual([{offset: 1, before: 2, after: 5}]);
    doc.undo();
    expect(doc.changes()).toEqual([{offset: 0, before: 1, after: 6}, {offset: 1, before: 2, after: 5}]);
    doc.undo();
    doc.undo();
    expect(doc.exportCopy()).toEqual(new Uint8Array([1, 2]));
    expect(doc.undo()).toBe(false);
    doc.edit(0, 7);
    doc.reset();
    expect(doc.canUndo).toBe(false);
    expect(doc.changeCount).toBe(0);
  });

  it('returns a bounded final page and a single edited byte in that page', () => {
    const doc = new BinaryStudy(new Uint8Array(HEX_PAGE_BYTES + 3));
    doc.edit(HEX_PAGE_BYTES + 2, 0xFE);
    expect(doc.page(0)).toHaveLength(HEX_PAGE_BYTES);
    expect(doc.page(HEX_PAGE_BYTES)).toEqual(new Uint8Array([0, 0, 0xFE]));
  });

  it('fails safely on out-of-range or malformed offsets and values', () => {
    const doc = new BinaryStudy(new Uint8Array([1]));
    for (const offset of [-1, 1, NaN, 0.1, Infinity]) expect(() => doc.edit(offset, 1)).toThrow();
    for (const value of [-1, 256, NaN, 1.5, Infinity]) expect(() => doc.edit(0, value)).toThrow();
    expect(() => doc.page(-1)).toThrow();
    expect(doc.changeCount).toBe(0);
    expect(() => new BinaryStudy(new Uint8Array(0))).toThrow();
    expect(() => new BinaryStudy(new Uint8Array(MAX_BINARY_BYTES + 1))).toThrow();
    expect(parseHexInteger('ff')).toBe(255);
    expect(parseHexInteger('0x10')).toBe(16);
    for (const text of ['', '16px', '-1', 'ff zz', '000000001']) expect(parseHexInteger(text)).toBeNull();
  });

  it('bounds edit history without mutating state when refused', () => {
    const doc = new BinaryStudy(new Uint8Array([0]));
    for (let i = 0; i < MAX_EDIT_ACTIONS; i++) doc.edit(0, i % 2 + 1);
    const previous = doc.read(0);
    expect(doc.canEdit).toBe(false);
    expect(() => doc.edit(0, 9)).toThrow();
    expect(doc.read(0)).toBe(previous);
    doc.undo();
    expect(doc.canEdit).toBe(true);
  });

  it('never suggests a firmware extension for a derived export', () => {
    expect(experimentalFilename('path/op1_246.op1')).toBe('op1_246-experimental.bin');
    expect(experimentalFilename('C:\\tmp\\OP1_vdk.ldr')).toBe('OP1_vdk-experimental.bin');
    expect(experimentalFilename('')).toBe('binary-experimental.bin');
  });
});
