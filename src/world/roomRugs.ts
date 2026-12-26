// Flat-woven rugs. Keep the design in proportion on narrow runners and under the square tables alike.
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry } from '../util';

/** A rug's picture, `w` by `d` m, its design drawn `fine` times as fine. A runner's is twice as long: at a rug's own
 *  256 across, seven metres of it had 31 px to its width, three blurred stars down its whole length. */
export function wovenRug(w: number, d: number, colours: readonly string[], seed: number, home = false, fine = 1) {
  const scale = home ? 3 : fine, runner = w / d > 4, long = runner ? 512 : 256;
  const canvas = canvasOf(long * scale, Math.round(long * d / w) * scale), g = ctx2d(canvas), rng = mulberry(seed);
  const W = canvas.width / scale, H = canvas.height / scale, [field, gold, wool] = colours;
  g.scale(scale, scale);
  const band = Math.min(20, H * 0.135), fringe = 6;
  const star = (x: number, y: number, r: number, points: number, inner: number, dye: string): void => {
    g.beginPath();
    for (let i = 0; i < 2 * points; i++) {
      const a = i * Math.PI / points, length = i % 2 ? inner * r : r;
      g.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length);
    }
    g.fillStyle = dye;
    g.fill();
  };
  const frame = (inset: number, dye: string): void => {
    g.fillStyle = dye;
    g.fillRect(fringe + inset, inset, W - 2 * (fringe + inset), H - 2 * inset);
  };
  frame(0, '#281811');
  frame(1, gold);
  frame(3, wool);
  frame(band - 2, gold);
  frame(band, field);
  // A border of alternating buds and knots, with a matching one down the ends.
  const border = (length: number, offset: number): void => {
    const n = Math.round(length / (band * 0.86));
    for (let i = 0; i <= n; i++) {
      const x = length * (i / n - 0.5);
      for (const y of [-offset, offset]) {
        star(x, y, band * (i % 2 ? 0.16 : 0.32), 4, 0.5, gold);
        if (!(i % 2)) star(x, y, band * 0.12, 4, 0.7, field);
      }
    }
  };
  g.save();
  g.translate(W / 2, H / 2);
  border(W - 2 * fringe - band, (H - band) / 2);
  g.rotate(Math.PI / 2);
  border(H - band, (W - 2 * fringe - band) / 2);
  g.restore();
  const width = W - 2 * (fringe + band), height = H - 2 * band;
  const rows = seed === 43 ? 3 : 1;
  const cols = runner ? Math.round(width / height / 1.5) : rows === 3 ? 5 : seed === 31 || seed === 47 ? 1 : 3;
  if (home) {
    // Small hooked buds between the large medallions. Keep the motif square on the runner.
    g.save();
    g.translate(W / 2, H / 2);
    for (const inset of [2, 4]) {
      g.lineWidth = .65;
      g.strokeStyle = inset === 2 ? gold : wool;
      g.strokeRect(-width / 2 + inset, -height / 2 + inset, width - inset * 2, height - inset * 2);
    }
    const count = Math.round(width / 16), down = Math.round(height / 16);
    for (let i = 0; i < count; i++) for (let j = 0; j < down; j++) {
      const x = ((i + .5) / count - .5) * (width - 9), y = ((j + .5) / down - .5) * (height - 9);
      star(x, y, 4.2, 4, .49, (i + j) % 2 ? '#a17a4a' : wool);
      star(x, y, 1.5, 4, .7, gold);
    }
    if (seed === 31) for (const s of [-1,1]) for (const k of [-1,1]) {
      const x = s * (width / 2 - 24), y = k * (height / 2 - 24);
      star(x, y, 19, 8, .68, gold);
      star(x, y, 17, 8, .68, wool);
      star(x, y, 13, 8, .44, gold);
      star(x, y, 6, 4, .7, field);
    }
    g.restore();
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = fringe + band + width * (i + 0.5) / cols, y = band + height * (j + 0.5) / rows;
    const r = Math.min(width / cols, height / rows) * 0.47;
    const points = seed === 77 ? 4 : 8;
    star(x, y, r, points, 0.71, gold);
    star(x, y, r * 0.89, points, 0.71, wool);
    star(x, y, r * 0.68, points, 0.47, gold);
    star(x, y, r * 0.42, 4, 0.7, field);
    star(x, y, r * 0.23, 4, 0.52, gold);
    if (home) {
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4;
        star(x + Math.cos(a) * r * .706, y + Math.sin(a) * r * .706, r * .074, 4, .63, '#f4dba3');
        star(x + Math.cos(a) * r * .483, y + Math.sin(a) * r * .483, r * .065, 4, .7, wool);
      }
      star(x, y, r * .106, 8, .71, wool);
    }
  }
  for (let y = 1; y < H - 1; y += 2) {
    g.fillStyle = y % 4 === 1 ? gold : '#b69061';
    for (const x of [fringe, W - fringe]) g.fillRect(x, y, Math.sign(x - W / 2) * (2 + rng() * 4), 1.35);
  }
  // The warp and weft catch the light unevenly. Preserve the gaps in the fringe.
  g.globalCompositeOperation = 'source-atop';
  g.resetTransform();
  for (let i = 0; i < canvas.width; i += 2) {
    g.fillStyle = 'rgba(18,10,8,0.16)';
    g.fillRect(i, 0, 1, canvas.height);
  }
  for (let y = 0; y < canvas.height; y++) {
    g.globalAlpha = rng() * 0.16;
    g.fillStyle = y % 2 ? '#ffdaa2' : '#180e0a';
    g.fillRect(0, y, canvas.width, 1);
  }
  const map = textureFromCanvas(canvas);
  map.anisotropy = 4;
  return map;
}
