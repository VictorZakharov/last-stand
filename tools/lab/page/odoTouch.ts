// tools/lab `odo`'s read of what Odo's hands handle, as solids in the shop's frame: the jars he stocks (their lathe's
// profile), his scale (its base's drums, its post, fork, beam and chains as rods, its pans' dishes) and the gems' bowl
// against his hands' skin (`odoHands.ts`), and his duster's stick against the shelves' boards and brackets. From play:
// "his grip as he approaches looks terrible and wrong" (a jar), "the duster's stick sometimes goes through the shelf",
// "his hand goes through the scale several times". Each solid can be read `wider` than it is, the canary's plant.
import { Box3, Geometry, Mat4, Mesh, Node, Vec2, Vec3 } from './sceneApi.ts';
import type { Odo } from '../../../src/entities/models/merchant';
import type { CrateOf, ScaleParts, Thing } from '../../../src/entities/models/odoLife';
import { boxDepth } from './bookHold';
import { segmentDistance } from './geometry';
import { deepestOf, intoNothing, type HandPoint, type Into } from './odoHands';

/** how far a hand may go into a jar, the scale or the bowl, and the duster's stick into a shelf (m) */
export const TOUCH_MOST = 0.002;

const mm = (m: number): string => (m * 1000).toFixed(1);
/** the jar's stopper over its lathe (world/houses/merchant.ts `dressJar`): its top and its radius (m) */
const STOPPER = { top: 0.21, r: 0.03 };
/** how far under a pan's or the bowl's inside a point is still taken for through it, not under it (m) */
const UNDER_SHELL = 0.03;
/** the duster's stick in its own frame: from its foot up its length (m), and its radius */
const STICK = { length: 0.3, r: 0.013, samples: 16 };

/** `obj`'s frame from the shop's: a point of the shop's frame into the thing's own. */
function intoFrameOf(odo: Odo, obj: Node): Mat4 {
  obj.updateWorldMatrix(true, false);
  const shop = odo.root.parent!;
  return obj.matrixWorld.clone().invert().multiply(shop.matrixWorld);
}

/** A lathe's radius at height `y` (its widest there), from its profile's points (r along x, height along y). */
function latheRadius(profile: Vec2[], y: number): number {
  let r = -Infinity;
  for (let k = 1; k < profile.length; k++) {
    const a = profile[k - 1], b = profile[k];
    if (y < Math.min(a.y, b.y) || y > Math.max(a.y, b.y)) continue;
    const t = b.y === a.y ? 1 : (y - a.y) / (b.y - a.y);
    r = Math.max(r, a.x + (b.x - a.x) * t);
  }
  if (y > profile[profile.length - 1].y && y <= STOPPER.top) r = Math.max(r, STOPPER.r);
  return r;
}

/** How far `points` go into the jar `jar` (its lathe and stopper), read `wider` than it is. */
export function intoJar(odo: Odo, jar: Thing, points: HandPoint[], wider = 0): Into {
  const mesh = jar.obj as Mesh;
  const profile = (mesh.geometry as Geometry).parameters.points;
  const toJar = intoFrameOf(odo, mesh);
  const local = new Vec3();
  return deepestOf(points, (at) => {
    local.copy(at).applyMatrix4(toJar);
    const r = latheRadius(profile, local.y);
    const round = r + wider - Math.hypot(local.x, local.z);
    return Math.min(round, local.y + wider, STOPPER.top + wider - local.y);
  }, (at) => {
    local.copy(at).applyMatrix4(toJar);
    const cm = (m: number) => (m * 100).toFixed(1);
    const where = `${cm(Math.hypot(local.x, local.z))} cm off its axis, ${cm(local.y)} cm up`;
    const which = odo.life.shop.stock.jars.indexOf(jar) + 1;
    const off = jar.held ? `, ${(jar.obj.position.distanceTo(jar.grip.pos) * 100).toFixed(1)} cm off its grip` : '';
    const holds = jar.grip.pos.clone().applyMatrix4(odo.joints.handL.matrixWorld);
    const apart = holds.distanceTo(jar.obj.getWorldPosition(new Vec3()));
    const wrist = odo.root.worldToLocal(odo.joints.handL.getWorldPosition(new Vec3()));
    const missed = wrist.distanceTo(odo.life.doing.L.at);
    const grip = `${odo.life.doing.L.round.toFixed(2)} wrapped, ${mm(apart)} mm from where his hand holds it, `
      + `his wrist ${mm(missed)} mm off its target`;
    return ` (jar ${which}${jar.held ? ', held' : ''}${off}, ${grip}: ${where})`;
  });
}

/** how far off a jar's glass a fingertip's pad may be and still lie on it (m), and how many of a hand's five digits
 *  may lie off it as he holds a jar (from play: his fingers should wrap round its belly, not a fist beside it) */
export const PAD_ON_GLASS = 0.003, PADS_OFF_MOST = 1;

/** A hand's digits' pads against a jar: each digit's least gap between its last segment's skin and the jar's surface
 *  (m; less than 0 inside it), and how many lie off the glass (past `PAD_ON_GLASS`). */
export interface PadsOnJar { gaps: { digit: string; gap: number }[]; off: number }

/** How `points` (one hand's skin) lie on `jar`: each digit's pad against its glass. */
export function padsOnJar(odo: Odo, jar: Thing, points: HandPoint[]): PadsOnJar {
  const mesh = jar.obj as Mesh;
  const profile = (mesh.geometry as Geometry).parameters.points;
  const toJar = intoFrameOf(odo, mesh);
  const local = new Vec3();
  const digits = ['finger 1', 'finger 2', 'finger 3', 'finger 4', 'thumb'];
  const gaps = digits.map((digit) => {
    let gap = Infinity;
    for (const point of points) {
      if (!point.what.includes(`${digit}'s segment 3`)) continue;
      local.copy(point.at).applyMatrix4(toJar);
      const r = latheRadius(profile, local.y);
      if (r > 0) gap = Math.min(gap, Math.hypot(local.x, local.z) - r);
    }
    return { digit, gap };
  });
  return { gaps, off: gaps.filter(({ gap }) => !(gap <= PAD_ON_GLASS)).length };
}

