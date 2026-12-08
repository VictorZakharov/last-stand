// `lab trials`' tunnel and the chamber's pieces (`src/world/trials/tunnel.ts`, `crystals.ts`, `lantern.ts`, `altar.ts`,
// `boulders.ts`, `flags.ts`; Kenneth's round 5): the way in as the player walks it, pictured over his shoulder (where
// he arrives, the blocked crevice behind him, round the bend, at the stairs' head, at the tunnel's mouth as the
// chamber opens before him), and walked down its stairs, W held, his feet following the steps down to the chamber's
// floor; each new piece pictured close up (a cluster of crystals, a lantern on its post, the altar, the floor's carved
// ring, the boulders, the towers against the far wall, the hero under the stone's glow); and the walls cut away as they
// should be: from eyes all round the chamber, at a man's height and over him, a slice of the cavern's rock may be cut
// only where the eye stands within its own way round (cut by the eye's way, every slice near the front went as he
// stood by it, the far walls among them, and the screen beside him went black). Its canary cuts the slice across from
// the eye too.
import type { Lab, Pictured } from './lab';
import { Vec3 } from './sceneApi.ts';
import { stand, viewAs } from './houses';
import { G } from '../../../src/state';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { freeCamOn, placeFreeCam, setFreeCam } from '../../../src/dev/freeCam';
import { groundHeight } from '../../../src/world/ground';
import { insideOf } from '../../../src/data/houses';
import { CLIMB, STONE } from '../../../src/data/houses/trials';
import { guardReach, TUNNEL, UP_STAIR } from '../../../src/world/trials/shape';
import { villageObject } from '../../../src/game/village';
import { PORTAL } from '../../../src/world/trials/portal';

/** the frames a stand or a view settles for */
const SETTLE = 20;
/** the cavern's slices round the island, and how far past its own way round an eye may stand and a slice still go */
const SLICES = 16;
const SLICE_REACH = Math.PI / SLICES + 0.08;
/** the eyes the walls are read from: this many ways round, at these shares of the guard's reach, at these heights */
const EYE_WAYS = 32;
const EYE_SHARES: readonly number[] = [0.3, 0.7, 1.0];
const EYE_HEIGHTS: readonly number[] = [1.7, 7];
/** the stairs' walk: from the landing over them, down the tunnel to its mouth; the frames W is held at most */
const STAIRS_FROM: readonly [number, number] = [0, TUNNEL.stairs[1] + 0.3];
const STAIRS_FRAMES = 300;
/** how far his body may stand off the floor's height under him as he walks the stairs (m): it eases to the floor's
 *  height at 14 a second (`Player`), so running down their slope it trails it by his fall a second over 14, some
 *  0.2 m (the stairs read stepped trailed 0.25, a step behind) */
const FEET_OFF = 0.25;

/** the stair up's climb: the frames W is held up it at most, and how far either side of the last step he may climb
 *  his body may stop (m) */
const CLIMB_FRAMES = 240;
const CLIMB_SHORT = 0.25;
/** the way he faces climbing the stair up (rad about y: π/2 faces +x) */
const WEST = -Math.PI / 2;

/** the way round (rad) the rim's stones are pictured at, and the way a bunch of towers stands (the cavern's second
 *  bunch, `TOWER_BUNCHES` in cavern.ts, give or take its jitter) */
const RIM_WAY = 0.9;
/** the crack's line along the tunnel's west leg (z: tunnel.ts' `WEST_Z`, the bend's middle and its radius) */
const CREVICE_Z = TUNNEL.stairs[1] + 2;
const TOWER_WAY = 1.45;
/** a man's eyes over the floor (m) */
const EYE_HIGH = 1.7;

/** an eye a little in from the rim at `way`, looking along it and down at its stones */
function rimView(way: number): [Vec3, Vec3] {
  const reach = guardReach(way) + 0.8, along = way + 0.3;
  const eye = new Vec3(Math.sin(along) * (reach - 2), 1.7, Math.cos(along) * (reach - 2));
  return [eye, new Vec3(Math.sin(way) * (reach - 0.6), 0, Math.cos(way) * (reach - 0.6))];
}

