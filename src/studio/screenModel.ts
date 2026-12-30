// Canevas d'écran OP-1 : 320 × 160 unités logiques, 1 bit (allumé / éteint).
// Sources : SDK 3.3.3 ext/kennel/docs/screen-art.md (dimensions, échelles de
// panneau) et synth_sdk/display/pixel_svg.py (rectangles disjoints, un seul
// M/Z par tracé car le parseur R246 traite un MOVE ultérieur comme un LINE).

export const CANVAS_WIDTH = 320;
export const CANVAS_HEIGHT = 160;

export interface PanelInfo {
  id: 'a' | 'b' | 'c2' | 'd';
  label: string;
  width: number;
  height: number;
  scale: number;
}

/** Panneaux réels et leur échelle de rendu du canevas logique. */
export const PANELS: readonly PanelInfo[] = [
  { id: 'a', label: '8-bit « A »', width: 320, height: 156, scale: 1 },
  { id: 'b', label: 'SSD1963 « B »', width: 376, height: 188, scale: 1203 / 1024 },
  { id: 'c2', label: 'C2', width: 376, height: 188, scale: 1203 / 1024 },
  { id: 'd', label: 'défaut', width: 400, height: 200, scale: 1.25 },
];

export class ScreenCanvas {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8Array;

  constructor(width = CANVAS_WIDTH, height = CANVAS_HEIGHT) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
      throw new Error('dimensions de canevas invalides');
    }
    this.width = width;
    this.height = height;
    this.pixels = new Uint8Array(width * height);
  }

  index(x: number, y: number): number { return y * this.width + x; }
  inside(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.width && y < this.height; }
  get(x: number, y: number): number { return this.inside(x, y) ? this.pixels[this.index(x, y)] : 0; }
  set(x: number, y: number, on = 1): this {
    if (this.inside(x, y)) this.pixels[this.index(x, y)] = on ? 1 : 0;
    return this;
  }
  toggle(x: number, y: number): this { return this.set(x, y, this.get(x, y) ? 0 : 1); }
  clear(): this { this.pixels.fill(0); return this; }
  fill(): this { this.pixels.fill(1); return this; }
  invert(): this { for (let i = 0; i < this.pixels.length; i++) this.pixels[i] ^= 1; return this; }

  /** Segment de Bresenham, bornes incluses. */
  line(x0: number, y0: number, x1: number, y1: number): this {
    let x = Math.round(x0), y = Math.round(y0);
    const ex = Math.round(x1), ey = Math.round(y1);
    const dx = Math.abs(ex - x), dy = Math.abs(ey - y);
    const sx = x < ex ? 1 : -1, sy = y < ey ? 1 : -1;
    let error = dx - dy;
    for (;;) {
      this.set(x, y);
      if (x === ex && y === ey) break;
      const e2 = 2 * error;
      if (e2 > -dy) { error -= dy; x += sx; }
      if (e2 < dx) { error += dx; y += sy; }
    }
    return this;
  }

  rect(x0: number, y0: number, x1: number, y1: number): this {
    const ax = Math.round(Math.min(x0, x1)), ay = Math.round(Math.min(y0, y1));
    const bx = Math.round(Math.max(x0, x1)), by = Math.round(Math.max(y0, y1));
    this.line(ax, ay, bx, ay).line(bx, ay, bx, by).line(bx, by, ax, by).line(ax, by, ax, ay);
    return this;
  }

  fillRect(x0: number, y0: number, x1: number, y1: number): this {
    const ax = Math.round(Math.min(x0, x1)), ay = Math.round(Math.min(y0, y1));
    const bx = Math.round(Math.max(x0, x1)), by = Math.round(Math.max(y0, y1));
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) this.set(x, y);
    return this;
  }

  clone(): ScreenCanvas {
    const copy = new ScreenCanvas(this.width, this.height);
    copy.pixels.set(this.pixels);
    return copy;
  }

  countInk(): number {
    let n = 0;
    for (let i = 0; i < this.pixels.length; i++) n += this.pixels[i];
    return n;
  }

  isEmpty(): boolean { return this.countInk() === 0; }

  /** Import depuis un dessin texte : `#` allumé, tout le reste éteint. */
  static fromRows(rows: readonly string[]): ScreenCanvas {
    const height = rows.length;
    const width = rows.reduce((n, row) => Math.max(n, row.length), 0);
    const canvas = new ScreenCanvas(Math.max(1, width), Math.max(1, height));
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (row[x] === '#') canvas.set(x, y);
    });
    return canvas;
  }

  toRows(): string[] {
    const rows: string[] = [];
    for (let y = 0; y < this.height; y++) {
      let row = '';
      for (let x = 0; x < this.width; x++) row += this.get(x, y) ? '#' : '.';
      rows.push(row);
    }
    return rows;
  }
}

export interface PackedRect { x0: number; y0: number; x1: number; y1: number }

/**
 * Rectangles maximaux disjoints, façon pixel_svg.py::rectangles : chaque
 * rectangle est un tracé simple (un seul M/Z), ce que R246 sait remplir.
 */
