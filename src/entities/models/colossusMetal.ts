// Colossus Form's blackened plate. Four unwraps in one shared emissive map, each a
// full turn from the inside seam. The orange penumbra keeps a fine split visible at
// combat distance. A much narrower hot core shows at the hero camera's distance.
import { canvasOf, readCtx2d, textureFromCanvas } from '../../core/textures';
import { mulberry } from '../../util';

type Point = [number, number];
type Vein = { path: Point[]; width: number };

/** Paint the original atlas in order, with stops within each row for the village's warm-up budget. */
export function* forgeSkin() {
  // Keep the same software rasterizer throughout. A GPU canvas flushed between frames can
  // blend the translucent strokes differently from a one-task paint.
  const c = canvasOf(1024), ctx = readCtx2d(c), random = mulberry(70931);
  for (let row = 0; row < 4; row++) {
    ctx.save();
    ctx.translate(0, row * 256);
    ctx.beginPath();
    ctx.rect(0, 0, 1024, 256);
    ctx.clip();
    const steel = ctx.createLinearGradient(0, 0, 0, 256);
    for (const [y, col] of [[0, '#090711'], [0.23, '#141019'], [0.55, '#25202c'],
      [0.77, '#342936'], [0.91, '#241722'], [0.947, '#792f12'], [0.964, '#25111a'], [1, '#09060c']] as const) {
      steel.addColorStop(y, col);
    }
    ctx.fillStyle = steel;
    ctx.fillRect(0, 0, 1024, 256);
    // Broken reflections, hammer marks and scratches in the cooled crust.
    for (let i = 0; i < 1650; i++) {
      if (i % 96 === 0) yield;
      const x = random() * 1024, y = random() * 256, size = 0.6 + 44 * random() ** 5;
      ctx.fillStyle = random() < 0.5 ? '#06020936' : '#c8bada0a';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + size, y - random() * size);
      ctx.lineTo(x + size * 0.4, y + size * random());
      ctx.fill();
    }
    for (let i = 0; i < 2500; i++) {
      if (i % 256 === 0) yield;
      ctx.fillStyle = i % 3 ? '#09030a45' : '#eac5ba1c';
      ctx.fillRect(random() * 1024, random() * 256, 1 + 8 * random() ** 5, 0.85);
    }

    yield;
    const veins: Vein[] = [];
    // Fracture the metal outwards from a handful of hot junctions. Each branch
    // starts on its parent's bend and turns independently, thinning to a point.
    function split(x: number, y: number, angle: number, length: number, width: number, depth: number) {
      const path: Point[] = [[x, y]];
      const n = Math.ceil(length / 24);
      for (let i = 0; i < n; i++) {
        const dir = angle + (random() - 0.5) * 1.35;
        x += Math.cos(dir) * length / n;
        y += Math.sin(dir) * length / n;
        path.push([x, y]);
        if (depth && i === Math.floor(n * 0.42)) {
          split(x, y, dir + (random() < 0.5 ? -1 : 1) * 1.16, length * 0.58, width * 0.53, depth - 1);
        }
      }
      veins.push({ path, width });
    }
    for (let i = 0; i < 4; i++) {
      yield;
      const x = 160 + i * 232 + random() * 62;
      const y = 115 + 82 * random();
      const tilt = random() * 1.1 - 0.55;
      for (let arm = 0; arm < 3; arm++) {
        split(x, y, tilt + 2.09 * arm, 96 + random() * 70, (row === 3 ? 2.6 : 5.2) * (0.62 + random() * 0.62), 2);
      }
    }
    ctx.lineCap = 'round';
    for (const [width, colour] of [[10, '#eb38001c'], [5, '#ff430032'], [2.4, '#ff350091'],
      [1, '#ff7b07'], [0.42, '#ffe292']] as const) {
      ctx.strokeStyle = colour;
      let strokes = 0;
      for (const vein of veins) {
        const { path } = vein;
        for (let i = 1; i < path.length; i++) {
          if (strokes++ % 64 === 0) yield;
          ctx.lineWidth = width * vein.width * (1 - (i - 0.75) / (path.length - 1));
          ctx.beginPath();
          ctx.moveTo(...path[i - 1]);
          ctx.lineTo(...path[i]);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  return textureFromCanvas(c);
}