/** an eye at the rim toward a bunch of towers, looking out across the water at them */
function towersView(): [Vec3, Vec3] {
  // (a step out past the rim and up, as `trials-edge-across` stands: from inside it the rim's own rock hid them)
  // (round 7: 2 m past the rim the nearest tower filled the frame, a face of rock like the wall's; from back on the
  // island and up, two bunches stand in it with the wall behind)
  const back = guardReach(TOWER_WAY) - 5;
  const eye = new Vec3(Math.sin(TOWER_WAY) * back, 10, Math.cos(TOWER_WAY) * back);
  return [eye, new Vec3(Math.sin(TOWER_WAY) * 38, -20, Math.cos(TOWER_WAY) * 38)];
}

/** an eye at the rim at a man's height toward the same bunch, as a player standing there sees the towers (round 8:
 *  "show them from the island at eye height too") */
function towersAtEyes(): [Vec3, Vec3] {
  const at = guardReach(TOWER_WAY) - 0.3;
  const eye = new Vec3(Math.sin(TOWER_WAY) * at, EYE_HIGH, Math.cos(TOWER_WAY) * at);
  return [eye, new Vec3(Math.sin(TOWER_WAY) * 34, -6, Math.cos(TOWER_WAY) * 34)];
}

/** What the tunnel's part found. */
export interface TunnelFound { lines: string[]; problems: string[]; caught: boolean }

/** He stood at (x, z) facing `facing`, the camera settled behind him, and the screen pictured. */
async function shotAt(lab: Lab, label: string, at: readonly [number, number], facing: number, note: string):
  Promise<Pictured> {
  await stand(lab, at, facing);
  faceCamera(facing);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
  return lab.screen(label, [note]);
}

