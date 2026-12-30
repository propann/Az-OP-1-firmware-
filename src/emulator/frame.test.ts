import { describe, expect, it } from 'vitest';
import { frameToRgba } from './frame';

/** Construit une frame RGB565 de test. */
function makeFrame(values: number[]): ArrayBuffer {
  const buffer = new ArrayBuffer(values.length * 2);
  const view = new Uint16Array(buffer);
  values.forEach((value, index) => { view[index] = value; });
  return buffer;
}

describe('frames de l’émulateur', () => {
  it('tourne d’un quart de tour : 2 × 3 devient 3 × 2', () => {
    const frame = frameToRgba(makeFrame([0, 0, 0, 0, 0, 0]), 2, 3);
    expect(frame.width).toBe(3);
    expect(frame.height).toBe(2);
    expect(frame.data).toHaveLength(3 * 2 * 4);
  });

  it('place le coin haut-gauche en haut-droite (rotation horaire)', () => {
    // 2 × 2 : un pixel blanc en (0,0), le reste noir.
    const frame = frameToRgba(makeFrame([0xffff, 0, 0, 0]), 2, 2);
    const topRight = (0 * frame.width + (frame.width - 1)) * 4;
    expect(Array.from(frame.data.slice(topRight, topRight + 4))).toEqual([255, 255, 255, 255]);
    const topLeft = 0;
    expect(Array.from(frame.data.slice(topLeft, topLeft + 4))).toEqual([0, 0, 0, 255]);
  });

  it('décode le rouge, le vert et le bleu purs du RGB565', () => {
    // 0xF800 = rouge, 0x07E0 = vert, 0x001F = bleu.
    const frame = frameToRgba(makeFrame([0xf800, 0x07e0, 0x001f]), 3, 1);
    expect(Array.from(frame.data.slice(0, 4))).toEqual([255, 0, 0, 255]);
    expect(Array.from(frame.data.slice(4, 8))).toEqual([0, 255, 0, 255]);
    expect(Array.from(frame.data.slice(8, 12))).toEqual([0, 0, 255, 255]);
  });

  it('ne jette pas sur une frame trop courte', () => {
    const frame = frameToRgba(new ArrayBuffer(4), 320, 160);
    expect(frame.width).toBe(160);
    expect(frame.data).toHaveLength(320 * 160 * 4);
    expect(frame.data[0]).toBe(0);
  });

  it('accepte une vue typée autant qu’un ArrayBuffer', () => {
    const view = new Uint8Array(makeFrame([0xffff]));
    const frame = frameToRgba(view, 1, 1);
    expect(Array.from(frame.data)).toEqual([255, 255, 255, 255]);
  });
});
