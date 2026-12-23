// PR 1706's preview seed (the blacksmith's forge): `?at=forge` stands the hero before it once the lobby is open, and
// `window.__pr1706` shows it: `cam` flies the free camera to a place in the forge's own frame (data/forge.ts: x across,
// z out to the yard), `camAt` in the village's, `hour(h)` sets the hour, `to('grind')` runs the smith's round on to an
// errand, `rack(6)` fills the rack, `until('up')` runs the swords' fetching on to a moment of it, `state()` says what
// they're at, `hold()` freezes the game and `on(s)` plays it `s` on, `without(true)` takes the forge out to see what it
// costs. Developer mode alone (a PR's preview, a dev build).
import { Vec3 } from '../engine/api/index.ts';
import { faceCamera, settleCamera, setView, type ViewMode } from '../core/renderer';
import { forgeToWorld } from '../data/forge';
import { smithNow, stepForge } from '../game/smith';
import { pickupNow } from '../game/swordPickup';
import { holdHour } from '../game/clock';
import { enterRoom, leaveRoom } from '../game/rooms';
import { G } from '../state';
import { heroSelectOpen } from '../ui/heroSelect';
import { loadingLeft } from '../ui/loading';
import { perfHudStats } from '../ui/perfHud';
import { forge } from '../world/places/forge';
import { groundHeight } from '../world/ground';
import { frameCounts } from './frameCounts';
import { placeFreeCam, setFreeCam } from './freeCam';
import { setFrozen, stepFrozen } from './index';

type At = [number, number, number];
/** the longest his round is run on to find an errand (s), and the step it's run by */
const ROUND = 260, STEP = 1 / 30;
/** the longest a whole fetching of swords is run on (s) */
const FETCHING = 520;

const frames = (n: number): Promise<void> => new Promise((done) => {
  const next = (): void => { if (n-- <= 0) done(); else requestAnimationFrame(next); };
  next();
});

/** The hero stood at (x, z) of the forge's frame, looking to (tx, tz) of it. */
function stand(x: number, z: number, tx = 0, tz = 0): void {
  const [wx, wz] = forgeToWorld(x, z), [ax, az] = forgeToWorld(tx, tz), facing = Math.atan2(ax - wx, az - wz);
  G.player.walkTo = null;
  G.player.place(new Vec3(wx, groundHeight(wx, wz), wz), facing);
  faceCamera(facing);
  settleCamera(G.player.pos);
}

/** The free camera put at `from`, looking at `to`, both of the forge's frame. */
function cam(from: At, to: At): void {
  const [fx, fz] = forgeToWorld(from[0], from[2]), [tx, tz] = forgeToWorld(to[0], to[2]);
  const flat = Math.hypot(tx - fx, tz - fz);
  setFreeCam(true);
  placeFreeCam(new Vec3(fx, from[1], fz), Math.atan2(fx - tx, fz - tz), Math.atan2(to[1] - from[1], flat));
}

function state(): string {
  const life = smithNow.life, stats = perfHudStats();
  return JSON.stringify({
    doing: life?.doing ?? 'not built', hung: life?.hung, crate: pickupNow.pickup?.box.full, on: pickupNow.pickup?.box.on, inShop: pickupNow.pickup?.shop?.full, odoOut: pickupNow.odo?.out,
    odo: pickupNow.odo && [pickupNow.odo.at.x, pickupNow.odo.at.z].map((n) => +n.toFixed(2)), donkey: pickupNow.pickup && [pickupNow.pickup.team.x, pickupNow.pickup.team.z].map((n) => +n.toFixed(2)), hero: G.player.pos.toArray().map((n) => +n.toFixed(2)),
    fps: stats?.fps, low: stats?.lowFps, cpu: stats?.cpu, gpu: stats?.gpu, counts: frameCounts(),
  });
}

/** His round run on until he's at `doing` (or `secs` into it), all at once. */
function to(doing: string, secs = 0): string {
  const life = smithNow.life;
  if (!life) return 'the smith is not built yet';
  for (let t = 0; life.doing === doing && t < ROUND; t += STEP) stepForge(STEP);
  for (let t = 0; life.doing !== doing && t < ROUND; t += STEP) stepForge(STEP);
  for (let t = 0; t < secs; t += STEP) stepForge(STEP);
  return life.doing;
}

/** The rack hung with `count` swords. */
function rack(count: number): void {
  const life = smithNow.life;
  if (!life || !forge.built) return;
  life.hung = count;
  forge.built.parts.hang(count);
}

/** The fetching run on till `word` is told of it (world/swordPickup.ts `say`), and `secs` past it, all at once; 'home': till the donkey is. */
function until(word: string, secs = 0): string {
  const { pickup } = pickupNow;
  if (!pickup) return 'the donkey is not built yet';
  const done = (): boolean => (word === 'home' ? pickup.waits : word === 'racked' ? !pickupNow.odo?.out : pickup.heard(word));
  let t = 0;
  for (; !done() && t < FETCHING; t += STEP) stepForge(STEP);
  for (let k = 0; k < secs; k += STEP) stepForge(STEP);
  return `${word} after ${t.toFixed(1)} s`;
}

/** The free camera put at `from`, looking at `to`, both of the village's own. */
function camAt(from: At, to: At): void {
  const flat = Math.hypot(to[0] - from[0], to[2] - from[2]);
  setFreeCam(true);
  placeFreeCam(new Vec3(...from), Math.atan2(from[0] - to[0], from[2] - to[2]), Math.atan2(to[1] - from[1], flat));
}

/** The frozen game played `secs` on, a step a frame. */
async function on(secs: number): Promise<string> {
  for (let k = Math.max(1, Math.round(secs * 60)); k > 0; k--) { stepFrozen(); await frames(1); }
  await frames(2);
  return smithNow.life?.doing ?? '';
}

export function startPr1706(): void {
  const host = location.hostname;
  if (host !== 'pr-1706.ls.wellscoped.dev' && host !== 'localhost' && host !== '127.0.0.1') return;
  Object.assign(window, { __pr1706: {
    stand, cam, camAt, to, until, rack, on, state, frames, forge, pickup: pickupNow,
    shop: (enter: boolean) => (enter ? enterRoom('merchant') : leaveRoom()),
    hour: (h: number | null) => holdHour(h),
    view: (v: ViewMode) => { setFreeCam(false); setView(v); },
    play: () => { setFreeCam(false); setFrozen(false); },
    hold: () => setFrozen(true),
    without: (out: boolean) => { if (forge.built) forge.built.root.visible = !out; },
  } });
  if (new URLSearchParams(location.search).get('at') !== 'forge') return;
  void loadingLeft.then(() => {
    const check = (): void => {
      if (heroSelectOpen() || G.mode !== 'menu' || !G.player) { requestAnimationFrame(check); return; }
      stand(0.6, 5.2);
    };
    check();
  });
}
