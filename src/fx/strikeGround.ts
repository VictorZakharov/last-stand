// Where a held strike will land, shown on the ground before it's let go (from the owner: "preview a line attack before I release
// cursor", then of a cut from the side: "is it telegraphed too ? so the user knows what they are doing"). One shape of
// light, bent to the strike: an arrow straight ahead for a thrust and round before him the way a cut across goes, a wedge
// opening from his feet for an upswing, and a round where an overhead comes down. It fills as he gathers, gold once it's a Power Strike, a ring under each it will hit.
// Who that is, is the blow's own to say (combat/powerStrike.ts).
import { Attribute, DynamicDrawUsage, floats, Geometry, Mesh, type Vec3 } from '../engine/api/index.ts';
import { additive } from '../core/materials';
import { tunable } from '../core/tuning';
import { G } from '../state';
import { TAU } from '../util';
import { groundHeight } from '../world/ground';
import { addEffect } from './effects';

export const STRIKE_GROUND = tunable('strikeGround', {
  /** how bright it is as it fills and once it's full, and how long it takes to come and to go (s) */
  filling: 0.7, full: 1.5, eases: 0.12,
});
export const GOLD = 0xffc070, HOT = 0xffe9b8;
/** the rows of points along it, its arrowhead's length (m), and how far over the ground it lies (m) */
const ROWS = 48, HEAD = 1.1, LIES = 0.07;
/** across it, out from its middle: where each line of points is (a share of its half width) */
const ACROSS = [-1.09, -1, -0.9, -0.2, 0, 0.2, 0.9, 1, 1.09];
/** the light of its edges, and of what flows down its middle; of the streak burnt down it after */
const AIMED = [0, 1, 0.1, 0.12, 0.2, 0.12, 0.1, 1, 0], BURNT = [0, 0, 0, 0.3, 1, 0.3, 0, 0, 0];
/** what flows along it as he holds it: how long each wave is (m) and how many pass a second */
const WAVE = 1.6, PASS = 1.1;
/** the ring under each it will strike: its points round, and how far out of the foe's side it lies (m) */
const ROUND = 28, OUT = 0.1;
/** how near him a cut across is shown from (m) */
const INNER = 0.95;
/** how high over the ground a leap's way leaves him (m) */
const CHEST = 0.9;

type Flat = Pick<Vec3, 'x' | 'z'>;
export type Lit = Mesh<Geometry, ReturnType<typeof additive>>;

/** A shape on the ground, as an arrow laid along it. */
export interface Ground {
  /** how long it is, and where along it its light begins (m) */
  long: number;
  starts: number;
  /** where the point `along` it and `out` from its middle (-1 to 1) is put, into `to` */
  at(along: number, out: number, to: { x: number; z: number }): void;
  /** how far on its fill and its flow have come there (m), of `runs` */
  on(along: number, out: number): number;
  runs: number;
  /** whether its far end is an edge too, lit across */
  capped?: boolean;
  /** how high it lies `along` it, where it isn't on the ground: a leap's way through the air (m, the world's) */
  high?(along: number): number;
}

/** Where a lane lies: from him, the way it goes, how far and how wide to either side (m). */
export interface Lane { from: Flat; way: Flat; far: number; half: number }

/** How wide an arrow is with `left` of it to go (m): barbed, then in to a point. */
const barbed = (left: number, head: number): number => (left < head ? 1.35 * left / head : 1);

export function laneGround({ from, way, far, half }: Lane): Ground {
  const head = Math.min(HEAD, far * 0.4);
  return { long: far, starts: Math.min(0.7, far * 0.3), runs: far, on: (along) => along, at(along, out, to) {
    const wide = out * half * barbed(far - along, head);
    to.x = from.x + way.x * along + way.z * wide;
    to.z = from.z + way.z * along - way.x * wide;
  } };
}

/** Round before him, `across` in all (rad) and out to `reach` (m), going to his left (`side` 1) or his right (-1). */
export function sweepGround(from: Flat, facing: number, side: number, across: number, reach: number): Ground {
  const middle = (INNER + reach) / 2, half = (reach - INNER) / 2, body = across * middle, long = body + HEAD;
  return { long, starts: 0, runs: long, on: (along) => along, at(along, out, to) {
    // (its head past the last it takes in: within it, the arrow narrowed where the cut doesn't)
    const angle = facing + side * (along / middle - across / 2), far = middle + out * half * barbed(long - along, HEAD);
    to.x = from.x + Math.sin(angle) * far;
    to.z = from.z + Math.cos(angle) * far;
  } };
}

