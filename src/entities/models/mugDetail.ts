// Coopered cups for the tavern and the hero's hand. The grip, lip and foot are also animation landmarks.
import type { BrewId } from '../../data/tavern';
import { CanvasTexture, Geometry, mergeGeometries, RepeatWrapping, SRGBColorSpace, Vec2 } from '../../engine/api/index.ts';
import { lathe, sphere } from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { newCanvas } from '../../core/canvasMaker';

export const MUG = { gripR: 0.036, up: 0.05, rimR: 0.039, foot: 0.085 } as const;
const turn = 2 * Math.PI;
type Brush = CanvasRenderingContext2D;

function circle(c: Brush, x: number, y: number, radius: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, radius, 0, turn);
  c.fill();
}

// A little sign on either side so the cup can be read from across the counter or in the hand.
function badge(c: Brush, brew: BrewId, field: string, ink: string) {
  circle(c, 0, 1, 52, '#321909');
  circle(c, 0, 0, 49, ink);
  circle(c, 0, 0, 46, field);
  circle(c, 0, 0, 43, ink);
  circle(c, 0, 0, 42, field);
  for (let i = 0; i < 24; i++) {
    const a = i * turn / 24;
    circle(c, 38 * Math.cos(a), 38 * Math.sin(a), i % 6 ? 0.9 : 2, ink);
  }
  c.fillStyle = ink;
  if (brew === 'ale') {
    // Lobed oak leaf with the midrib cut back through the foil.
    c.fill(new Path2D('M0 -31 Q13 -26 7 -13 C22 -24 24 -9 13 -3 C29 -8 19 8 11 9 '
      + 'Q25 9 1 23 L1 31 H-2 V23 Q-25 9 -11 9 C-19 8 -29 -8 -13 -3 C-24 -9 -22 -24 -7 -13 Q-13 -26 0 -31'));
    c.fillStyle = field;
    c.fill(new Path2D('M0 -22 L1 -5 L12 -12 L1 -2 V8 L12 2 L1 11 L0 23 L-1 11 L-12 2 L-1 8 V-2 L-12 -12 L-1 -5Z'));
  } else if (brew === 'cider') {
    c.fill(new Path2D('M0 -11 C20 -23 30 -5 20 15 Q11 31 0 24 Q-14 30 -21 13 C-30 -5 -18 -22 0 -11 '
      + 'M0 -15 Q5 -31 21 -27 Q16 -14 0 -15 M-3 -11 Q-3 -20 -11 -25 L-6 -28 Q0 -22 -1 -11'));
    c.fillStyle = field;
    c.fill(new Path2D('M-16 5 Q-20 -10 -6 -9 Q-15 -4 -16 5'));
  } else {
    c.fill(new Path2D('M0 -14 Q-19 -10 -24 -24 Q-6 -29 0 -14 Q5 -33 22 -26 Q16 -11 0 -14'));
    for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - row; i++) {
      circle(c, (i - 1 + row / 2) * 15, row * 13 - 6, 6.7, ink);
    }
  }
}

