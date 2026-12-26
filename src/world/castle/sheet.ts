// A picture sheet: several of the castle's pictures on one canvas (its rugs, its tapestries, its papers), so all of them
// are one texture, one material and, merged, one draw. A painter is handed the pen alone, so a sheet can be drawn and
// looked at with no game (tools/castle).
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import type { Patch } from './eased';

export type Pen = CanvasRenderingContext2D;
/** a picture's place on its sheet: its left, its top, its width and its height */
export type Place = readonly [left: number, top: number, wide: number, tall: number];
/** a sheet: its size as it's painted, the share of that it's kept at, and its painter */
export interface Sheet { wide: number; tall: number; share: number; paint: (pen: Pen) => void }

/** left round a picture's edge, or its neighbour bleeds into it from afar (px, as painted) */
const INSET = 1.5;

/** The part of `sheet` a picture takes, for a face's uvs. */
export const patchIn = ({ wide, tall }: Pick<Sheet, 'wide' | 'tall'>, [left, top, w, h]: Place): Patch => ({
  u0: (left + INSET) / wide, u1: (left + w - INSET) / wide,
  v0: 1 - (top + h - INSET) / tall, v1: 1 - (top + INSET) / tall,
});

/** A sheet painted, as a texture. */
export function sheetTexture({ wide, tall, share, paint }: Sheet): ReturnType<typeof textureFromCanvas> {
  const canvas = canvasOf(Math.round(wide * share), Math.round(tall * share));
  const pen = ctx2d(canvas);
  pen.scale(share, share);
  paint(pen);
  const map = textureFromCanvas(canvas);
  map.anisotropy = 4;
  return map;
}

/** Paints one picture in its place, from its own top left, nothing of it past its edges. */
export function inPlace(pen: Pen, [left, top, wide, tall]: Place, paint: (wide: number, tall: number) => void): void {
  pen.save();
  pen.beginPath();
  pen.rect(left, top, wide, tall);
  pen.clip();
  pen.translate(left, top);
  paint(wide, tall);
  pen.restore();
}

/** A star of `points`, its hollows at `inner` of its radius. */
export function star(pen: Pen, x: number, y: number, r: number, points: number, inner: number, dye: string, turn = 0): void {
  pen.beginPath();
  for (let k = 0; k < points * 2; k++) {
    const angle = turn + (k * Math.PI) / points;
    const out = k % 2 ? r * inner : r;
    pen.lineTo(x + Math.sin(angle) * out, y - Math.cos(angle) * out);
  }
  pen.closePath();
  pen.fillStyle = dye;
  pen.fill();
}

export function disc(pen: Pen, x: number, y: number, r: number, dye: string): void {
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fillStyle = dye;
  pen.fill();
}

/** A leaf from (x, y), `long` along `angle` and `wide` across. */
export function leaf(pen: Pen, x: number, y: number, long: number, wide: number, angle: number, dye: string): void {
  pen.save();
  pen.translate(x, y);
  pen.rotate(angle);
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.quadraticCurveTo(long * 0.45, -wide, long, 0);
  pen.quadraticCurveTo(long * 0.45, wide, 0, 0);
  pen.fillStyle = dye;
  pen.fill();
  pen.restore();
}

/** The threads of a woven thing over what's painted: a rib a pixel or two, each row a little lighter or darker. */
export function threads(pen: Pen, wide: number, tall: number, rng: () => number, step = 2): void {
  for (let x = 0; x < wide; x += step) {
    pen.fillStyle = 'rgba(18, 10, 8, 0.13)';
    pen.fillRect(x, 0, step / 2, tall);
  }
  for (let y = 0; y < tall; y += step / 2) {
    pen.globalAlpha = rng() * 0.15;
    pen.fillStyle = Math.round((y * 2) / step) % 2 ? '#ffe0b0' : '#160d0a';
    pen.fillRect(0, y, wide, step / 2);
  }
  pen.globalAlpha = 1;
}