/** How deep `at` is in the scale's parts, each read `wider` than it is, and which part. */
function scaleDepth(parts: ScaleParts, at: Vec3, wider: number): { depth: number; part: string } {
  let depth = -Infinity, part = '';
  const keep = (d: number, what: string) => {
    if (d > depth) [depth, part] = [d, what];
  };
  parts.drums.forEach((drum, k) => {
    const round = drum.r + wider - Math.hypot(at.x - drum.at.x, at.z - drum.at.z);
    keep(Math.min(round, at.y - drum.at.y + wider, drum.at.y + drum.h + wider - at.y), `its base's step ${k + 1}`);
  });
  parts.rods.forEach((rod, k) => {
    keep(rod.r + wider - segmentDistance(at, at, rod.a, rod.b), rod.what ?? `rod ${k + 1}`);
  });
  parts.pans.forEach((pan, k) => {
    // (a dish: through it is under its inside within its rim, as far as `UNDER_SHELL`; and its rim's roll)
    const radial = Math.hypot(at.x - pan.at.x, at.z - pan.at.z), over = at.y - pan.at.y;
    if (radial < pan.r && over > -UNDER_SHELL) keep(dishHeight(radial, pan) - over + wider, `pan ${k + 1}'s dish`);
    keep(0.004 + wider - Math.hypot(radial - pan.r, over - pan.h), `pan ${k + 1}'s rim`);
  });
  return { depth, part };
}

/** a pan's dish (world/houses/merchant.ts `scale`): its inside's height over its floor at `radial` from its middle */
function dishHeight(radial: number, pan: { r: number; h: number }): number {
  const profile = [[0, 0], [0.045, 0.002], [0.062, 0.012], [pan.r, pan.h]];
  for (let k = 1; k < profile.length; k++) {
    const [ra, ya] = profile[k - 1], [rb, yb] = profile[k];
    if (radial <= rb) return ya + ((yb - ya) * (radial - ra)) / (rb - ra);
  }
  return pan.h;
}

/** How far `points` go into the scale (`parts`), read `wider` than it is. */
export function intoScale(parts: ScaleParts, points: HandPoint[], wider = 0): Into {
  const depthOf = (at: Vec3) => scaleDepth(parts, at, wider).depth;
  return deepestOf(points, depthOf, (at) => ` (the scale: ${scaleDepth(parts, at, wider).part})`);
}

/** How far `points` go into the gems' tray (its velvet's top, within its rim), read `wider` than it is: as far as
 *  `UNDER_SHELL` under it. */
export function intoBowl(bowl: { at: Vec3; r: number; floor: number }, points: HandPoint[], wider = 0): Into {
  return deepestOf(points, (at) => {
    const radial = Math.hypot(at.x - bowl.at.x, at.z - bowl.at.z);
    const under = bowl.at.y + bowl.floor + wider - at.y;
    return radial < bowl.r + wider && under > 0 && under < UNDER_SHELL ? under : 0;
  }, () => ' (the tray)');
}

/** How far `points` go into the crates the jars stand on (each as a whole, its slats and what's between them), read
 *  `wider` than they are. */
export function intoCrates(crates: CrateOf[], points: HandPoint[], wider = 0): Into {
  const inside = (crate: CrateOf, at: Vec3): number => {
    const x = at.x - crate.x, z = at.z - crate.z, cos = Math.cos(crate.turn), sin = Math.sin(crate.turn);
    const aside = crate.w / 2 - Math.abs(x * cos - z * sin), ahead = crate.d / 2 - Math.abs(x * sin + z * cos);
    return Math.min(aside, ahead, crate.y + crate.h - at.y, at.y - crate.y) + wider;
  };
  const cm = (m: number) => (m * 100).toFixed(0);
  return deepestOf(
    points,
    at => Math.max(...crates.map(crate => inside(crate, at))),
    at => {
      const low = crates[0],
        high = crates.at(-1)!;
      return ` (${cm(high.y + high.h - at.y)} cm under the lid, ${cm(at.x - low.x)},${
        cm(at.z - low.z)
      } cm from its middle)`;
    }
  );
}

/** How far his duster's stick goes into the shelves (`boards`, the shop's frame), each read `wider` than it is. */
export function stickIntoShelves(odo: Odo, duster: Thing, boards: Box3[], wider = 0): Into {
  const toShop = intoFrameOf(odo, duster.obj).invert();
  let deepest = intoNothing();
  const at = new Vec3();
  for (let k = 0; k <= STICK.samples; k++) {
    at.set(0, (k / STICK.samples) * STICK.length, 0).applyMatrix4(toShop);
    boards.forEach((board, b) => {
      const min = board.min.clone().addScalar(-wider), max = board.max.clone().addScalar(wider);
      const inside = boxDepth(at, min, max, new Vec3(1, 1, 1));
      const depth = STICK.r + inside;
      if (depth <= deepest.depth) return;
      const up = ((k / STICK.samples) * STICK.length * 100).toFixed(0);
      const cm = (m: number) => (m * 100).toFixed(1);
      const where = `${cm(at.y - board.max.y)} cm over its top, ${cm(at.z - board.max.z)} cm past its front`;
      deepest = { depth, at: `the stick ${up} cm up, shelf part ${b + 1} (${where})` };
    });
  }
  return deepest;
}
