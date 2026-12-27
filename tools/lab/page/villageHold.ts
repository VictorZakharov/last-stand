// `lab villagelife --only hold`: a watchtower's ladder climbed as the player holds it (`src/game/ladderWay.ts`). Taken
// with E and nothing held, he stands on his first rungs; held up he climbs, let go he stops with both hands and feet
// on their rungs, held the other way he turns back half way; off it at the foot, off it at the head; the touch stick
// drives him as the keys do, and from above a click on the ground brings him down. `--canary`: he climbs by himself.
import { Vec3 } from './sceneApi.ts';
import type { Frame, Lab, Pictured } from './lab';
import { aboard, fromTower, TOWER, type Tower } from '../../../src/data/watchtowers';
import { bodyAt, holdsAt } from '../../../src/entities/ladderClimb';
import { climbing, climbNow, heldStill, ladderPlant } from '../../../src/game/watchtowers';
import { faceCamera, type ViewMode } from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { tileOf } from './hallGlow';
import { countedFrame, viewBy } from './villageHallCull';
import type { ClimbWatched } from './villageClimb';

/** frames given to a stop to end, and to standing still after it */
const STOPS_IN = 45;
const STILL_FOR = 60;
/** the furthest he may go on after the key is let go: the rest of a step, a rung (m) */
const GOES_ON = 0.36;
/** how far he may drift while he holds still (m) */
const DRIFTS = 0.002;
/** the frames a whole climb may take */
const WHOLE = 460;

/** A way of asking for up or down: the keys, or the touch stick pushed all the way. */
interface Asks { name: string; up: Frame; down: Frame }
const ASKS: readonly Asks[] = [
  { name: 'keys', up: { keys: ['w'] }, down: { keys: ['s'] } },
  { name: 'stick', up: { stick: [0, -1] }, down: { stick: [0, 1] } },
];

const height = (): number => {
  const now = climbNow();
  return now ? bodyAt(now.t).y : G.player.obj.position.y;
};

/** nothing held (the lab leaves the stick as it was unless it's told) */
const NOTHING: Frame = { stick: [0, 0] };
async function rest(lab: Lab, frames: number): Promise<void> {
  await lab.step(frames, () => NOTHING);
}

/** `frame` held for `frames`, or till he's off the ladder. */
async function held(lab: Lab, frame: Frame, frames: number): Promise<void> {
  for (let k = 0; k < frames && climbing(); k++) await lab.step(1, () => frame);
}

/** Nothing held: he must end his step within a rung and stand still, all four on their rungs. */
async function stops(lab: Lab, where: string, say: (what: string) => void): Promise<number> {
  const let_ = height();
  await rest(lab, STOPS_IN);
  const stopped = height();
  if (Math.abs(stopped - let_) > GOES_ON) say(`${where}: let go, he goes on ${Math.abs(stopped - let_).toFixed(2)} m`);
  await rest(lab, STILL_FOR);
  if (Math.abs(height() - stopped) > DRIFTS)
    say(`${where}: nothing held, he moves ${Math.abs(height() - stopped).toFixed(3)} m`);
  const now = climbNow();
  if (!now) say(`${where}: nothing held, he's off the ladder`);
  else {
    const loose = holdsAt(now).filter((one) => !one.held).map((one) => one.name);
    if (loose.length) say(`${where}: stopped with ${loose.join(' and ')} off the rungs`);
    if (!heldStill()) say(`${where}: no prompt says how to go on`);
  }
  return stopped;
}

