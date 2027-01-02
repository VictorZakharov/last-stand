// The sheep and the cows past the palisade, grazing where the watchtowers look out (world/vistas/pasture.ts says where):
// each on its bones as the village's own animals are, going about the day its flock has (flockDay.ts) by the party's
// clock, so everyone up a tower sees the same one lie down. They're posed as often as they're looked at: from a tower
// twenty times a second, from the ground a few, behind the palisade or the camera not at all. From Kenneth, of ones made
// of stretched balls: "work on this, I expect great animations".
import type { Node } from '../engine/api/index.ts';
import { chance } from '../world/beasts/lively';
import { HERD_COATS } from '../data/villageAnimals';
import { aboard } from '../data/watchtowers';
import { G } from '../state';
import { creature, type Creature, type Pose } from '../world/animals';
import { herdCoats } from '../world/beasts/herdCoat';
import { looksOut } from '../world/beasts/levels';
import type { Skin } from '../world/beasts/quadruped';
import { offStreetView, streetActor } from '../world/streetActors';
import { fromGap, insidePalisade } from '../world/villagePlan';
import { pastures } from '../world/vistas/pasture';
import { villageClock } from '../net/villageLink';
import { flockDaySteps, grazing, type FlockDay } from './flockDay';

interface Grazing { beast: Creature; flock: Flock; k: number; clock: number; posed: number; often: number; pose: Pose }
interface Flock { day: FlockDay; lies: (x: number, z: number) => number }
const grazers: Grazing[] = [];

/** Their kinds' own time in the same movements: no two of them in step. */
const own = (k: number): number => 11.3 + k * 37.7;

/** which of each flock's days comes round with none of them touching, found ahead: trying up to it here took six times as
 *  long. Ground that's changed since has them tried for again (flockDay.ts). */
const TRIED = [14, 1, 5, 3, 2, 24, 1, 0, 2, 0, 0];

/** The flocks set down where they graze, one of them a step. */
export function* setOut(skins: Map<string, Skin>, scene: Node | null): Generator<void, void, undefined> {
  grazers.length = 0;
  let all = 0;
  for (const [n, { kind, each, open, lies }] of pastures().entries()) {
    const flock: Flock = { day: yield* flockDaySteps(kind, each, open, 7100 + n * 613 + (TRIED[n] ?? 0) * 101), lies };
    yield;
    for (const [k, { coat }] of each.entries()) {
      // (a black one in some flocks, one with horns in most; the cows as they come)
      const which = kind === 'cow' ? Math.floor(coat * HERD_COATS) : coat > 0.93 ? 2 : coat > 0.78 ? 1 : 0, skin = skins.get(`${kind} ${which}`);
      if (!skin) continue;
      const beast = creature(kind, which, skin, herdCoats());
      beast.root.name = `far ${kind}`;
      // (no two of a size)
      beast.root.scale.multiplyScalar(0.94 + 0.12 * chance(all, 9));
      streetActor(`far ${all}`, beast.root);
      scene?.add(beast.root);
      const one: Grazing = { beast, flock, k, clock: own(all++), posed: -1, often: 0.85 + 0.3 * chance(all, 23), pose: { lie: 0, round: 0, walk: 0, feed: 0, sit: 0, look: 0, wag: 1.2, t: 0 } };
      grazers.push(one);
      poses(one, villageClock());
      yield;
    }
  }
}
/** Those out there let go (a harness's). */
export function forgetFlocks(): void {
  for (const { beast } of grazers) beast.root.removeFromParent();
  grazers.length = 0;
}

/** One of them as its flock's day has it at `t`. */
function poses(one: Grazing, t: number): void {
  const { beast: { root }, flock: { day, lies }, pose } = one, { x, z, facing, speed, turn, feed, look, lie, chew, hark, shake } = grazing(day, one.k, t), sx = Math.sin(facing), cz = Math.cos(facing);
  // (laid to the ground under it, along it and across)
  const along = Math.atan2(lies(x - sx * 0.4, z - cz * 0.4) - lies(x + sx * 0.4, z + cz * 0.4), 0.8), over = Math.atan2(lies(x + cz * 0.25, z - sx * 0.25) - lies(x - cz * 0.25, z + sx * 0.25), 0.5);
  root.position.set(x, lies(x, z), z);
  root.rotation.set(along, facing, over, 'YXZ');
  // (not posed a while, its feet are set down afresh under it)
  if (t - one.posed > 0.4 || t < one.posed) one.beast.steps.lift();
  Object.assign(pose, { t: t + one.clock, walk: one.beast.steps.resting ? 0 : Math.min(1, speed * 2.4 + Math.abs(turn) * 0.8), feed, look, lie, chew, hark, shake, going: { speed, turn } });
  one.beast.pose(pose);
  one.posed = t;
}

/** how high over the palisade's logs an eye sees what grazes past them; lower, through its gaps alone (m) */
const OVER_LOGS = 3.4, GAP = 5;
/** how often they're posed (each a little off that, so never all in one frame) from up a tower or out by them, and from the ground (a second) */
const LOOKED_AT = 20, GLANCED = 6;

/** The flocks' frame. */
export function updateFlocks(dt: number): void {
  if (!grazers.length) return;
  const eye = G.camera.position, aloft = !!aboard.tower, t = villageClock(), fenced = !aloft && eye.y < OVER_LOGS && insidePalisade(eye.x, eye.z) && fromGap(eye.x, eye.z) > GAP;
  looksOut(aloft, dt);
  for (const one of grazers) {
    const { root } = one.beast, far = eye.distanceTo(root.position);
    root.visible = !fenced;
    if (fenced) continue;
    one.beast.seenFrom(far);
    const late = t - one.posed, every = offStreetView(root) ? 1.5 : far < 24 ? 0 : 1 / (aloft || far < 40 ? LOOKED_AT : GLANCED);
    if (late >= every * one.often || late < 0) poses(one, t);
  }
}
/** Those out there (a harness's). */
export const flocksNow = (): readonly { kind: 'cow' | 'sheep'; root: Node; shown: () => ReturnType<typeof grazing> }[] => grazers.map(({ beast: { root }, flock: { day }, k }) => ({ kind: day.kind, root, shown: () => grazing(day, k, villageClock()) }));
