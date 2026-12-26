// The insignia of Wardenhollow's watch: an oak in gold, a gate arched in the hollow of its trunk, the palisade's stakes
// at its foot. Painted by the page, once a cloth: the archers' tabards (watchLivery.ts) and the watchtowers' banners
// (world/places/watchtowers.ts), so the men and the towers read as one watch from the ground.
import type { Texture } from '../../engine/api/index.ts';
import { newCanvas } from '../../core/canvasMaker';
import { textureFromCanvas, wool } from '../../core/textures';

/** The watch's colours. */
export const WATCH = { madder: '#8e2622', deep: '#5f1714', gold: '#e3b04a', linen: '#d9ccb0', ink: '#3b100e' };

type Paint = CanvasRenderingContext2D;

/** The oak and its gate about (x, y), `size` from its stakes' feet to its crown's top. */
export function paintCrest(c: Paint, x: number, y: number, size: number): void {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  c.lineJoin = 'round';
  const oak = (): void => {
    c.beginPath();
    // the crown: lobes round it, as an oak leaf's edge goes
    for (const [cx, cy, r] of [[0, -30, 18], [-19, -25, 14], [19, -25, 14], [-29, -9, 13], [29, -9, 13], [-13, -10, 15], [13, -10, 15]]) {
      c.moveTo(cx + r, cy);
      c.arc(cx, cy, r, 0, Math.PI * 2);
    }
    // the trunk, spreading into its roots
    c.moveTo(-11, -4);
    c.bezierCurveTo(-13, 16, -15, 27, -29, 37);
    c.lineTo(29, 37);
    c.bezierCurveTo(15, 27, 13, 16, 11, -4);
    c.closePath();
  };
  // (dark round the gold, so it holds on the linen as on the red)
  oak();
  c.strokeStyle = WATCH.ink;
  c.lineWidth = 6;
  c.stroke();
  c.fillStyle = WATCH.gold;
  oak();
  c.fill();
  // the gate in its hollow, and a light in the gate
  c.fillStyle = WATCH.ink;
  c.beginPath();
  c.moveTo(-9, 37);
  c.lineTo(-9, 18);
  c.arc(0, 18, 9, Math.PI, 0);
  c.lineTo(9, 37);
  c.fill();
  c.fillStyle = WATCH.gold;
  c.beginPath();
  c.arc(0, 22, 3.4, 0, Math.PI * 2);
  c.fill();
  // the palisade
  for (let k = -3; k <= 3; k++) {
    c.beginPath();
    c.moveTo(k * 10 - 4, 50);
    c.lineTo(k * 10 - 4, 42);
    c.lineTo(k * 10, 37);
    c.lineTo(k * 10 + 4, 42);
    c.lineTo(k * 10 + 4, 50);
    c.closePath();
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = WATCH.gold;
    c.fill();
  }
  c.restore();
}

type Cloth = 'tabard' | 'skirt' | 'quilt' | 'banner';
const cloths = new Map<Cloth, Texture>();

const bordered = (c: Paint, w: number, h: number, inset: number, width: number): void => {
  c.strokeStyle = WATCH.gold;
  c.lineWidth = width;
  c.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
};

const PAINT: Record<Cloth, (c: Paint, w: number, h: number) => void> = {
  tabard(c, w, h) {
    c.fillStyle = WATCH.madder;
    c.fillRect(0, 0, w, h);
    // Wine-red brocade with a straight embroidered edge beside the oak.
    for (const x of [0, w]) {
      c.fillStyle = WATCH.deep;
      c.fillRect(x - 41, 0, 82, h);
      c.fillStyle = WATCH.gold;
      for (const d of [-1, 1]) {
        c.fillRect(x + d * 39, 0, 2, h);
        c.fillRect(x + d * 32, 0, 1, h);
        for (let y = 0; y < h; y += 16) {
          c.save(); c.translate(x + d * 24, y); c.rotate(Math.PI / 4);
          c.fillRect(-3, -3, 6, 6); c.restore();
        }
      }
    }
    paintCrest(c, w / 2, h * 0.52, h * 0.56);
  },
  // (its u runs from the middle of the front and the back round to the sides: a linen panel down each middle)
  skirt(c, w, h) {
    c.fillStyle = WATCH.madder;
    c.fillRect(0, 0, w, h);
    c.fillStyle = WATCH.linen;
    for (const x of [0, w]) c.fillRect(x - w * 0.16, 0, w * 0.32, h);
    c.fillStyle = WATCH.gold;
    for (const x of [w * 0.16, w * 0.84]) c.fillRect(x - 4, 0, 8, h);
    c.fillRect(0, h - 46, w, 10);
    c.fillRect(0, h - 20, w, 6);
  },
  quilt(c, w, h) {
    c.fillStyle = WATCH.linen;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#a3946f';
    c.setLineDash([4, 2]);
    c.lineWidth = 3;
    for (let x = -w; x <= w; x += w / 8) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + w, h);
      c.moveTo(x, h);
      c.lineTo(x + w, 0);
      c.stroke();
    }
  },
  banner(c, w, h) {
    c.fillStyle = WATCH.madder;
    c.fillRect(0, 0, w, h);
    c.fillStyle = WATCH.linen;
    c.fillRect(0, h * 0.8, w, h * 0.2);
    bordered(c, w, h, 14, 9);
    paintCrest(c, w / 2, h * 0.42, h * 0.5);
  },
};

/** A cloth of the watch's, painted once and kept. */
export function watchCloth(cloth: Cloth): Texture {
  const kept = cloths.get(cloth);
  if (kept) return kept;
  const canvas = newCanvas(1, 1), w = canvas.width = 256, h = canvas.height = cloth === 'banner' ? 384 : 256;
  const c = canvas.getContext('2d')!;
  PAINT[cloth](c, w, h);
  // the wool's own grain, as the hero's coat takes it
  c.globalCompositeOperation = 'multiply';
  c.globalAlpha = 0.4;
  c.fillStyle = c.createPattern(wool().albedo, 'repeat')!;
  c.fillRect(0, 0, w, h);
  const map = textureFromCanvas(canvas);
  cloths.set(cloth, map);
  return map;
}