/** `tower`'s ladder in `view`, asked for by `asks`. */
async function heldThrough(lab: Lab, tower: Tower, view: ViewMode, asks: Asks, out: ClimbWatched): Promise<void> {
  const label = `${tower.id} ${view} ${asks.name}`;
  const say = (what: string): void => { out.problems.push(`villagelife: ${label}: ${what}`); };
  const [x, z] = fromTower(tower, [0.2, TOWER.half + 1.6]);
  G.player.place(new Vec3(x, 0, z), tower.turn + Math.PI);
  await viewBy(lab, view);
  faceCamera(tower.turn + Math.PI);
  await lab.step(4);
  const take = async (): Promise<void> => {
    await lab.step(1, () => ({ keys: ['e'] }));
    await lab.until(climbing, 60, `${label}: the ladder taken hold of`);
    await rest(lab, 70);
  };
  await take();
  const first = await stops(lab, 'taken hold of', say);
  if (first > 1) say(`taken hold of, he climbs to ${first.toFixed(2)} m by himself`);
  await held(lab, asks.up, 110);
  const half = await stops(lab, 'half way up', say);
  if (half < first + 1) say(`held up, he climbs only from ${first.toFixed(2)} to ${half.toFixed(2)} m`);
  out.moments.push({ label: `${label} stopped`, tiles: [tileOf(label, countedFrame(lab).canvas)],
    notes: [] } as Pictured);
  await held(lab, asks.up, 25);
  // (turned back in the middle of a step, nothing let go between)
  const turned = height();
  await held(lab, asks.down, 60);
  const back = height();
  if (back > turned - 0.4) say(`turned back half way, he's at ${back.toFixed(2)} m from ${turned.toFixed(2)}`);
  await held(lab, asks.down, WHOLE);
  await rest(lab, 10);
  if (climbing() || aboard.tower || G.player.obj.position.y > 0.05) say('held down, he never steps off at the foot');
  await take();
  await held(lab, asks.up, WHOLE);
  await rest(lab, 10);
  if (climbing() || aboard.tower !== tower.id) say('held up, he never steps onto the platform');
  // (E from the platform, and down by the same)
  faceCamera(tower.turn);
  await lab.step(4);
  await take();
  await lab.step(60);
  const top = await stops(lab, 'over the edge', say);
  await held(lab, asks.down, WHOLE);
  await rest(lab, 10);
  if (climbing() || aboard.tower) say('held down from the platform, he never steps off at the foot');
  out.lines.push(`${label}: stood at ${first.toFixed(2)} m, stopped at ${half.toFixed(2)}, `
    + `turned back at ${turned.toFixed(2)}, `
    + `off at the foot, up to the platform, held at ${top.toFixed(2)} and down again`);
}

/** From above: stopped half way, a click on the ground brings him down and on to there. */
async function clickedDown(lab: Lab, tower: Tower, out: ClimbWatched): Promise<void> {
  const say = (what: string): void => { out.problems.push(`villagelife: ${tower.id} click: ${what}`); };
  const [x, z] = fromTower(tower, [0.2, TOWER.half + 1.6]);
  G.player.place(new Vec3(x, 0, z), tower.turn + Math.PI);
  await viewBy(lab, 'top');
  await lab.step(20);
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.until(climbing, 60, 'the ladder taken hold of');
  await held(lab, { keys: ['w'] }, 170);
  await rest(lab, STOPS_IN);
  const [tx, tz] = fromTower(tower, [2.5, TOWER.half + 4]);
  const kept = lab.aim.clone();
  lab.aim.set(tx, 0, tz);
  await lab.step(3);
  await lab.step(1, () => ({ m0: true }));
  await held(lab, {}, WHOLE);
  await lab.step(150);
  lab.aim.copy(kept);
  const off = Math.hypot(G.player.pos.x - tx, G.player.pos.z - tz);
  if (climbing()) say('a click on the ground never brings him down');
  else if (off > 1) say(`brought down, he ends ${off.toFixed(1)} m from where he was sent`);
  out.lines.push(`${tower.id} click: brought down, ${off.toFixed(2)} m from the click`);
}

/** All of it at `tower`, in each of `views`. */
export async function ladderHeld(lab: Lab, tower: Tower, views: readonly ViewMode[],
  canary: boolean): Promise<ClimbWatched> {
  const out: ClimbWatched = { problems: [], lines: [], moments: [] };
  ladderPlant.goesByItself = canary;
  try {
    for (const view of views) {
      // (the keys over the shoulder, the stick through his eyes, both from above)
      const by = view === 'top' ? ASKS : ASKS.filter(({ name }) => name === (view === 'third' ? 'keys' : 'stick'));
      for (const asks of by) await heldThrough(lab, tower, view, asks, out);
      if (canary) return out;
    }
    if (views.includes('top')) await clickedDown(lab, tower, out);
  } finally {
    ladderPlant.goesByItself = false;
  }
  return out;
}
