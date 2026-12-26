// Hollis's navy wool. His collar, his cuffs and the foot of his coat have a dark woven band of gold lozenges between two
// gold braids.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { mulberry } from '../../util';

type Cloth = 'wool' | 'cuff' | 'coat' | 'collar' | 'lapel' | 'pages' | 'stock';
const cache = new Map<Cloth, CanvasTexture>();

/** Enamel on the two leaves of the book pin. The gutter divides the
 * texture in half so that the initial and the star face one another. */
function illuminate(c: CanvasRenderingContext2D) {
  c.fillStyle = '#fff0c4';
  c.fillRect(0, 0, 384, 256);
  for (const left of [0, 192]) {
    const gilt = '#ad6725', ink = '#46241e', red = '#942431';
    c.save(); c.translate(left, 0);
    c.strokeStyle = gilt; c.lineWidth = 4;
    c.strokeRect(12, 12, 168, 232);
    for (const x of [12, 180]) for (const y of [12, 244]) {
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4);
      c.fillStyle = red; c.fillRect(-7, -7, 14, 14); c.restore();
    }
    if (!left) {
      c.fillStyle = red; c.fillRect(26, 32, 70, 84);
      c.fillStyle = '#ffdf85';
      for (const x of [40, 71]) {
        c.fillRect(x, 46, 11, 56);
        for (const y of [42, 99]) c.fillRect(x - 6, y, 23, 7);
      }
      c.fillRect(46, 71, 30, 7);
    } else {
      c.save(); c.translate(96, 75); c.fillStyle = '#203759';
      c.beginPath(); c.arc(0, 0, 46, 0, 2 * Math.PI); c.fill();
      c.fillStyle = '#ffdf85'; c.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8, r = k % 2 ? 11 : k % 4 ? 27 : 42;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath(); c.fill();
      c.fillStyle = red; c.beginPath(); c.arc(0, 0, 7, 0, 2 * Math.PI); c.fill();
      c.restore();
    }
    for (let row = 0; row < 9; row++) {
      if (left && row < 4) continue;
      const start = row < 4 ? 108 : 28, end = row === 8 ? 120 : 164;
      c.fillStyle = row === 4 ? red : ink;
      for (let x = start; x < end; x += 36) c.fillRect(x, 38 + row * 22, Math.min(31, end - x), 8);
    }
    c.restore();
  }
  const shadow = c.createLinearGradient(162, 0, 222, 0);
  shadow.addColorStop(0, '#51270600'); shadow.addColorStop(0.5, '#512706aa'); shadow.addColorStop(1, '#51270600');
  c.fillStyle = shadow; c.fillRect(162, 0, 60, 256);
}

const BAND = '#14121f', GOLD = '#b98d4c', THREAD = '#dcae62';

/** A gold braid across the cloth from `y`, `tall` px, its plait's light and dark. */
function braid(c: CanvasRenderingContext2D, wide: number, y: number, tall: number) {
  c.fillStyle = GOLD; c.fillRect(0, y, wide, tall);
  c.lineWidth = 1.5;
  for (let x = -tall; x < wide + tall; x += 4) {
    c.strokeStyle = x % 8 ? 'rgba(74,48,18,0.55)' : 'rgba(255,226,160,0.5)';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + tall / 2, y + tall / 2); c.lineTo(x, y + tall); c.stroke();
  }
}

/** The woven band between two braids, from `from` to `to` (px): gold lozenges, one inside another, four across. */
function woven(c: CanvasRenderingContext2D, wide: number, from: number, to: number) {
  const tall = to - from, edge = Math.round(tall * 0.17), middle = (from + to) / 2, half = tall / 2 - edge - 3;
  c.fillStyle = BAND; c.fillRect(0, from, wide, tall);
  braid(c, wide, from, edge);
  braid(c, wide, to - edge, edge);
  for (let x = 16; x < wide; x += 32) for (const share of [1, 0.42]) {
    c.strokeStyle = THREAD; c.lineWidth = share === 1 ? 2.4 : 2;
    c.beginPath();
    c.moveTo(x - 13 * share, middle); c.lineTo(x, middle - half * share);
    c.lineTo(x + 13 * share, middle); c.lineTo(x, middle + half * share);
    c.closePath(); c.stroke();
  }
}

export function vestment(piece: Cloth): CanvasTexture {
  const prior = cache.get(piece);
  if (prior) return prior;
  const cv = document.createElement('canvas'), rng = mulberry(301);
  const w = cv.width = piece === 'pages' ? 384 : 128;
  const h = cv.height = piece === 'pages' ? 256 : piece === 'coat' ? 768 : 384;
  const c = cv.getContext('2d')!;
  const rect = (x: number, y: number, a: number, b: number, colour: string) => {
    c.fillStyle = colour; c.fillRect(x, y, a, b);
  };
  rect(0, 0, w, h, piece === 'collar' ? '#161a28' : '#222a40');
  // Fine herringbone, with differently coloured thread across the warp.
  for (let y = -12; y < h; y += 6) {
    c.beginPath();
    for (let x = 0; x <= w; x += 8) c.lineTo(x, y + (x % 16 ? 6 : 0));
    c.strokeStyle = 'rgba(167,186,220,0.05)'; c.lineWidth = 2; c.stroke();
  }
  if (piece === 'cuff' || piece === 'coat') {
    if (piece === 'cuff') woven(c, w, h - 66, h - 8);
    else woven(c, w, h - 42, h - 4);
    rect(0, h - (piece === 'cuff' ? 8 : 4), w, 8, BAND);
  }
  if (piece === 'collar') {
    woven(c, w, 6, 78);
    braid(c, w, 292, 8);
  } else if (piece === 'pages') {
    illuminate(c);
  } else if (piece === 'lapel') {
    rect(0, 0, w, h, '#191e32');
    for (const x of [5, 117]) {
      rect(x, 0, 3, h, '#615b51');
      for (let y = 3; y < h; y += 9) rect(x + 1, y, 2, 5, '#b49c75');
    }
    for (let y = 16; y < h; y += 32) {
      c.save(); c.translate(18, y); c.rotate(Math.PI / 4);
      c.strokeStyle = '#605b53'; c.lineWidth = 2; c.strokeRect(-5, -5, 10, 10); c.restore();
    }
  } else if (piece === 'stock') {
    rect(0, 0, w, h, '#f5edd9');
    for (let x = 0; x < w; x += 8) rect(x, 0, 1, h, '#dacfbf');
    for (const x of [6, 119]) rect(x, 0, 2, h, '#b4a28c');
    for (const y of [h - 27, h - 8]) rect(0, y, w, 3, '#b38c57');
    for (let x = 8; x < w; x += 16) {
      c.save(); c.translate(x, h - 16); c.rotate(Math.PI / 4);
      c.strokeStyle = '#a98e66'; c.lineWidth = 2; c.strokeRect(-4, -4, 8, 8); c.restore();
    }
  }
  for (let i = 0; i < w * h / (piece === 'pages' ? 85 : 18); i++) {
    c.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.19)' : 'rgba(255,234,197,0.12)';
    c.fillRect(rng() * w, rng() * h, 1 + 4 * rng(), 1);
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace; t.wrapS = RepeatWrapping; t.anisotropy = 4;
  cache.set(piece, t);
  return t;
}
