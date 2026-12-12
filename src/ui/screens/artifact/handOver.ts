// Hollis's hand-over of the Marshal's Medallion (from play, Kenneth's: "when ready you get the labels to go to hollis,
// he hands you an artifact (that look very good), and done. Small cutseen as well for that"): his talk's
// `challengeReward` act (ui/screens/talk) starts a scene of a few seconds. The camera eases in on him and the hero (a
// staged shot, core/renderer.ts `stageCamera`, as the curios' spots fly to theirs), he holds the medallion out on his
// palms (world/scholarRounds.ts `offer`, the gift the library's: world/houses/library.ts `scholarTalk.gives`), it rises
// off them turning to face the hero, its stones glowing and a warm light on it, the camera closes on it, and the
// artifact's card follows (ui/screens/artifact/artifact.ts) as the reward is taken (game/challengeReward.ts
// `claimChallengeReward`). The card put away, the camera goes back to the hero's view and Hollis to his book. Escape,
// Enter or Space skip to the card; the hero stands still throughout. Away from Hollis (he isn't seated, the hero isn't
// in the library) the reward is taken and the card shown at once.
import { Vec3 } from '../../../engine/api/index.ts';
import { G } from '../../../state';
import { HOUSES } from '../../../data/houses';
import { wasPressed } from '../../../core/input';
import { stageCamera, type Shot } from '../../../core/renderer';
import { flashFree, release, type LightSlot } from '../../../fx/lights';
import { challengeRewardDone, challengeRewardReady, claimChallengeReward } from '../../../game/challengeReward';
import { scholarTalk } from '../../../world/houses/library';
import { glowMedallion, heldMedallionAt, liftMedallion, refreshMedallion } from '../../../world/trophies/medallion';
import { screen } from '../../screenKit';
import { dialog } from '../../dialogs';
import { artifactOpen, openArtifact } from './artifact';

/** the scene's beats (s from its start): the medallion rises off his palms from `rise` over `risen`, the warm light
 *  comes on it at `light`, the camera closes on it at `close`, and the card comes at `card`; a key skips it only after
 *  `guard` (the key that picked his reply never skips it) */
const BEAT = { rise: 0.8, risen: 1.4, light: 1.5, close: 1.4, card: 3.4, guard: 0.3 };
/** the first shot, on the two of them: how far back of the hero the camera stands and to his side (m), how high over
 *  the floor, how far its look leans from the hero toward Hollis (a share), and its lens (deg) */
const TWO_SHOT = { back: 0.55, side: 0.9, high: 1.75, toward: 0.65, fov: 45 };
/** the close shot, on the medallion in his hand: how far toward the hero the camera stands from it (m), to the side,
 *  up, its lens (deg), and how near the hero's middle it may come (m: it's moved aside, not through him) */
const CLOSE = { back: 1.1, side: 0.45, up: 0.2, fov: 30, clear: 0.55 };
/** how far inside the library's walls and under its ceiling a shot's camera is kept (m) */
const INSIDE = 0.45, UNDER = 0.25;
/** Hollis's chest over his root as he sits (m), where the first shot looks while his medallion isn't up yet */
const HIS_CHEST = 1.05;
/** the warm light on the medallion as it rises: its colour, strength, reach (m), and how long it stays (s) */
const GLOW_LIGHT = { color: 0xffd28a, intensity: 2.6, distance: 2.2, hold: 30, life: 0.8 };

const reduced = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
const now = (): number => performance.now() / 1000;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** the scene while it runs: when it began, its part (the scene or the card after), whether a skip was asked, the
 *  hero's stillness before it, the warm light, and the way from the hero to Hollis and its side (level, world) */
let scene: {
  at: number; part: 'scene' | 'card'; skip: boolean; idle: boolean; light: LightSlot | null; closed: boolean;
  toward: Vec3; side: Vec3;
} | null = null;
const _gift = new Vec3(), _him = new Vec3();

/** Whether the hand-over runs (its scene or its card: a harness reads it). */
export const handOverOn = (): boolean => !!scene;

/** Hollis's root as seated in the library now, or null. */
function hollis(): Vec3 | null {
  const root = G.arena.rooms?.library?.folk?.()?.root;
  return root ? root.getWorldPosition(_him) : null;
}

/** `pos` kept inside the library's walls and under its ceiling (in its own frame). */
function inside(pos: Vec3): Vec3 {
  const room = G.arena.rooms?.library;
  const frame = room?.own?.library ?? room?.group;
  if (!frame) return pos;
  const [hx, hz] = HOUSES.library.half;
  const local = frame.worldToLocal(pos.clone());
  local.x = Math.max(-hx + INSIDE, Math.min(hx - INSIDE, local.x));
  local.z = Math.max(-hz + INSIDE, Math.min(hz - INSIDE, local.z));
  local.y = Math.min(HOUSES.library.high - UNDER, local.y);
  return frame.localToWorld(local);
}

