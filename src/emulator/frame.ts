// Conversion des frames de l'émulateur pour l'affichage.
//
// L'émulateur envoie du RGB565 (2 octets par pixel) et rend le panneau **tourné d'un quart de
// tour** : 200 × 400 pour un écran qui se lit en 320 × 160 de travers. La rotation est donc faite
// ici, une fois, plutôt que par du CSS qui déformerait l'image.

export interface RgbaFrame {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** Étale un canal 5 ou 6 bits sur 8 bits sans perdre le blanc. */
const expand5 = (value: number) => (value << 3) | (value >> 2);
const expand6 = (value: number) => (value << 2) | (value >> 4);

/**
 * RGB565 → RGBA, avec rotation d'un quart de tour dans le sens horaire.
 * Une frame d'entrée 200 × 400 ressort en 400 × 200, prête pour la découpe 2:1 du panneau.
 */
export function frameToRgba(pixels: ArrayBuffer | ArrayBufferView, width: number, height: number): RgbaFrame {
  const buffer = pixels instanceof ArrayBuffer
    ? pixels
    : (pixels.buffer.slice(pixels.byteOffset, pixels.byteOffset + pixels.byteLength) as ArrayBuffer);
  const count = Math.max(0, width * height);
  const source = new Uint16Array(buffer, 0, Math.min(count, Math.floor(buffer.byteLength / 2)));

  const outWidth = height;
  const outHeight = width;
  const data = new Uint8ClampedArray(outWidth * outHeight * 4);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const value = source[y * width + x] ?? 0;
      // Rotation horaire : la colonne de gauche devient la ligne du haut.
      const dx = height - 1 - y;
      const dy = x;
      const index = (dy * outWidth + dx) * 4;
      data[index] = expand5((value >> 11) & 0x1f);
      data[index + 1] = expand6((value >> 5) & 0x3f);
      data[index + 2] = expand5(value & 0x1f);
      data[index + 3] = 255;
    }
  }

  return { width: outWidth, height: outHeight, data };
}
