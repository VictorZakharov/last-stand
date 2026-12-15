// Quarter-turn oak blocks and inlaid stone. Keep all three maps registered along each bevel.
import { canvasOf, ctx2d, floorboards, type PBRCanvases } from '../core/textures';
import { mulberry } from '../util';

const finishes = new Map<number, PBRCanvases>();
export function inlaidFloor(kind: number): PBRCanvases {
  const saved = finishes.get(kind);
  if (saved) return saved;
  const maps = { albedo: canvasOf(1024), normal: canvasOf(1024), rough: canvasOf(1024) };
  const c = ctx2d(maps.albedo), n = ctx2d(maps.normal), r = ctx2d(maps.rough);
  const random = mulberry(843);
  const wood = floorboards().albedo;
  c.fillStyle = '#36251f'; n.fillStyle = '#8080ff'; r.fillStyle = '#acacac';
  for (const pen of [c, n, r]) pen.fillRect(0, 0, 1024, 1024);
  const tiles = kind === 5, size = tiles ? 128 : 256;
  for (let y = 0; y < 1024; y += size) for (let x = 0; x < 1024; x += size) {
    const alt = (x + y) / size % 2;
    for (const pen of [c, n, r]) {
      pen.save();
      pen.translate(x + size / 2, y + size / 2);
      pen.rotate(alt * Math.PI / 2);
      pen.translate(-size / 2, -size / 2);
    }
    const h = tiles ? size : size / 4;
    for (let j = 0; j < size; j += h) {
      if (tiles) {
        c.fillStyle = alt ? '#596368' : '#ddc9a8';
        c.fillRect(1, 1, size - 2, size - 2);
        for (let i = 0; i < 68; i++) {
          const a = random() * size, b = random() * size;
          c.strokeStyle = i % 2 ? '#22141211' : '#ffffff14';
          c.lineWidth = .5 + random() * 2;
          c.beginPath(); c.moveTo(a, b);
          c.quadraticCurveTo(a - 11, b + 12, a - 22, b + 19 + random() * 11);
          c.stroke();
        }
        c.strokeStyle = '#b69258'; c.lineWidth = 2; c.strokeRect(6, 6, 116, 116);
      } else {
        c.drawImage(wood, random() * wood.width * .45, random() * wood.height * .88,
          wood.width * .46, wood.height * .083, 1, j + 1, size - 2, h - 2);
        c.fillStyle = 'rgba(65,26,9,' + (.13 + random() * .34) + ')';
        c.fillRect(1, j + 1, size - 2, h - 2);
      }
      c.fillStyle = '#ffde9d55'; c.fillRect(1, j + 1, size - 2, 2);
      n.fillStyle = alt ? '#bb80ec' : '#80bbec'; n.fillRect(0, j, size, 2);
      n.fillStyle = alt ? '#4580ec' : '#8045ec'; n.fillRect(0, j + h - 2, size, 2);
      r.fillStyle = tiles ? '#696969' : '#888888'; r.fillRect(2, j + 2, size - 4, h - 4);
    }
    for (const pen of [c, n, r]) pen.restore();
  }
  finishes.set(kind, maps);
  return maps;
}
