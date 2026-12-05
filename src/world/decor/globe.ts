// The Brass Globe (data/decor.ts, a grand piece): a globe of an old world map painted on one canvas (seas deep teal and
// hatched, shallows paler round every coast, lands in faded greens and ochres inked round with rivers and mountains,
// ice at the poles, the lines of latitude and longitude, a compass rose and a cartouche), hung on its axis in a graduated
// brass meridian, over a broad horizon ring on three turned legs and a stretcher, on a moulded walnut foot. Its lands
// were blobs laid over a ball, which floated off it and cut through it (from play, Kenneth's: "fix globe holy").
import { LitMaterial, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { mulberry } from '../../util';
import { fineMats, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the globe's radius (m), how far its axis leans (rad), and its middle's height over the foot */
const R = 0.1;
const LEAN = 0.41;
const MIDDLE = 0.235;
/** the map's size in pixels (twice as wide as high: longitude round, latitude pole to pole); 1.5 MB on the GPU */
const MAP = { w: 768, h: 384 };
/** the continents: their middle (0..1 across the map, 0..1 down it), their size (of the map's height), how ragged */
const LANDS: readonly (readonly [number, number, number, number])[] = [
  [0.12, 0.32, 0.2, 0.35], [0.2, 0.66, 0.15, 0.4], [0.46, 0.3, 0.17, 0.3], [0.52, 0.6, 0.18, 0.35],
  [0.72, 0.36, 0.24, 0.4], [0.86, 0.7, 0.1, 0.3], [0.34, 0.5, 0.05, 0.5], [0.63, 0.78, 0.06, 0.4], [0.95, 0.24, 0.07, 0.5],
];

/** A land's outline: points round its middle, its radius waved by a few sines of its own. */
function coast(x: number, y: number, size: number, ragged: number, rng: () => number): [number, number][] {
  const waves = [0, 1, 2, 3].map(() => ({ k: 2 + ((rng() * 6) | 0), phase: rng() * 6.28, amp: (0.08 + rng() * 0.2) * ragged }));
  const points: [number, number][] = [];
  for (let k = 0; k < 90; k++) {
    const angle = (k / 90) * Math.PI * 2;
    const r = size * (1 + waves.reduce((s, w) => s + Math.sin(angle * w.k + w.phase) * w.amp, 0));
    points.push([x + Math.cos(angle) * r * 1.5, y + Math.sin(angle) * r]);
  }
  return points;
}

/** The map painted on a canvas (drawn once). */
function paintMap(): HTMLCanvasElement {
  const { w, h } = MAP;
  const c = canvasOf(w, h), cx = ctx2d(c), rng = mulberry(4021);
  // (the sea: a deep teal, darker toward the poles, hatched with fine lines of waves)
  const sea = cx.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#1b3b48');
  sea.addColorStop(0.5, '#2a5a66');
  sea.addColorStop(1, '#1b3b48');
  cx.fillStyle = sea;
  cx.fillRect(0, 0, w, h);
  cx.strokeStyle = 'rgba(200,230,220,0.07)';
  cx.lineWidth = 1;
  for (let k = 0; k < 420; k++) {
    const x = rng() * w, y = rng() * h;
    cx.beginPath();
    cx.moveTo(x, y);
    cx.quadraticCurveTo(x + 4, y - 2, x + 8, y);
    cx.stroke();
  }
  // (each land drawn three times across, so those over the map's edge come round the back of the globe)
  const outlines = LANDS.map(([x, y, size, ragged]) => coast(x * w, y * h, size * h, ragged, rng));
  const each = (draw: (pts: [number, number][]) => void) => {
    for (const pts of outlines) for (const off of [-w, 0, w]) draw(pts.map(([x, y]) => [x + off, y] as [number, number]));
  };
  const trace = (pts: [number, number][]) => {
    cx.beginPath();
    pts.forEach(([x, y], i) => (i ? cx.lineTo(x, y) : cx.moveTo(x, y)));
    cx.closePath();
  };
  // (shallows: a paler halo round every coast)
  cx.lineJoin = 'round';
  each((pts) => {
    trace(pts);
    cx.strokeStyle = 'rgba(120,180,170,0.35)';
    cx.lineWidth = 9;
    cx.stroke();
  });
  // (the lands: a faded green, ochre in their middles, mottled)
  each((pts) => {
    trace(pts);
    cx.fillStyle = '#8a9a5a';
    cx.fill();
  });
  // (mottled, and marked with mountains and rivers: kept inside the coasts)
  cx.save();
  cx.beginPath();
  each((pts) => {
    pts.forEach(([x, y], i) => (i ? cx.lineTo(x, y) : cx.moveTo(x, y)));
    cx.closePath();
  });
  cx.clip();
  for (let k = 0; k < 1600; k++) {
    const x = rng() * w, y = rng() * h;
    cx.fillStyle = rng() < 0.5 ? 'rgba(200,170,100,0.16)' : 'rgba(60,80,40,0.14)';
    cx.fillRect(x, y, 3 + rng() * 6, 2 + rng() * 4);
  }
  // (mountains: little inked carets; rivers: thin wandering lines out to the coast)
  cx.strokeStyle = 'rgba(70,50,30,0.8)';
  cx.lineWidth = 1;
  for (const [x, y, size] of LANDS) {
    for (let k = 0; k < 7; k++) {
      const mx = x * w + (rng() - 0.5) * size * h * 1.4, my = y * h + (rng() - 0.5) * size * h * 0.8;
      cx.beginPath();
      cx.moveTo(mx - 3, my + 2);
      cx.lineTo(mx, my - 3);
      cx.lineTo(mx + 3, my + 2);
      cx.stroke();
    }
    cx.strokeStyle = 'rgba(40,80,110,0.7)';
    for (let k = 0; k < 2; k++) {
      let rx = x * w, ry = y * h;
      cx.beginPath();
      cx.moveTo(rx, ry);
      for (let s = 0; s < 8; s++) {
        rx += (rng() - 0.3) * size * h * 0.25;
        ry += (rng() - 0.5) * size * h * 0.2;
        cx.lineTo(rx, ry);
      }
      cx.stroke();
    }
    cx.strokeStyle = 'rgba(70,50,30,0.8)';
  }
  cx.restore();
  // (the coasts inked round)
  each((pts) => {
    trace(pts);
    cx.strokeStyle = '#3a2a18';
    cx.lineWidth = 1.4;
    cx.stroke();
  });
  // (ice at the poles: a ragged white band top and bottom)
  for (const [top, dir] of [[0, 1], [h, -1]] as const) {
    cx.beginPath();
    cx.moveTo(0, top);
    for (let x = 0; x <= w; x += 8) cx.lineTo(x, top + dir * (14 + Math.sin(x * 0.05) * 4 + rng() * 5));
    cx.lineTo(w, top);
    cx.closePath();
    cx.fillStyle = '#e8ecea';
    cx.fill();
    cx.strokeStyle = '#7a8a90';
    cx.stroke();
  }
  // (the lines of latitude and longitude, the equator and the tropics darker)
  cx.strokeStyle = 'rgba(230,210,160,0.35)';
  for (let k = 1; k < 12; k++) {
    cx.beginPath();
    cx.moveTo(0, (k * h) / 12);
    cx.lineTo(w, (k * h) / 12);
    cx.stroke();
  }
  for (let k = 0; k < 24; k++) {
    cx.beginPath();
    cx.moveTo((k * w) / 24, 0);
    cx.lineTo((k * w) / 24, h);
    cx.stroke();
  }
  cx.strokeStyle = 'rgba(180,60,40,0.6)';
  cx.lineWidth = 1.5;
  for (const y of [0.5, 0.37, 0.63]) {
    cx.setLineDash(y === 0.5 ? [] : [5, 4]);
    cx.beginPath();
    cx.moveTo(0, y * h);
    cx.lineTo(w, y * h);
    cx.stroke();
  }
  cx.setLineDash([]);
  // (a compass rose in an open sea, and a cartouche with a title in another)
  const rose = (x: number, y: number, r: number) => {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, long = k % 2 ? r * 0.55 : r;
      cx.beginPath();
      cx.moveTo(x, y);
      cx.lineTo(x + Math.cos(a - 0.2) * r * 0.25, y + Math.sin(a - 0.2) * r * 0.25);
      cx.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long);
      cx.closePath();
      cx.fillStyle = k % 2 ? '#c8b080' : '#e8d8a8';
      cx.fill();
      cx.strokeStyle = '#3a2a18';
      cx.stroke();
    }
    cx.beginPath();
    cx.arc(x, y, r * 1.1, 0, Math.PI * 2);
    cx.stroke();
  };
  rose(0.32 * w, 0.75 * h, 18);
  rose(0.6 * w, 0.45 * h, 12);
  cx.fillStyle = '#e6d6a8';
  cx.strokeStyle = '#3a2a18';
  cx.fillRect(0.02 * w, 0.48 * h, 64, 26);
  cx.strokeRect(0.02 * w, 0.48 * h, 64, 26);
  cx.fillStyle = '#3a2a18';
  cx.font = 'italic 10px serif';
  cx.fillText('Orbis', 0.02 * w + 16, 0.48 * h + 12);
  cx.fillText('Terrarum', 0.02 * w + 10, 0.48 * h + 22);
  return c;
}

