// A Sporecaller killed as it's ducked into the ground (tools/lab `evade`, its last lines; entities/corpse.ts): from
// play, "mushroom shooter flying up when it goes underground... and player shoots it... it will fly high up, it should
// not (he's not a charged spring)", then of a first fix that left it in the ground, "now mushroom disappears completely
// when killed in its mushroom form, thats broken". The same blow kills one standing and one ducked all the way down,
// each body followed as it falls: the ducked one's highest point may rise no higher over the floor than the standing
// one's does, and it must be shown over the floor about as long. `--canary` plants each fault in turn
// (`DUCKED_DEATH`: let fall limp from under the floor, and left in the ground), which must each be caught. A tree
// without it (main) measures as it is.
import { Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import { G } from '../../../src/state';
import { EVADE_HOW } from '../../../src/entities/evade';
import { groundHeight } from '../../../src/world/ground';
import { RAGDOLL_POINTS } from '../../../src/entities/ragdoll';
import * as balance from '../../../src/data/balance';

/** How a foe killed ducked dies, where the tree has it (data/balance.ts). */
interface DuckedDeath { limpUpTo: number; rises: boolean }
const duckedDeath = (balance as { DUCKED_DEATH?: DuckedDeath }).DUCKED_DEATH;

/** what the measure found: its lines and its problems */
export interface DuckedFound { lines: string[]; problems: string[] }

/** how far before the hero the foe stands (m) */
const AHEAD = 6;
const RISE_FRAMES = 120;
/** frames given the duck to go all the way down, and the body to fall */
const DOWN_FRAMES = 40;
const FALL_FRAMES = 90;
/** the blow's damage past the foe's life, as a share of its most life (an arrow's overkill on a weakened foe) */
const OVERKILL = 0.5;
/** how much higher than the standing body's the ducked one's highest point may go (m) */
const SLACK = 0.1;
/** a body is shown while some part of it is this far over the floor (m), dissolved less than half; and the share of
 *  the standing body's frames shown the ducked one must be */
const SHOWN_OVER = 0.1;
const SHOWN_SHARE = 0.8;
/** how much farther than the standing body the ducked one may go (m) */
const TRAVEL_SLACK = 1;

/** How a killed body went: its highest point over the floor while it fell, its lowest as it died, the frames it
 *  was shown over the floor, and the farthest its place went from where it died (m, along the floor). */
interface Fall { peak: number; deepest: number; shown: number; travel: number }

/** The highest a point of `foe`'s body is over the floor under it now (m), and its lowest: of its joints as posed,
 *  or as it lies limp. (Never of what it holds: drawn, a staff held out before him stood 0.4 m higher as the blow
 *  rocked him back, and only the ducked one was read so, the standing one going limp at once.) */
function heightsOf(foe: Enemy): { high: number; low: number } {
  const ragdoll = foe.corpse?.ragdoll;
  const floor = groundHeight(foe.pos.x, foe.pos.z);
  const joints = foe.model.joints;
  if (!joints) throw new Error('lab: the sporecaller has no joints to read');
  if (!ragdoll) foe.obj.updateMatrixWorld(true);
  let high = -Infinity;
  let low = Infinity;
  for (let i = 0; i < RAGDOLL_POINTS.length; i++) {
    const point = ragdoll ? ragdoll.point(i, _point) : joints[RAGDOLL_POINTS[i]].getWorldPosition(_point);
    const y = point.y - floor;
    high = Math.max(high, y);
    low = Math.min(low, y);
  }
  return { high, low };
}
const _point = new Vec3();

/** Whether `foe`'s body is shown over the floor now. */
function shownOver(foe: Enemy, high: number): boolean {
  const dissolved = foe.model.kit.u.uDissolve.value;
  return G.enemies.includes(foe) && foe.obj.visible && dissolved < 0.5 && high > SHOWN_OVER;
}

/** A Sporecaller before the hero, risen; ducked all the way down if `ducked`; then killed by a blow from him. */
async function killedOne(lab: Lab, ducked: boolean): Promise<Fall> {
  const hero = G.player;
  const forward = new Vec3(Math.sin(hero.facing), 0, Math.cos(hero.facing));
  const spot = hero.pos.clone().addScaledVector(forward, AHEAD);
  const foe = lab.spawnFoe('sporecaller', spot);
  await lab.until(() => foe.spawning <= 0, RISE_FRAMES, 'the sporecaller never rose');
  foe.cd = 99;
  if (ducked) {
    foe.evade(EVADE_HOW.duck, hero.pos.x, hero.pos.z);
    await lab.step(DOWN_FRAMES, undefined, () => { foe.cd = 99; });
    if (foe.duckedTop === null) throw new Error('lab: the sporecaller came up before it was killed');
  }
  const { high: stood, low: deepest } = heightsOf(foe);
  foe.takeDamage(foe.life + foe.maxLife * OVERKILL, { type: 'physical', from: hero.pos.clone(), by: hero });
  const died = foe.pos.clone();
  // (the standing one's as it stood too: the ducked one comes up to that before it falls)
  let peak = ducked ? -Infinity : stood;
  let shown = 0;
  let travel = 0;
  for (let frame = 0; frame < FALL_FRAMES && foe.corpse; frame++) {
    await lab.step(1);
    const high = heightsOf(foe).high;
    peak = Math.max(peak, high);
    if (shownOver(foe, high)) shown++;
    travel = Math.max(travel, Math.hypot(foe.pos.x - died.x, foe.pos.z - died.z));
  }
  return { peak, deepest, shown, travel };
}

/** The ducked kill with `plant` set on how a ducked foe dies, put back after. */
async function plantedKill(lab: Lab, setUp: () => Promise<void>, plant: Partial<DuckedDeath>): Promise<Fall> {
  await setUp();
  const kept = duckedDeath ? { ...duckedDeath } : null;
  if (duckedDeath) Object.assign(duckedDeath, plant);
  try {
    return await killedOne(lab, true);
  } finally {
    if (duckedDeath && kept) Object.assign(duckedDeath, kept);
  }
}

/** What's wrong with a ducked kill against the standing one. */
function faultsOf(ducked: Fall, standing: Fall): string[] {
  const faults: string[] = [];
  if (ducked.peak > standing.peak + SLACK) {
    const peaks = `${ducked.peak.toFixed(2)} m up, standing ${standing.peak.toFixed(2)}`;
    faults.push(`a Sporecaller killed ducked went ${peaks}`);
  }
  if (ducked.shown < standing.shown * SHOWN_SHARE) {
    faults.push(`a Sporecaller killed ducked was shown over the floor ${ducked.shown} frames, `
      + `standing ${standing.shown}`);
  }
  if (ducked.travel > standing.travel + TRAVEL_SLACK) {
    const travels = `${ducked.travel.toFixed(2)} m, standing ${standing.travel.toFixed(2)}`;
    faults.push(`a Sporecaller killed ducked went ${travels}`);
  }
  return faults;
}

const fallLine = (fall: Fall): string =>
  `its highest ${fall.peak.toFixed(2)} m over the floor, shown over it ${fall.shown} of ${FALL_FRAMES} frames, `
  + `${fall.travel.toFixed(2)} m from where it died`;

/** The standing and the ducked kill, each set up afresh; `canary`: each fault planted on the ducked one in turn. */
export async function duckedDeathOf(lab: Lab, setUp: () => Promise<void>, canary: boolean): Promise<DuckedFound> {
  await setUp();
  const standing = await killedOne(lab, false);
  const ducked = await plantedKill(lab, setUp, {});
  const lines = [`a Sporecaller killed standing: ${fallLine(standing)}; ducked (its lowest `
    + `${ducked.deepest.toFixed(2)} m): ${fallLine(ducked)}`];
  const problems = faultsOf(ducked, standing);
  if (!canary) return { lines, problems };
  const plants: [string, Partial<DuckedDeath>][] = [
    ['let fall limp from under the floor', { limpUpTo: Infinity }],
    ['left in the ground', { rises: false }],
  ];
  for (const [name, plant] of plants) {
    const caught = faultsOf(await plantedKill(lab, setUp, plant), standing).length > 0;
    lines.push(`canary, the ducked body ${name}: ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push(`the canary's ducked body ${name} went unseen`);
  }
  return { lines, problems };
}