export function packRectangles(canvas: ScreenCanvas): PackedRect[] {
  const used = new Uint8Array(canvas.width * canvas.height);
  const out: PackedRect[] = [];
  const on = (x: number, y: number) => canvas.get(x, y) === 1 && !used[y * canvas.width + x];
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (!on(x, y)) continue;
      let width = 0;
      let bestArea = 0, bestW = 0, bestH = 0;
      let maxHeight = canvas.height - y;
      while (x + width < canvas.width && on(x + width, y)) {
        let h = y;
        while (h < canvas.height && on(x + width, h)) h++;
        maxHeight = Math.min(maxHeight, h - y);
        width++;
        if (width * maxHeight > bestArea) { bestArea = width * maxHeight; bestW = width; bestH = maxHeight; }
      }
      if (!bestArea) continue;
      for (let yy = y; yy < y + bestH; yy++) {
        for (let xx = x; xx < x + bestW; xx++) used[yy * canvas.width + xx] = 1;
      }
      out.push({ x0: x, y0: y, x1: x + bestW, y1: y + bestH });
    }
  }
  return out;
}

/** Un rectangle en tracé fermé, uniquement M H V Z, coordonnées entières. */
export function rectPath(rect: PackedRect): string {
  const { x0, y0, x1, y1 } = rect;
  return `M ${x0} ${y0} H ${x1} V ${y1} H ${x0} Z`;
}

export interface SvgOptions {
  /** Couleur des pixels allumés ; le fond reste noir (écran OP-1). */
  ink?: string;
  /** Largeur/hauteur déclarées dans le SVG (unités logiques par défaut). */
  width?: number;
  height?: number;
}

/**
 * SVG compatible R246 : racine aux dimensions logiques, fond noir, un tracé
 * fermé par rectangle. Aucune décimale, donc la limite de 4 est tenue par
 * construction.
 */
export function canvasToSvg(canvas: ScreenCanvas, options: SvgOptions = {}): string {
  const ink = options.ink ?? '#fff';
  const width = options.width ?? canvas.width;
  const height = options.height ?? canvas.height;
  const rects = packRectangles(canvas);
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="#000"/>`,
  ];
  if (rects.length) {
    parts.push(`<path fill="${ink}" d="${rects.map(rectPath).join(' ')}"/>`);
  }
  parts.push('</svg>', '');
  return parts.join('\n');
}

/** En-tête C d'un bitmap 1 bit, ligne par ligne, MSB d'abord. */
export function canvasToCHeader(canvas: ScreenCanvas, symbol: string): string {
  const stride = Math.ceil(canvas.width / 8);
  const bytesPerRow = stride;
  const lines: string[] = [];
  for (let y = 0; y < canvas.height; y++) {
    const row: number[] = [];
    for (let b = 0; b < bytesPerRow; b++) {
      let value = 0;
      for (let bit = 0; bit < 8; bit++) {
        const x = b * 8 + bit;
        if (canvas.get(x, y)) value |= 0x80 >> bit;
      }
      row.push(value);
    }
    lines.push('    ' + row.map(v => `0x${v.toString(16).padStart(2, '0')}`).join(', ') + ',');
  }
  return [
    `/* ${symbol} : ${canvas.width} × ${canvas.height}, 1 bit par pixel, ${stride} octet(s) par ligne.`,
    ' * Généré par l\'atelier OP-1 ; relire avant intégration dans un plugin. */',
    `static const unsigned char ${symbol}[${canvas.height * bytesPerRow}] = {`,
    ...lines,
    '};',
    '',
  ].join('\n');
}

/** Échelle d'un panneau appliquée aux coordonnées logiques (aperçu seulement). */
export function panelScale(panel: PanelInfo, x: number, y: number): { x: number; y: number } {
  return { x: x * panel.scale, y: y * panel.scale };
}

/** Palette des encodeurs de l'OP-1 (bleu, vert, blanc, rouge), reprise des tokens
 *  publics du OP-1 Design Kit (squarewave-studio, brouillon v0.2.0) : utile pour
 *  colorer les éléments liés à un knob avant aplatissement en 1 bit. */
export const ENCODER_COLORS = ['#698eff', '#00ed95', '#ffffff', '#ff423f'] as const;

/** Zone sûre conseillée (haut, droite, bas, gauche) : le bas de l'OLED est coupé
 *  sur plusieurs panneaux, cf. docs/screen-art.md « OLED bottom margin ». */
export const SAFE_AREA = { top: 8, right: 8, bottom: 16, left: 8 } as const;

export function insideSafeArea(x: number, y: number): boolean {
  return x >= SAFE_AREA.left && y >= SAFE_AREA.top
    && x < CANVAS_WIDTH - SAFE_AREA.right && y < CANVAS_HEIGHT - SAFE_AREA.bottom;
}

/** Nombre de pixels allumés hors de la zone sûre : un avertissement, pas un refus. */
export function inkOutsideSafeArea(canvas: ScreenCanvas): number {
  let n = 0;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) if (canvas.get(x, y) && !insideSafeArea(x, y)) n++;
  }
  return n;
}
