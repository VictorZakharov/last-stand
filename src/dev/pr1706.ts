// PR 1706's preview seed (the blacksmith's forge): `?at=forge` stands the hero before it once the lobby is open, and
// `window.__pr1706` shows it: `cam` flies the free camera to a place in the forge's own frame (data/forge.ts: x across,
// z out to the yard), `hour(h)` sets the hour, `to('grind')` runs the smith's round on to an errand, `state()` says what
// he's at, `hold()` freezes the game and `on(s)` plays it `s` on, `without(true)` takes the forge out to see what it
// costs. Developer mode alone (a PR's preview, a dev build).
import { Vec3 } from '../engine/api/index.ts';
import { faceCamera, settleCamera, setView, type ViewMode } from '../core/renderer';
import { forgeToWorld } from '../data/forge';
import { smithNow } from '../game/smith';
import { holdHour } from '../game/clock';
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
    doing: life?.doing ?? 'not built', hung: life?.hung, hero: G.player.pos.toArray().map((n) => +n.toFixed(2)),
    fps: stats?.fps, low: stats?.lowFps, cpu: stats?.cpu, gpu: stats?.gpu, counts: frameCounts(),
  });
}

/** His round run on until he's at `doing` (or `secs` into it), all at once. */
function to(doing: string, secs = 0): string {
  const life = smithNow.life;
  if (!life) return 'the smith is not built yet';
  for (let t = 0; life.doing === doing && t < ROUND; t += STEP) life.step(STEP);
  for (let t = 0; life.doing !== doing && t < ROUND; t += STEP) life.step(STEP);
  for (let t = 0; t < secs; t += STEP) life.step(STEP);
  return life.doing;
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
    stand, cam, to, on, state, frames, forge,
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
