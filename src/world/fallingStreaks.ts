import { CanvasTexture, RepeatWrapping, type Texture } from '../engine/api/index.ts';
import { canvasOf, ctx2d } from '../core/textures';
import { mulberry } from '../util';

/** A narrow stream has a continuous core. Carry glints along it on a tile only a few texels round.
 *  Wrapped in the curtain's 256 texels, the whole jet filtered to an almost constant grey. */
export function jetTexture(): Texture {
  const width = 8, height = 128;
  const c = canvasOf(width, height), x = ctx2d(c);
  const rng = mulberry(207);
  x.fillStyle = '#282828';
  x.fillRect(0, 0, width, height);
  for (let i = 0; i < 11; i++) {
    const start = rng() * width, from = rng() * height;
    const wide = 3 + rng() * 4, long = 5 + rng() * 23, bright = 175 + rng() * 80;
    for (const u of [start - width, start]) {
      for (const v of [from - height, from]) streak(x, u, v, wide, long, bright);
    }
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** The falling water's streaks: thin threads down a tile, feathered across, each broken into runs that fade in and out
 *  along it, of its own strength; dark (see-through) between them. */
export function streakTexture(): Texture {
  // (at half this, threads two to four texels wide, the curtains read as smeared white over the bowls)
  const width = 256, height = 512;
  const c = canvasOf(width, height), x = ctx2d(c);
  const rng = mulberry(77);
  x.fillStyle = '#000';
  x.fillRect(0, 0, width, height);
  for (let k = 0; k < 150; k++) {
    const at = rng() * width, wide = 0.8 + rng() * 1.8, bright = 40 + rng() * 170;
    for (let from = rng() * height, runs = 0; runs < 3; runs++) {
      const long = 60 + rng() * 220;
      for (const shift of [-height, 0, height]) streak(x, at, from + shift, wide, long, bright);
      from += long + 20 + rng() * 120;
    }
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** One run of a thread of water: `wide` px across at `at`, from `from` down `long` px, fading in and out at its ends. */
function streak(x: CanvasRenderingContext2D, at: number, from: number, wide: number, long: number, bright: number): void {
  const along = x.createLinearGradient(0, from, 0, from + long);
  const lit = `rgba(${bright}, ${bright}, ${bright}`;
  along.addColorStop(0, `${lit}, 0)`);
  along.addColorStop(0.25, `${lit}, 1)`);
  along.addColorStop(0.75, `${lit}, 1)`);
  along.addColorStop(1, `${lit}, 0)`);
  x.fillStyle = along;
  x.fillRect(at, from, wide, long);
  x.fillStyle = `${lit}, 0.35)`;
  x.fillRect(at - 1, from + long * 0.2, wide + 2, long * 0.6);
}
