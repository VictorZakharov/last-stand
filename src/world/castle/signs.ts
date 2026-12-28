// Names painted on boards in the ward: a horse's over its stall. One picture holds them all, a line each.
import { seeThrough } from '../../core/seeThrough';
import { canvasOf, ctx2d } from '../../core/textures';
import { CanvasTexture, LitMaterial, Node, SRGBColorSpace } from '../../engine/api/index.ts';
import type { Patch } from './eased';
import { board, fine } from './joinery';

/** a line's size in the picture (px) */
const LINE = { wide: 384, high: 64 };

/** Names painted in cream on dark boards, and where each is in the picture. */
export function paintSigns(names: readonly string[]): LitMaterial {
  const canvas = canvasOf(LINE.wide, LINE.high * names.length);
  const ctx = ctx2d(canvas);
  names.forEach((name, row) => {
    const top = row * LINE.high;
    ctx.fillStyle = '#3d2817';
    ctx.fillRect(0, top, LINE.wide, LINE.high);
    for (let k = 0; k < 22; k++) {
      ctx.fillStyle = `rgba(${k % 2 ? 20 : 120}, ${k % 2 ? 10 : 80}, 40, 0.14)`;
      ctx.fillRect(0, top + ((k * 29 + row * 7) % LINE.high), LINE.wide, 1 + (k % 2));
    }
    ctx.strokeStyle = '#b08a45';
    ctx.lineWidth = 2;
    ctx.strokeRect(7, top + 7, LINE.wide - 14, LINE.high - 14);
    ctx.fillStyle = '#e4d2a4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'small-caps 600 38px Georgia, serif';
    ctx.fillText(name, LINE.wide / 2, top + LINE.high / 2 - 1, LINE.wide - 40);
  });
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return seeThrough(new LitMaterial({ map, roughness: 0.85 }), 'prop');
}

export class Signs {
  constructor(private readonly names: readonly string[], private readonly material: LitMaterial) {}

  /** `name`'s board `wide` across against a face at z, its foot at y0. */
  hang(node: Node, name: string, wide: number, x: number, y0: number, z: number): void {
    const row = this.names.indexOf(name);
    if (row < 0) throw new Error(`No sign is painted for ${name}`);
    const [low, high] = [1 - (row + 1) / this.names.length, 1 - row / this.names.length];
    const front: Patch = { u0: 0, u1: 1, v0: low, v1: high };
    const plain: Patch = { u0: 0.001, u1: 0.01, v0: low + 0.01, v1: high - 0.01 };
    fine(board(node, wide, (wide * LINE.high) / LINE.wide, 0.028, x, y0, z + 0.014, this.material, { front, plain, ease: 0.004 }));
  }
}