/** A wedge opening from him, `across` in all (rad) and out to `reach` (m). (An arrow so short was all head, and lay hidden
 *  under those it was for.) */
export function wedgeGround(from: Flat, facing: number, across: number, reach: number): Ground {
  return { long: reach, starts: 0.45, runs: reach, capped: true, on: (along) => along, at(along, out, to) {
    to.x = from.x + Math.sin(facing + out * across / 2) * along;
    to.z = from.z + Math.cos(facing + out * across / 2) * along;
  } };
}

/** A leap's way through the air `far` along `way`, `lift` over the ground at its middle, out of his chest and down to where he
 *  lands (m). */
export function leapGround({ from, way, far, half }: Lane, lift: number): Ground {
  const low = groundHeight(from.x, from.z), end = groundHeight(from.x + way.x * far, from.z + way.z * far);
  return { ...laneGround({ from, way, far, half }), high(along) {
    const k = along / far;
    return low + (end - low) * k + lift * 4 * k * (1 - k) + CHEST * (1 - k) + LIES;
  } };
}

/** A round where a blow comes down, filling out from its middle. */
export function roundGround(middle: Flat, round: number): Ground {
  return { long: TAU, starts: 0, runs: round, on: (_along, out) => Math.max(0, round * (1 + out) / 2), at(along, out, to) {
    const far = Math.max(0, round * (1 + out) / 2);
    to.x = middle.x + Math.sin(along) * far;
    to.z = middle.z + Math.cos(along) * far;
  } };
}

/** The mesh a shape is laid in, its points moved each frame it's shown. */
export function groundMesh(): Lit {
  const points = ROWS * ACROSS.length, index: number[] = [];
  for (let row = 1; row < ROWS; row++) for (let i = 1; i < ACROSS.length; i++) {
    const at = row * ACROSS.length + i, before = at - ACROSS.length;
    index.push(before - 1, at - 1, at, before - 1, at, before);
  }
  const shape = new Geometry();
  for (const name of ['position', 'color']) {
    shape.setAttribute(name, new Attribute(new Float32Array(points * 3), 3).setUsage(DynamicDrawUsage));
  }
  shape.setIndex(index);
  const material = additive(GOLD, 1, 1);
  material.vertexColors = true;
  const mesh = new Mesh(shape, material);
  mesh.name = 'strike ground';
  mesh.frustumCulled = false;
  return mesh;
}

const spot = { x: 0, z: 0 };
/** `mesh` laid as `ground`: `light` says how bright it is `on` along it (m), `shares` of that across it. */
function lay(mesh: Lit, ground: Ground, shares: readonly number[], light: (on: number, column: number) => number): void {
  const place = mesh.geometry.getAttribute('position'), colour = mesh.geometry.getAttribute('color');
  const { long, starts } = ground;
  for (let row = 0, k = 0; row < ROWS; row++) {
    const along = starts + (long - starts) * row / (ROWS - 1), comes = starts ? Math.min(1, (along - starts) / 0.8 + 0.05) : 1;
    for (let column = 0; column < ACROSS.length; column++, k++) {
      const out = ACROSS[column], end = ground.capped && row >= ROWS - 3 && Math.abs(out) <= 1;
      const share = end ? row === ROWS - 2 ? 1 : 0 : shares[column];
      const bright = comes * share * light(ground.on(along, out), end ? 1 : column);
      ground.at(along, out, spot);
      place.setXYZ(k, spot.x, ground.high?.(along) ?? groundHeight(spot.x, spot.z) + LIES, spot.z);
      colour.setXYZ(k, bright, bright, bright);
    }
  }
  place.needsUpdate = true;
  colour.needsUpdate = true;
}

/** The streak burnt down the middle of `ground` as far as `point` (m), `bright`, `dies` of the way out (0 to 1.6), going from
 *  where it began on. */
export function layBurnt(mesh: Lit, ground: Ground, point: number, bright: number, dies: number): void {
  lay(mesh, ground, BURNT, (on) => (on > point ? 0 : bright * Math.min(1, Math.max(0, 1 + 0.6 * on / ground.runs - dies))));
}

/** One it will strike: where he stands and how wide he is (m). */
export interface Target { pos: Flat; radius: number }
/** What's shown: the shape, and those it will strike. */
export interface Shown { ground: Ground; /** another with it: his way through the air */ over?: Ground; targets: readonly Target[]; /** its colour once full (none: a Power Strike's gold) */ tint?: number }
interface Asked { shown: Shown; share: number; /** what's shown once he has let go, till it lands (null: no more of it) */ goes: () => Shown | null }
let asked: Asked | null = null;
let showing = false;
/** those last shown as struck, for the lab to hold the blow to */
export const MARKED: { targets: readonly Target[] } = { targets: [] };