let paper: LitMaterial | null = null;
/** The globe's paper: its map, made once and shared by both rooms. */
export const mapMaterial = (): LitMaterial =>
  (paper ??= new LitMaterial({ map: textureFromCanvas(paintMap()), roughness: 0.42, envMapIntensity: 1.2 }));

export function model(root: Node, M: Mats): void {
  // (built a little large and brought to the pieces' height)
  const g = new Node();
  g.scale.setScalar(0.9);
  root.add(g);
  void M;
  const F = fineMats();
  // (the foot: a moulded walnut disc, a brass bead in its cove; a turned column up to the stretcher's hub)
  part(g, turned([[0, 0], [0.088, 0], [0.091, 0.005], [0.088, 0.01], [0.082, 0.013], [0.084, 0.018], [0.07, 0.024],
    [0.05, 0.03], [0.032, 0.034], [0, 0.034]], 40), F.walnut);
  ring(g, 0.0835, 0.002, F.brass, [0, 0.0155, 0], [0, 0], 40);
  part(g, turned([[0, 0.034], [0.026, 0.034], [0.03, 0.04], [0.02, 0.05], [0.016, 0.07], [0.024, 0.085], [0.016, 0.1],
    [0.012, 0.106], [0.016, 0.11], [0, 0.11]], 18), F.walnut);
  // (three legs, each turned and splayed, from the foot's rim up to the horizon ring's underside, a stretcher between)
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3 + 0.3;
    const foot = { x: Math.sin(a) * 0.07, z: Math.cos(a) * 0.07 }, top = { x: Math.sin(a) * 0.106, z: Math.cos(a) * 0.106 };
    const leg = new Node();
    leg.position.set(foot.x, 0.024, foot.z);
    const dx = top.x - foot.x, dz = top.z - foot.z, dy = 0.186 - 0.024;
    leg.rotation.set(Math.atan2(dz, dy), 0, -Math.atan2(dx, Math.hypot(dy, dz)));
    g.add(leg);
    const long = Math.hypot(dx, dy, dz);
    part(leg, turned([[0, 0], [0.008, 0], [0.006, 0.02], [0.009, 0.04], [0.005, 0.07], [0.0055, long - 0.02],
      [0.0075, long - 0.01], [0.006, long], [0, long]], 10), F.walnut);
    part(g, shapes.sphere(0.0085, 10, 8), F.brass, [Math.sin(a) * 0.072, 0.03, Math.cos(a) * 0.072]);
    // (the stretcher's arm from the column's hub out to the leg)
    const arm = shapes.cylinder(0.004, 0.004, 0.075, 8).rotateZ(Math.PI / 2).translate(0.0375 + 0.012, 0, 0);
    part(g, arm, F.brass, [0, 0.105, 0], [0, a - Math.PI / 2, 0]);
  }
  // (the horizon ring: a broad flat band of paper with its degrees and months, rimmed in walnut on both edges)
  const horizon = shapes.ring(R + 0.008, R + 0.028, 64, 1).rotateX(-Math.PI / 2);
  part(g, horizon, F.parchment, [0, 0.19, 0]);
  ring(g, R + 0.008, 0.0028, F.walnut, [0, 0.19, 0], [0, 0], 64);
  ring(g, R + 0.028, 0.004, F.walnut, [0, 0.189, 0], [0, 0], 64);
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2, r0 = R + 0.012, r1 = R + (k % 3 ? 0.018 : 0.024);
    const tick = shapes.box(r1 - r0, 0.0006, 0.0008).translate((r0 + r1) / 2, 0, 0);
    part(g, tick, F.ebony, [0, 0.1903, 0], [0, a, 0]);
  }
  // (the globe on its leaning axis, painted with its map)
  const pivot = new Node();
  pivot.position.set(0, MIDDLE, 0);
  pivot.rotation.z = LEAN;
  g.add(pivot);
  part(pivot, shapes.sphere(R, 48, 32), mapMaterial(), [0, 0, 0], [0, 0.6, 0]);
  // (the meridian: a flat brass band round it edge-on, standing clear of the paper, graduated in fine ticks along its
  // face; the axis's pins through it at the poles, a gilt hour circle at the north)
  const meridian = turned([[R + 0.009, -0.003], [R + 0.016, -0.003], [R + 0.016, 0.003], [R + 0.009, 0.003]], 64);
  part(pivot, meridian, F.brass, [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * Math.PI * 2, long = k % 6 ? 0.0025 : 0.005;
    // (none where the band runs through the cradle's jaws, at its lowest)
    const fromLowest = Math.atan2(Math.sin(a + LEAN - Math.PI), Math.cos(a + LEAN - Math.PI));
    if (Math.abs(fromLowest) < 0.3) continue;
    const tick = shapes.box(0.0006, long, 0.0006).translate(0, R + 0.0155 - long / 2, 0);
    part(pivot, tick, F.ebony, [0, 0, 0.0033], [0, 0, a]);
  }
  for (const s of [-1, 1]) {
    part(pivot, shapes.cylinder(0.003, 0.003, 0.028, 8), F.brass, [0, s * (R + 0.008), 0]);
    part(pivot, shapes.sphere(0.006, 10, 8), F.gold, [0, s * (R + 0.024), 0]);
  }
  part(pivot, shapes.ring(0.006, 0.02, 32, 1).rotateX(-Math.PI / 2), F.gold, [0, R + 0.0185, 0]);
  // (the meridian's foot: a brass cradle on the column's top, its jaws round the band's lowest point)
  part(g, turned([[0, 0.11], [0.012, 0.11], [0.008, 0.114], [0.008, 0.117], [0, 0.117]], 12), F.brass);
  for (const s of [-1, 1]) part(g, shapes.box(0.014, 0.012, 0.003), F.brass, [0, 0.122, s * 0.0049]);
}