/** A picture from the free camera at `from`, looking at `to`. */
async function freeShot(lab: Lab, label: string, from: Vec3, to: Vec3, note: string): Promise<Pictured> {
  setFreeCam(true);
  if (!freeCamOn()) throw new Error('lab: trials: the free camera never came on (a dev build has it)');
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  placeFreeCam(from, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
  await lab.step(4);
  const shot = await lab.screen(label, [note]);
  setFreeCam(false);
  await lab.step(2);
  return shot;
}

/** The way in pictured over his shoulder, as he walks it. */
async function wayInPictured(lab: Lab, moments: Pictured[]): Promise<void> {
  const enter = insideOf('trials');
  const arrive: readonly [number, number] = [enter.x, enter.z];
  moments.push(await shotAt(lab, 'trials-tunnel-arrive', arrive, enter.facing, 'where he arrives, the tunnel ahead'));
  const crevice = 'behind him where he arrives: the old stair he came down, going up into the glowing mist';
  moments.push(await shotAt(lab, 'trials-tunnel-crevice', [CLIMB.stand[0] + 1.6, CLIMB.stand[1]], -Math.PI / 2, crevice));
  // (looking up the stair from below, its head lost in the mist where he came down)
  const upEye = new Vec3(TUNNEL.end + 3.4, TUNNEL.rise + 1.1, CREVICE_Z + 0.9);
  const upAt = new Vec3(TUNNEL.end - 2.4, TUNNEL.rise + 4.6, CREVICE_Z);
  moments.push(await freeShot(lab, 'trials-tunnel-crevice-up', upEye, upAt, 'up the stair: its head lost in the mist'));
  const bend = 'round the bend, the lantern on its bracket, the stairs going down';
  moments.push(await shotAt(lab, 'trials-tunnel-bend', [-1.6, 22], Math.PI * 0.75, bend));
  moments.push(await shotAt(lab, 'trials-tunnel-stairs', STAIRS_FROM, Math.PI, 'at the stairs\' head, looking down'));
  const reveal = 'at the tunnel\'s mouth: the chamber opens before him, the stone in its light';
  moments.push(await shotAt(lab, 'trials-tunnel-reveal', [0, TUNNEL.mouth + 0.6], Math.PI, reveal));
  const steps = new Vec3(1.1, TUNNEL.rise + 1.2, TUNNEL.stairs[1] + 0.8);
  const stepsAt = new Vec3(-0.2, 0.5, TUNNEL.stairs[0]);
  moments.push(await freeShot(lab, 'trials-tunnel-steps', steps, stepsAt, 'the stairs close up, from their head'));
  // (from behind the chamber's front rock, over the tunnel: its whole way, the rock's back faces unseen)
  const over = new Vec3(4, 10, 31), overAt = new Vec3(-2, 1, 19.5);
  moments.push(await freeShot(lab, 'trials-tunnel-over', over, overAt, 'the whole way of the tunnel, from over it'));
}

/** W held down the stairs from the landing: how far his feet stood off the floor at the worst, and where he ended. */
async function stairsWalked(lab: Lab): Promise<{ off: number; endZ: number; endY: number }> {
  await stand(lab, STAIRS_FROM, Math.PI);
  faceCamera(Math.PI);
  settleCamera(G.player.pos);
  let off = 0;
  for (let frame = 0; frame < STAIRS_FRAMES && G.player.pos.z > TUNNEL.mouth - 1; frame++) {
    await lab.step(1, () => ({ keys: ['w'] }));
    // (his body's height, eased to the floor's under him: `pos` is his place on the floor's plane)
    const { x, z } = G.player.pos, y = G.player.obj.position.y;
    off = Math.max(off, Math.abs(y - groundHeight(x, z)));
  }
  await lab.step(SETTLE);
  return { off, endZ: G.player.pos.z, endY: G.player.obj.position.y };
}

/** What climbing the stair up found: how high he climbed and how far west, his feet off its slope at the worst, and
 *  the frames Climb out was out of his reach. */
interface Climbed { up: number; x: number; off: number; outOfReach: number }

/** W held up the stair up from the way up's stand, Climb out's reach read every frame; pictured from its top, over
 *  his shoulder up it and back down it (Kenneth's round 17: "Allow to go up stairs a bit more"). */
async function stairUpClimbed(lab: Lab, moments: Pictured[]): Promise<Climbed> {
  const out = villageObject('trialsOut');
  if (!out) throw new Error('lab: trials: the chamber has no way up');
  await stand(lab, CLIMB.stand, WEST);
  faceCamera(WEST);
  settleCamera(G.player.pos);
  let off = 0, outOfReach = 0, up = 0;
  for (let frame = 0; frame < CLIMB_FRAMES; frame++) {
    await lab.step(1, () => ({ keys: ['w'] }));
    const { x, z } = G.player.pos, y = G.player.obj.position.y;
    off = Math.max(off, Math.abs(y - groundHeight(x, z)));
    up = Math.max(up, y - TUNNEL.rise);
    if (Math.hypot(x - out.at[0], z - out.at[1]) > out.reach) outOfReach++;
  }
  await lab.step(SETTLE);
  const x = G.player.pos.x;
  moments.push(await shotAt(lab, 'trials-stair-up-climbed', [x, CREVICE_Z], WEST, 'up the stair up, as far as he climbs'));
  const close = new Vec3(UP_STAIR.from + 1.6, TUNNEL.rise + 1.0, CREVICE_Z - 0.7);
  const closeAt = new Vec3(UP_STAIR.from - 1.2, TUNNEL.rise + 0.3, CREVICE_Z + 0.1);
  moments.push(await freeShot(lab, 'trials-stair-up-treads', close, closeAt, 'the stair up\'s treads close up'));
  return { up, x, off, outOfReach };
}

/** The stair up's climb in lines and problems. */
function climbJudged(climbed: Climbed, lines: string[], problems: string[]): void {
  const most = UP_STAIR.from - UP_STAIR.tread * UP_STAIR.climbed;
  const steps = climbed.up / UP_STAIR.rise;
  lines.push(`up the stair up: ${steps.toFixed(1)} steps climbed, to x ${climbed.x.toFixed(2)} (its foot `
    + `${UP_STAIR.from}, the mist's edge ${most.toFixed(2)}), his feet at most ${climbed.off.toFixed(3)} m off it, `
    + `Climb out out of reach ${climbed.outOfReach} frames`);
  if (climbed.x > most + CLIMB_SHORT) problems.push(`up the stair up he stopped at x ${climbed.x.toFixed(2)}`);
  if (climbed.x < most - CLIMB_SHORT) problems.push(`up the stair up he went past the mist's edge, to x ${climbed.x.toFixed(2)}`);
  if (steps < UP_STAIR.climbed - 1.5) problems.push(`up the stair up he climbed ${steps.toFixed(1)} steps`);
  if (climbed.off > FEET_OFF) problems.push(`up the stair up his feet stood ${climbed.off.toFixed(3)} m off it`);
  if (climbed.outOfReach) problems.push(`up the stair up Climb out was out of reach ${climbed.outOfReach} frames`);
}

/** The chamber's new pieces pictured close up. */
async function piecesPictured(lab: Lab, moments: Pictured[]): Promise<void> {
  const crystalWay = -0.92, crystalR = guardReach(crystalWay) - 0.7;
  const cluster = new Vec3(Math.sin(crystalWay) * crystalR, 0.7, Math.cos(crystalWay) * crystalR);
  const crystalEye = cluster.clone().multiplyScalar(0.72).setY(1.6);
  moments.push(await freeShot(lab, 'trials-crystals', crystalEye, cluster, 'a cluster of crystals among the rocks'));
  const lampWay = Math.PI - 0.55, lampR = guardReach(lampWay) - 0.9;
  const lamp = new Vec3(Math.sin(lampWay) * lampR, 2.2, Math.cos(lampWay) * lampR);
  const lampEye = lamp.clone().multiplyScalar(0.7).setY(2.0);
  moments.push(await freeShot(lab, 'trials-lantern', lampEye, lamp, 'a lantern hung on its post at the rim'));
  // (the portal's runes, carved into its stones: its face whole, and its west jamb close up as Kenneth saw it)
  const face = PORTAL.z;
  const portalEye = new Vec3(0, 2.4, face - 6.5), portalAt = new Vec3(0, 2.6, face);
  moments.push(await freeShot(lab, 'trials-portal', portalEye, portalAt, 'the portal: a rune carved in each stone'));
  const jambEye = new Vec3(-1.2, 1.7, face - 1.6), jambAt = new Vec3(-2.4, 1.6, face);
  moments.push(await freeShot(lab, 'trials-portal-jamb', jambEye, jambAt, 'its west jamb close up: the runes cut in'));
  const altarEye = new Vec3(STONE.x + 3.4, 1.4, STONE.z + 3.4);
  const altarAt = new Vec3(STONE.x, 0.5, STONE.z);
  moments.push(await freeShot(lab, 'trials-altar', altarEye, altarAt, 'the altar: its tiers, band, cracks and rubble'));
  const ringEye = new Vec3(STONE.x - 1.5, 4.2, STONE.z + 5.2);
  const ringAt = new Vec3(STONE.x, 0, STONE.z + 2.4);
  moments.push(await freeShot(lab, 'trials-floor', ringEye, ringAt, 'the floor: worn slabs, grit, the carved ring'));
  const rocksEye = new Vec3(STONE.x + 6, 2.2, STONE.z - 5);
  const rocksAt = new Vec3(STONE.x + 2.5, 0.4, STONE.z - 3);
  moments.push(await freeShot(lab, 'trials-boulders', rocksEye, rocksAt, 'boulders fallen round the altar'));
  const nearEye = new Vec3(STONE.x + 3.9, 0.9, STONE.z - 2.2);
  const nearAt = new Vec3(STONE.x + 2.9, 0.25, STONE.z - 3.6);
  moments.push(await freeShot(lab, 'trials-boulders-near', nearEye, nearAt, 'a boulder up close: its edges, seams, foot'));
  moments.push(await freeShot(lab, 'trials-rim-rocks', ...rimView(RIM_WAY), 'the broken stones along the rim, close'));
  moments.push(await freeShot(lab, 'trials-towers', ...towersView(), 'towers of rock against the far wall'));
  moments.push(await freeShot(lab, 'trials-towers-eye', ...towersAtEyes(), 'the towers from the rim at eye height'));
  // (the hero where he stands to touch the stone, seen from before him: its glow on him, not blowing him out)
  await stand(lab, [STONE.x, STONE.z + 3.1], Math.PI);
  const glowEye = new Vec3(STONE.x + 1.2, 1.8, STONE.z + 5.6);
  const glowAt = new Vec3(STONE.x, 1.1, STONE.z + 3.1);
  moments.push(await freeShot(lab, 'trials-glow-on-hero', glowEye, glowAt, 'the hero at the stone, in its glow'));
}

/** how far from the chamber's middle any point of it may lie (m): its water's plane reaches 61 m out */
const FURTHEST = 120;

/** Each mesh of the chamber with a point past `FURTHEST` (or not a number), as drawn: the tunnel's walls once had
 *  points thrown 10^15 m off, drawn as pale slabs across the chamber, which no picture's check named. */
function strayPoints(): string[] {
  const room = G.arena.rooms.trials, out: string[] = [], point = new Vec3();
  room.group.updateMatrixWorld(true);
  room.group.traverse((o) => {
    const geometry = (o as { geometry?: { attributes: Record<string, { count: number; getX(i: number): number;
      getY(i: number): number; getZ(i: number): number }> } }).geometry;
    const at = geometry?.attributes.position;
    if (!at) return;
    for (let i = 0; i < at.count; i++) {
      point.set(at.getX(i), at.getY(i), at.getZ(i)).applyMatrix4(o.matrixWorld);
      if (point.length() <= FURTHEST) continue;
      out.push(`${o.name || 'a mesh'}: point ${i} at ${point.x.toExponential(1)},${point.y.toExponential(1)},`
        + `${point.z.toExponential(1)}`);
      break;
    }
  });
  return out;
}

/** A slice's own middle way round (rad), from its name (`rock 3`), or null if it isn't one. */
function sliceWay(name: string): number | null {
  const found = /^rock (\d+)$/.exec(name);
  return found ? (Number(found[1]) / SLICES) * Math.PI * 2 : null;
}

/** The canary's plant: the slice across the chamber from the way `way` cut away too. */
function cutAcross(group: { getObjectByName(name: string): { visible: boolean } | undefined }, way: number): void {
  const across = (Math.round((way / (Math.PI * 2)) * SLICES) + SLICES / 2) % SLICES;
  const slice = group.getObjectByName(`rock ${across}`);
  if (!slice) throw new Error(`lab: trials: the chamber has no slice "rock ${across}"`);
  slice.visible = false;
}

/** Each slice cut from eyes all round the chamber that the eye doesn't stand within the way round of. */
function wallsCutWrong(canary: boolean): { eyes: number; wrong: string[] } {
  const room = G.arena.rooms.trials;
  const wrong: string[] = [];
  let eyes = 0;
  for (let k = 0; k < EYE_WAYS; k++) {
    const way = (k / EYE_WAYS) * Math.PI * 2;
    for (const share of EYE_SHARES) {
      for (const high of EYE_HEIGHTS) {
        const r = guardReach(way) * share, eye = new Vec3(Math.sin(way) * r, high, Math.cos(way) * r);
        room.cutAway(eye);
        if (canary) cutAcross(room.group, way);
        eyes++;
        for (const name of room.cutNow()) {
          const own = sliceWay(name);
          if (own === null) continue;
          const off = Math.abs(Math.atan2(Math.sin(way - own), Math.cos(way - own)));
          if (off > SLICE_REACH) wrong.push(`${name} cut from ${way.toFixed(2)} rad round at ${high} m`);
        }
      }
    }
  }
  room.showAll();
  return { eyes, wrong };
}

/** The tunnel's part of `lab trials`: the way in pictured and walked, the pieces pictured, the walls read. */
export async function tunnelChecked(lab: Lab, moments: Pictured[], canary: boolean): Promise<TunnelFound> {
  const lines: string[] = [];
  const problems: string[] = [];
  const strays = strayPoints();
  lines.push(`the chamber's points: ${strays.length} meshes with one past ${FURTHEST} m`);
  problems.push(...strays);
  await viewAs(lab, 'third');
  await wayInPictured(lab, moments);
  const walk = await stairsWalked(lab);
  const down = walk.endZ < TUNNEL.stairs[0] && Math.abs(walk.endY) < FEET_OFF;
  lines.push(`down the stairs: his feet at most ${walk.off.toFixed(3)} m off the floor, ended at z ${walk.endZ.toFixed(1)}`
    + ` (${down ? 'on the chamber\'s floor' : 'short of it'})`);
  if (!down) problems.push(`walked down the stairs he ended at z ${walk.endZ.toFixed(2)}, ${walk.endY.toFixed(2)} m up`);
  if (walk.off > FEET_OFF) problems.push(`walking the stairs his feet stood ${walk.off.toFixed(3)} m off the floor`);
  climbJudged(await stairUpClimbed(lab, moments), lines, problems);
  await piecesPictured(lab, moments);
  const walls = wallsCutWrong(false);
  lines.push(`the walls: read from ${walls.eyes} eyes round the chamber, ${walls.wrong.length} slices cut beside him`);
  problems.push(...walls.wrong.slice(0, 6));
  if (!canary) return { lines, problems, caught: false };
  const planted = wallsCutWrong(true);
  lines.push(`canary: the slice across from the eye cut too, ${planted.wrong.length} slices cut beside him`);
  return { lines, problems, caught: planted.wrong.length > 0 };
}
