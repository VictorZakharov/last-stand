// A repeat of the Hall of Heroes' woven runner. All the borders join across its ends so the whole
// aisle can use one 256-square tile. Each medallion is a compass rose in a field of lozenges.
import { LitMaterial, Mesh, type Node, RepeatWrapping } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { HALL, TERRACE } from '../data/village';
import { mulberry, TAU } from '../util';

function weave() {
  const canvas = canvasOf(256, 256), g = ctx2d(canvas);
  const gold = '#e4ab58', ivory = '#ffe094', blue = '#24304b', wine = '#711c31';
  g.fillStyle = '#b5253c';
  g.fillRect(0, 0, 256, 256);
  function star(x: number, y: number, size: number, points: number, ratio: number, dye: string): void {
    g.fillStyle = dye;
    g.beginPath();
    for (let i = 0; i < 2 * points; i++) {
      const a = i * Math.PI / points, r = size * (i % 2 ? ratio : 1);
      g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    g.fill();
  }
  for (let x = 32; x <= 224; x += 32) {
    for (let y = 0; y <= 256; y += 32) {
      star(x, y, 15, 4, 0.7, wine);
      star(x, y, 13, 4, 0.7, '#a72138');
      star(x, y, 6, 4, 0.3, '#c0433d');
    }
  }
  for (const x of [18, 238]) {
    const stripe = (w: number, dye: string): void => {
      g.fillStyle = dye;
      g.fillRect(x - w / 2, 0, w, 256);
    };
    stripe(36, wine);
    stripe(30, gold);
    stripe(26, blue);
    for (let y = 0; y < 256; y += 32) {
      star(x, y + 16, 12, 4, 0.7, gold);
      star(x, y + 16, 9, 4, 0.7, wine);
      star(x, y + 16, 6, 4, 0.33, ivory);
      star(x, y, 4, 4, 0.6, gold);
    }
  }
  for (const y of [0, 256]) {
    star(128, y, 28, 4, 0.34, gold);
    star(128, y, 21, 4, 0.28, wine);
  }
  g.save();
  g.translate(128, 128);
  g.scale(1, 1.14);
  star(0, 0, 87, 4, 0.69, gold);
  star(0, 0, 83, 4, 0.69, wine);
  star(0, 0, 76, 4, 0.67, gold);
  star(0, 0, 72, 4, 0.67, blue);
  for (let i = 0; i < 24; i++) {
    g.rotate(TAU / 24);
    star(0, 41, 2, 4, 0.7, ivory);
  }
  star(0, 0, 49, 8, 0.47, gold);
  star(0, 0, 42, 8, 0.44, wine);
  star(0, 0, 35, 4, 0.32, ivory);
  g.restore();
  const rng = mulberry(481);
  for (let i = 0; i < 256; i++) {
    g.globalAlpha = 0.05 + rng() * 0.14;
    g.fillStyle = i % 2 ? '#310b04' : '#f8b784';
    g.fillRect(0, i, 256, 1);
    g.fillRect(i, 0, 1, 256);
  }
  const map = textureFromCanvas(canvas);
  map.wrapT = RepeatWrapping;
  map.repeat.y = 5;
  map.anisotropy = 4;
  return map;
}

export function hallRunner(scene: Node): void {
  const start = HALL.inFront - 0.42, end = HALL.daisZ + 0.08;
  const cloth = new LitMaterial({ map: weave(), color: 0xbcaaa0, roughness: 1 });
  const runner = new Mesh(shapes.plane(2.58, start - end).rotateX(-Math.PI / 2), cloth);
  // Clear the flagstones (5 mm above the terrace) by a pile deep enough to hold from the door.
  runner.position.set(TERRACE.x, TERRACE.high + 0.017, (start + end) / 2);
  runner.receiveShadow = true;
  scene.add(runner);
}
