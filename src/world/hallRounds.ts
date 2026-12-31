// Two short rounds on the eastern wing of the Hall. Each runs from the
// furthest work stop via a second one to a separate place under the eave.
import { TERRACE, type Spot } from '../data/village';
import { LitMaterial, Mesh, Node, Vec3 } from '../engine/api/index';
import * as shapes from '../engine/api/shapes/index';
import { clamp, lerp, mulberry } from '../util';
import type { Body, Doing } from './castle/folk';
import type { Palette } from './castle/outfit';
import { gardenShears, raisedCut } from './castle/shears';
import { ToolRest } from './castle/toolRest';
import { flowers } from './flowers';
import { windingLine } from './villagePlan';

export type HallJob = 'planter' | 'hallKeeper';
export const ALYS: Palette = { tunic: 0x29574d, sleeve: 0xb1aa97, hose: 0x3b4839, apron: 0xb8a57b, hat: 0xbd822f };
export const EDWIN: Palette = { tunic: 0x3c5478, sleeve: 0x4b6891, hose: 0x343241, apron: 0x825038 };
const { high, front, x, half } = TERRACE;
// Top of the 75 cm parapet and its 12 cm coping (village.ts, ledgeWall).
const sill = high + 0.87, boxZ = front + 0.18;
const tubs = [x + half - 1.05, x + half - 3.41];
const standZ = boxZ - 0.79;

export function terraceWalk(job: HallJob) {
  const gardener = job === 'planter';
  const marks: Spot[] = gardener
    ? [[tubs[0], standZ], [6.76, -11.88], [tubs[1], standZ], [5.11, -12.14], [5, -12.94]]
    : [[6.38, -20.72], [7.65, -17.29], [7.47, -15.18], [6.94, -13.57], [5.87, -13.98], [5.04, -14.22]];
  const line = windingLine(marks, 0.055);
  const count = line.length - 1;
  const [mx, mz] = marks[gardener ? 2 : 3];
  let length = 0, park = 0, nearest = Infinity;
  for (let i = 1; i <= count; ++i) {
    const [a, b] = line[i];
    length += Math.hypot(a - line[i - 1][0], b - line[i - 1][1]);
    const dist = Math.hypot(a - mx, b - mz);
    if (dist < nearest) { nearest = dist; park = i / count; }
  }
  park *= length;
  return {
    length, park,
    offShift(hour: number) {
      return gardener ? hour < 6 || hour >= 19.5 : hour < 5 || hour >= 23;
    },
    point(at: number, p: Vec3) {
      const u = count * clamp(at / length, 0, 1), i = Math.min(count - 1, Math.floor(u)), f = u - i;
      return p.set(lerp(line[i][0], line[i + 1][0], f), high, lerp(line[i][1], line[i + 1][1], f));
    },
    passage: () => 0,
    advance: (_at: number, _shift: number, step: number) => step,
    facing(at: number) {
      if (at === length) return gardener ? 1.3 : 0.72;
      return gardener ? 0 : at === park ? -0.55 : -1.41;
    },
    dwell(at: number, beat: number, hour: number) {
      // Longer in the morning beds. At dusk Edwin lingers over the lit windows.
      if (gardener) return (hour < 11 ? 16 : 12) + 2.1 * Math.cos(beat * 2.76);
      return (at === park ? 8.1 : hour > 17 || hour < 6 ? 12.8 : 6.4) + 1.8 * Math.sin(beat * 1.74);
    },
  };
}

/** The clay trays sit entirely on the cap. Nothing added on the paving or the stairs. */
export function flowerBoxes(scene: Node) {
  const clay = new LitMaterial({ color: 0x985433, roughness: 0.87 });
  const rim = new LitMaterial({ color: 0xb96e47, roughness: 0.78 });
  const earth = new LitMaterial({ color: 0x352319 });
  const foliage = new LitMaterial({ vertexColors: true, roughness: 0.92 });
  const rng = mulberry(934);
  for (const x of tubs) {
    const trough = new Mesh(shapes.roundedBox(0.79, 0.084, 0.293, 2, 0.02), clay);
    trough.position.set(x, sill + 0.042, boxZ);
    const edge = new Mesh(shapes.roundedBox(0.833, 0.032, 0.33, 2, 0.01), rim);
    edge.position.y = 0.037;
    const soil = new Mesh(shapes.box(0.786, 0.01, 0.294), earth);
    soil.position.y = 0.05;
    const stems = new Mesh(flowers({ count: 8, half: 0.37, deep: 0.2, size: 1.34 }, rng), foliage);
    stems.position.y = 0.055;
    trough.add(edge, soil, stems);
    scene.add(trough);
  }
}

/** Follow the castle trellis cut and its two-handed grip. The points are
 * above the clay, held back across the apron on the walk to the next box. */
export function trimming(body: Body) {
  const left = new Vec3(), right = new Vec3(), gaze = new Vec3();
  const mats = {
    planks: new LitMaterial({ color: 0x794027 }), gold: new LitMaterial({ color: 0xaa8344 }),
    iron: new LitMaterial({ color: 0x393e42 }), steel: new LitMaterial({ color: 0x979d9f, roughness: 0.4 }),
  };
  const shears = gardenShears(body, mats);
  const clip = new ToolRest(body, body.root, { ...mats, timber: mats.planks, leather: mats.planks },
    { facing: 0 }, 'gardener');
  const open = { action: 'prune' as const, onArch: true, putAway: 0 };
  const level = { action: 'level' as const, onArch: false, putAway: 0 };
  const closed = { action: null, onArch: false, putAway: 0 };
  let tool: typeof open | typeof level | typeof closed = closed;
  return {
    leave() { clip.leave(); },
    get progress() { return clip.fraction; },
    seek(progress: number) { clip.seek(progress); },
    advance(dt: number, away: boolean) {
      clip.closing = away;
      if (!clip.carrying && !(away && clip.packed)) clip.advance(dt);
    },
    work(doing: Doing, elapsed: number) {
      if (clip.closing && clip.packed) return;
      const byRim = body.root.position.z > front - 0.9 && Math.cos(body.root.rotation.y) > 0.66;
      tool = elapsed >= 0 && elapsed < 4.1 ? open : byRim ? level : closed;
      if (tool === open) {
        raisedCut(doing, left, right, gaze, elapsed, elapsed / 4.1, false);
        doing.look = body.root.localToWorld(gaze);
      } else if (byRim) {
        doing.left = left.set(0.083, 1.104, 0.26);
        doing.right = right.set(-0.083, 1.104, 0.26);
      } else {
        doing.left = left.set(0.083, 1.04, 0.29);
        doing.right = right.set(-0.083, 1.04, 0.29);
      }
      tool.putAway = 0;
      if (!clip.carrying) clip.reach(doing, tool, 0);
    },
    pose(dt: number) {
      if (clip.held) shears(dt, tool);
      else clip.hands();
    },
  };
}