function texture(c: Brush): CanvasTexture {
  const map = new CanvasTexture(c.canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  return map;
}

const paint: Partial<Record<BrewId, CanvasTexture>> = {};
export function mugWood(brew: BrewId): CanvasTexture {
  if (paint[brew]) return paint[brew];
  const canvas = newCanvas(1, 1);
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext('2d')!, rand = mulberry(473);
  const [field, ink] = brew === 'cider' ? ['#286229', '#ffda78']
    : brew === 'bitter' ? ['#55205f', '#f1dfd6'] : ['#492817', '#efbd67'];
  for (let x = -16; x < 512; x += 32) {
    c.fillStyle = ['#9f6136', '#ae7345', '#8b4f2c', '#a96939'][Math.floor(rand() * 4)];
    c.fillRect(x, 0, 32, 256);
  }
  if (brew !== 'ale') {
    c.fillStyle = field;
    c.fillRect(0, 97, 512, 58);
  }
  for (const y of [97, 101, 150, 154]) {
    c.fillStyle = brew === 'ale' ? '#532e17' : ink;
    c.fillRect(0, y, 512, y === 97 || y === 154 ? 2 : 1);
  }
  for (let x = 0; x < 512; x += 256) {
    c.save();
    c.translate(x + 128, 126);
    c.scale(1, 0.84);
    badge(c, brew, field, ink);
    c.restore();
    for (const sign of [-1, 1]) {
      c.save();
      c.translate(x + 128, 126);
      c.scale(sign, 1);
      c.fillStyle = ink;
      c.fill(new Path2D('M56 0 L67 -5 L111 0 L67 5Z M72 -8 L85 -16 L108 -4Z M72 8 L85 16 L108 4Z'));
      c.restore();
    }
  }
  // The same grain shows through the stain. Cut the stave joins after painting the signs.
  for (let x = -16; x < 512; x += 32) {
    for (let i = 0; i < 55; i++) {
      const u = x + rand() * 32, y = rand() * 300 - 60;
      c.strokeStyle = rand() < 0.6 ? '#29130442' : '#ffe1a732';
      c.lineWidth = 0.4 + rand() * 1.3;
      c.beginPath();
      c.moveTo(u, y);
      c.bezierCurveTo(u + 4, y + 17, u - 5, y + 35, u, y + 42 + rand() * 67);
      c.stroke();
    }
    c.fillStyle = '#221207bb';
    c.fillRect(x, 0, 1.6, 256);
    c.fillStyle = '#ffdc9755';
    c.fillRect(x + 2, 0, 1.2, 256);
  }
  const shade = c.createLinearGradient(0, 0, 0, 256);
  for (const y of [0, 14, 22, 36, 47, 61, 186, 200, 213, 228, 243, 255]) {
    shade.addColorStop(y / 256, y === 14 ? '#ffe19a80' : y === 36 || y === 47 || y === 200 || y === 213
      ? '#210b00bd' : y === 0 || y >= 243 ? '#190a01e8' : 'transparent');
  }
  c.fillStyle = shade;
  c.fillRect(0, 0, 512, 256);
  return paint[brew] = texture(c);
}

function shared(g: Geometry) {
  g.userData.shared = true;
  return g;
}

// Profile runs up the outside, over the rounded lip and down the darker inside.
// Keep the inside off the painted part of the unwrap, even when the mug is tipped right up.
function staves() {
  const { rimR: r, foot, up } = MUG;
  const profile = [
    [0, -foot, 252], [0.033, -foot, 239], [0.035, -foot + 0.002, 232],
    [r, up - 0.002, 20], [r - 0.0005, up - 0.0004, 17], [r - 0.0016, up, 14],
    [r - 0.0028, up - 0.0003, 11], [r - 0.0035, up - 0.002, 7],
    [0.032, -foot + 0.006, 2], [0, -foot + 0.006, 1],
  ];
  const g = lathe(profile.map(([radius, y]) => new Vec2(radius, y)), 32);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - profile[i % profile.length][2] / 256);
  return shared(g);
}

function hoops() {
  const pieces: Geometry[] = [];
  for (const y of [-MUG.foot + 0.018, MUG.up - 0.014]) {
    const r = y > 0 ? 0.041 : 0.038;
    const edge = [[-4, -5], [-1, -5], [0, -4], [0, -3], [-0.5, -2.5],
      [-0.5, 2.5], [0, 3], [0, 4], [-1, 5], [-4, 5]];
    pieces.push(lathe(edge.map(([x, h]) => new Vec2(r + x / 1000, y + h / 1000)), 32));
    for (let i = 0; i < 12; i++) {
      const a = i * turn / 12;
      pieces.push(sphere(0.0021, 6, 4).scale(1, 1, 0.65).translate(0, y, r - 0.0005).rotateY(a));
    }
  }
  return shared(mergeGeometries(pieces));
}

function foam() {
  const canvas = newCanvas(1, 1);
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!, rand = mulberry(614);
  c.fillStyle = '#fffaf3';
  c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1550; i++) {
    const x = rand() * 256, y = rand() * 256, r = 0.6 + 5 * rand() ** 4;
    circle(c, x, y, r, '#96745568');
    circle(c, x, y + r * 0.16, r * 0.82, '#fffcf0');
    circle(c, x - r * 0.25, y - r * 0.32, r * 0.3, '#fff');
  }
  const g = sphere(0.0356, 32, 10, 0, turn, 0, Math.PI / 2).scale(1, 0.32, 1);
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 0.0356, z = p.getZ(i) / 0.0356;
    uv.setXY(i, 0.5 + 0.49 * x, 0.5 + 0.49 * z);
    p.setY(i, p.getY(i) * (1 + 0.12 * Math.sin(7 * x + 4 * z) + 0.08 * Math.cos(11 * z - 8 * x)));
  }
  g.computeVertexNormals();
  return { crown: shared(g), bubbles: texture(c) };
}

let pieces: ReturnType<typeof makeParts> | undefined;
const makeParts = () => ({ wood: staves(), hoops: hoops(), ...foam() });
export const mugParts = () => pieces ??= makeParts();