/** This frame's shape of the strike held, `share` of the way to a Power Strike (1: it is one). Not asked for, it lies on
 *  where `goes` says while his strike is on its way, then goes. */
export function showGround(shown: Shown, share: number, goes: () => Shown | null): void {
  asked = { shown, share, goes };
  if (showing) return;
  showing = true;
  const mesh = groundMesh(), above = groundMesh(), marks: Lit[] = [];
  above.name = 'strike way';
  G.scene.add(mesh, above);
  let last = asked, seen = 0, clock = 0;
  addEffect({
    update(dt: number) {
      clock += dt;
      const going = asked ? null : last.goes();
      if (asked) last = asked;
      else if (going) last = { ...last, shown: going };
      if (asked || going) MARKED.targets = last.shown.targets;
      seen = Math.min(1, Math.max(0, seen + (asked || going ? dt : -dt) / STRIKE_GROUND.eases));
      asked = null;
      const { share, shown: { ground, over, targets, tint = GOLD } } = last, full = share >= 1;
      const breath = full ? 1 + 0.12 * Math.sin(clock * TAU * 0.9) : 1;
      const light = (shape: Ground) => (on: number, column: number): number => {
        const bright = seen * (full ? STRIKE_GROUND.full * breath : on < share * shape.runs ? STRIKE_GROUND.filling : 0.16);
        const edge = Math.abs(ACROSS[column]) >= 1;
        return edge ? bright : bright * (0.4 + 2.2 * Math.max(0, Math.sin((on / WAVE - clock * PASS) * TAU)) ** 3);
      };
      above.visible = !!over;
      for (const [lying, shape] of [[mesh, ground], [above, over]] as const) {
        if (!shape) continue;
        lying.material.color.set(full ? tint : HOT);
        lay(lying, shape, AIMED, light(shape));
      }
      while (marks.length < targets.length) {
        const mark = targetRing();
        G.scene.add(mark);
        marks.push(mark);
      }
      marks.forEach((mark, i) => {
        mark.visible = i < targets.length;
        if (!mark.visible) return;
        const { pos, radius } = targets[i];
        mark.position.set(pos.x, groundHeight(pos.x, pos.z) + LIES + 0.01, pos.z);
        mark.scale.setScalar(radius + OUT);
        mark.material.color.set(tint);
        mark.material.opacity = seen * (full ? 0.95 : 0.4 * share);
      });
      return seen > 0;
    },
    dispose() {
      showing = false;
      for (const mark of marks) { G.scene.remove(mark); mark.material.dispose(); }
      for (const lying of [mesh, above]) {
        G.scene.remove(lying);
        lying.geometry.dispose();
        lying.material.dispose();
      }
    },
  });
}

let ringShape: Geometry | null = null;
/** A ring flat on the ground, a metre to its brightest. */
function targetRing(): Lit {
  if (!ringShape) {
    const xyz: number[] = [], rgb: number[] = [], index: number[] = [];
    for (let i = 0; i <= ROUND; i++) {
      const a = TAU * i / ROUND, k = i * 3;
      for (const [out, light] of [[0.84, 0], [1, 1.5], [1.08, 0]]) {
        xyz.push(Math.sin(a) * out, 0, Math.cos(a) * out);
        rgb.push(light, light, light);
      }
      if (i) for (let n = k; n < k + 2; n++) index.push(n - 3, n, n + 1, n - 3, n + 1, n - 2);
    }
    ringShape = shapeOf(xyz, rgb, index);
  }
  return lit(ringShape, GOLD, 'strike target');
}

/** A shape made once and shared by all drawn of it. */
export function shapeOf(xyz: number[], rgb: number[], index: number[]): Geometry {
  const shape = new Geometry();
  shape.setAttribute('position', floats(xyz, 3));
  shape.setAttribute('color', floats(rgb, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  shape.userData.shared = true;
  return shape;
}

export function lit(shape: Geometry, colour: number, name: string): Lit {
  const material = additive(colour, 1, 0);
  material.vertexColors = true;
  const mesh = new Mesh(shape, material);
  mesh.name = name;
  return mesh;
}

/** One of each, for the loading screen's warm-up. */
export const groundSamples = (): Mesh[] => [groundMesh(), targetRing()];