/** The first shot: from behind the hero's shoulder, the two of them in it, its look leaning toward Hollis. */
function twoShot(him: Vec3, toward: Vec3, side: Vec3): Shot {
  const hero = G.player.pos, floor = G.player.obj.position.y;
  const look = new Vec3(hero.x, floor + 1.2, hero.z).lerp(new Vec3(him.x, him.y + HIS_CHEST, him.z), TWO_SHOT.toward);
  const pos = new Vec3(hero.x, floor + TWO_SHOT.high, hero.z)
    .addScaledVector(toward, -TWO_SHOT.back).addScaledVector(side, TWO_SHOT.side);
  return { pos: inside(pos), look, fov: TWO_SHOT.fov };
}

/** The close shot: on the medallion in his hand, from the hero's side of it, moved aside of the hero himself. */
function closeShot(gift: Vec3, toward: Vec3, side: Vec3): Shot {
  const pos = gift.clone().addScaledVector(toward, -CLOSE.back).addScaledVector(side, CLOSE.side);
  pos.y += CLOSE.up;
  const hero = G.player.pos, off = Math.hypot(pos.x - hero.x, pos.z - hero.z);
  if (off < CLOSE.clear) pos.addScaledVector(side, CLOSE.clear - off + 0.1);
  return { pos: inside(pos), look: gift.clone(), fov: CLOSE.fov };
}

/** The hand-over begun (his talk's `challengeReward` act, the talk just closed): the scene where he can be seen giving
 *  it, else the reward taken and its card shown at once. */
export function startHandOver(): void {
  if (scene || !challengeRewardReady()) return;
  const him = G.arena.room === 'library' ? hollis() : null;
  if (!him || !G.player) {
    if (claimChallengeReward()) openArtifact('medallion');
    return;
  }
  const hero = G.player.pos;
  const toward = new Vec3(him.x - hero.x, 0, him.z - hero.z);
  if (toward.lengthSq() < 1e-6) toward.set(0, 0, 1);
  toward.normalize();
  // (the camera to the side of the room's middle, so the walls stand behind the shot, not in it)
  const side = new Vec3(-toward.z, 0, toward.x);
  const frame = G.arena.rooms?.library?.own?.library ?? G.arena.rooms?.library?.group;
  if (frame) {
    const middle = frame.localToWorld(new Vec3());
    if (side.x * (middle.x - hero.x) + side.z * (middle.z - hero.z) < 0) side.multiplyScalar(-1);
  }
  scene = { at: now(), part: 'scene', skip: false, idle: G.player.idle, light: null, closed: false, toward, side };
  G.player.idle = true;
  // (he looks up from his book and holds the medallion out: world/scholarRounds.ts, as for the circlet)
  scholarTalk.gives = 'medallion';
  scholarTalk.talking = true;
  scholarTalk.offer = true;
  liftMedallion(0);
  glowMedallion(0);
  stageCamera(twoShot(him, toward, side), reduced());
}

/** The scene over: the reward taken, its card shown (the camera stays on the medallion while it's up). */
function toCard(): void {
  if (!scene) return;
  scene.part = 'card';
  liftMedallion(1, now() - scene.at);
  glowMedallion(1);
  if (claimChallengeReward()) openArtifact('medallion');
}

/** The card put away: the camera back to the hero's view, Hollis back to his book, the hero let walk. */
function end(): void {
  if (!scene) return;
  stageCamera(null, reduced());
  scholarTalk.offer = false;
  scholarTalk.talking = false;
  liftMedallion(0);
  glowMedallion(0);
  release(scene.light);
  G.player.idle = scene.idle;
  scene = null;
}

/** Each frame: the medallion on its stand in the records as the reward stands, and the scene stepped while it runs. */
function frame(): void {
  refreshMedallion(challengeRewardDone());
  if (!scene) return;
  // (the hero gone from the library, a run or the hall taking the lobby: the reward still taken, the scene ended)
  if (G.arena.room !== 'library' || G.mode !== 'menu') {
    if (scene.part === 'scene') claimChallengeReward();
    end();
    return;
  }
  const t = now() - scene.at;
  G.player.idle = true;
  if (scene.part === 'card') {
    liftMedallion(1, t);
    if (!artifactOpen()) end();
    return;
  }
  const k = clamp01((t - BEAT.rise) / BEAT.risen);
  liftMedallion(k, t);
  glowMedallion(k);
  const gift = heldMedallionAt(_gift);
  if (t >= BEAT.light && !scene.light && gift) {
    scene.light = flashFree({ ...GLOW_LIGHT, follow: () => heldMedallionAt(_gift) ?? _gift });
  }
  if (t >= BEAT.close && !scene.closed && gift) {
    scene.closed = true;
    stageCamera(closeShot(gift, scene.toward, scene.side), reduced());
  }
  if (t >= BEAT.card || scene.skip) toCard();
}

screen({ init: () => undefined, frame });
// (a dialog while its scene runs: Escape skips to the card with the other dialogs put away, Enter or Space too)
dialog({
  open: () => scene?.part === 'scene',
  close: () => { if (scene) scene.skip = true; },
  keys: () => {
    if (!scene || now() - scene.at < BEAT.guard) return;
    if (wasPressed('enter') || wasPressed('numpadenter') || wasPressed('space')) scene.skip = true;
  },
});
