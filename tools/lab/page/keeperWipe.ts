// The keeper wiping the bar as Kenneth filmed it (his clip, `lab tavern --looks --moments barWipe`; standing, from
// above, `--moments barWipeAbove`, `wipeStandingLooks`): the hero stood at the bar facing him, as Kenneth did, so he
// comes and wipes it as he waits; the screen as the player sees it over the shoulder, and a strip from before him close
// on his hand and the towel through a few of his strokes, read by `barWipe.ts` meanwhile.
import { Node, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import { BAR, PLACES } from '../../../src/data/tavern';
import { keeperTalk, type TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Keeper } from '../../../src/entities/models/keeper';
import { viewAs } from './houses';
import { BarWipeWatch } from './barWipe';
import { framesUntil } from './keeperKit';

/** how long he's given to begin wiping, how long he's watched at it before the pictures, the strip's frames: one every
 *  `EVERY`, `MOST` of them (frames) */
const WIPE_IN = 3000, SETTLE = 120, EVERY = 9, MOST = 14;
/** the most frames waited for a spell of wiping to come on in full after a rest */
const SPELL_IN = 1200;
/** where the hero stands: before the bar, across it from where the keeper wipes (m off the bar's front) */
const OFF_BAR = 0.55;
/** how far the strip's frames are taken from his hand, and the picture of him whole from his chest (m) */
const CLOSE = 1.1, WHOLE = 2.4;
/** where the hero goes once the bar's pictured: by the door, far from the bar (room m) */
const AWAY = { x: -4.6, z: 3.3 };

/** What it gives `lab tavern`. */
export interface Wiped { lines: string[]; problems: string[]; moments: Pictured[] }

/** The bar wiped, seen from its front. */
export async function wipeLooks(lab: Lab, tv: TavernKeeper, keeper: Keeper): Promise<Wiped> {
  return withHeroAtBar(keeper, () => wipedAtTheBar(lab, tv, keeper, keeper.root.parent!, new BarWipeWatch()));
}

/** Keep him attending the hero for the whole strip or film, then free him for other tasks. */
export async function withHeroAtBar<T>(keeper: Keeper, work: () => Promise<T>): Promise<T> {
  const room = keeper.root.parent!;
  // (the hero at the bar before his stand, facing him, as Kenneth stood,
  // talking with him: he comes and wipes the bar as
  // he waits; a hero already served stood there alone keeps him at it for `COME_TO_BAR.linger` s, too short a strip)
  const facing = Math.PI / 2;
  G.player.walkTo = null;
  G.player.place(room.localToWorld(new Vec3(BAR.x - BAR.half - OFF_BAR, 0, PLACES.tap.z)), facing);
  keeperTalk.toBar = true;
  try {
    return await work();
  } finally {
    keeperTalk.toBar = false;
    // (the hero away from the bar after: stood there unserved, he calls him back to the tap from whatever he's set to)
    G.player.place(room.localToWorld(new Vec3(AWAY.x, 0, AWAY.z)), facing);
  }
}

/** him come to the bar before the hero and watched wiping it, pictured */
async function wipedAtTheBar(lab: Lab, tv: TavernKeeper, keeper: Keeper, room: Node,
  watch: BarWipeWatch): Promise<Wiped> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  let begun = false;
  for (let f = 0; f < WIPE_IN && !begun; f++) {
    await lab.step(1);
    begun = tv.doing().step === 'attend';
  }
  if (!begun)
    return {
      lines,
      problems: [`bar wipe: he never came to wipe the bar before the hero (${tv.doing().job}: ${tv.doing().step})`],
      moments,
    };
  await viewAs(lab, 'top');
  for (let f = 0; f < SETTLE; f++) {
    await lab.step(1);
    watch.read(
      keeper,
      room,
      tv.doing().step,
      `${tv.doing().job}: ${tv.doing().step}, the rag ${tv.doing().rag}`,
      tv.doing().wiping
    );
  }
  moments.push(await lab.screen('60-wipe-bar-top', ['wiping the bar as the hero waits at it, the screen from above']));
  moments.push({ label: '60-wipe-bar-front', tiles: wholeOf(lab, keeper),
    notes: ['from the bar\'s front, where the hero stands (Kenneth\'s clip)'] });
  // (the strip begun as a wipe comes on in full: he wipes in spells, resting between, round 9)
  let rested = false, waited = 0, restFor = 0;
  // (at the wait itself: between one wait and the next a frame of no step reads 1, and the strip began mid-rest)
  for (let f = 0; f < SPELL_IN && !(rested && tv.doing().step === 'attend' && tv.doing().wiping === 1); f++) {
    await lab.step(1);
    watch.read(
      keeper,
      room,
      tv.doing().step,
      `${tv.doing().job}: ${tv.doing().step}, the rag ${tv.doing().rag}`,
      tv.doing().wiping
    );
    rested ||= tv.doing().wiping < 1;
    waited++;
    // (a second into a rest between his spells, pictured once: his hand still on the towel, looking round the room)
    restFor = tv.doing().step === 'attend' && tv.doing().wiping === 0 ? restFor + 1 : 0;
    if (restFor === 60 && !moments.some((moment) => moment.label === '60-wipe-bar-rest')) {
      moments.push({ label: '60-wipe-bar-rest', tiles: wholeOf(lab, keeper),
        notes: ['resting between his spells of wiping, from the bar\'s front (round 9)'] });
    }
  }
  const tiles: Tile[] = [], above: Tile[] = [];
  const shares: number[] = [];
  for (let f = 0; tiles.length < MOST && f < EVERY * MOST * 2; f++) {
    await lab.step(1);
    watch.read(
      keeper,
      room,
      tv.doing().step,
      `${tv.doing().job}: ${tv.doing().step}, the rag ${tv.doing().rag}`,
      tv.doing().wiping
    );
    if (tv.doing().job !== 'attend') {
      lines.push(
        `bar wipe: he left the bar ${(f / 60).toFixed(2)} s into the strip, for ${tv.doing().job}: ` +
        `${tv.doing().step} (${tv.doing().where})`
      );
      break;
    }
    shares.push(tv.doing().wiping);
    if (f % EVERY) continue;
    tiles.push(...frameOf(lab, keeper, `${(f / 60).toFixed(2)} s`, 'front'));
    above.push(...frameOf(lab, keeper, `${(f / 60).toFixed(2)} s`, 'plan'));
  }
  moments.push({
    label: '61-wipe-bar-strip',
    tiles,
    notes: [
      'his hand on the towel through his strokes, from before him across ' +
        `the bar, a frame every ${(EVERY / 60).toFixed(2)} s`,
    ],
  });
  // (seen level with the bar the towel is edge on: its stripes and the hand's lie on it read from over it)
  moments.push({
    label: '62-wipe-bar-above',
    tiles: above,
    notes: ['the same frames from straight over his hand'],
  });
  lines.push(
    `bar wipe: the strip begun ${(waited / 60).toFixed(2)} s after the first picture, his wipe in it ` +
    `${Math.min(...shares).toFixed(2)} to ${Math.max(...shares).toFixed(2)} of a stroke (${tv.doing().job}: ` +
    `${tv.doing().step})`
  );
  lines.push(watch.said());
  problems.push(...watch.problems());
  return { lines, problems, moments };
}

/** a strip's frame framed on his wiping hand, the hero hidden: from before him across the bar, or from over it */
function frameOf(lab: Lab, keeper: Keeper, when: string, view: 'front' | 'plan'): Tile[] {
  const hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  keeper.hands(hands);
  return fromBefore(lab, keeper, hands[1], CLOSE, view).map((tile) => ({ ...tile, view: when }));
}

/** Keep his face in the frame above his working hand. From high on his left the towel and wiping arm
 *  are both in view, as they are when looking down the bar. */
function wholeOf(lab: Lab, keeper: Keeper): Tile[] {
  const chest = keeper.joints.chest.getWorldPosition(new Vec3());
  const front = fromBefore(lab, keeper, chest, WHOLE);
  const hand = keeper.joints.handR.getWorldPosition(new Vec3());
  const high = fromBefore(lab, keeper, chest.lerp(hand, 0.32), 1.7, 'leftHigh');
  return [...front, ...high];
}

/** a close-up from before him (the lab's `front`, turned by the hero's facing: turned his way meanwhile), the hero
 *  hidden */
function fromBefore(lab: Lab, keeper: Keeper, at: Vec3, distance: number,
  view: 'front' | 'plan' | 'leftHigh' = 'front'): Tile[] {
  const facing = G.player.facing;
  const visible = lab.model.root.visible;
  G.player.facing = keeper.root.rotation.y - (view === 'leftHigh' ? 0.55 : 0);
  lab.model.root.visible = false;
  try {
    return lab.capture([view], { at, distance });
  } finally {
    lab.model.root.visible = visible;
    G.player.facing = facing;
  }
}

/** the standing wipe's frames: one every `WIPE_EVERY` frames (a circle is about 2.7 s), `WIPE_MOST` of them */
const WIPE_EVERY = 20, WIPE_MOST = 8;

/** His bar wiped through several circles, from the hero's side of the bar: the whole screen once, and a strip of
 *  frames close on his hands. */
export async function wipeStandingLooks(
  lab: Lab,
  tv: TavernKeeper,
  keeper: Keeper,
  problems: string[]
): Promise<Pictured[]> {
  tv.setTask('wipeBar');
  if (!await framesUntil(lab, () => tv.doing().step === 'wipe bar')) {
    problems.push(`bar wipe: he never wiped the bar (${tv.doing().job}: ${tv.doing().step})`);
    return [];
  }
  // (once his hand has come onto the bar)
  await lab.step(60);
  const out: Pictured[] = [await lab.screen('41-wipe-bar-top', ['wiping the bar standing, from above'])];
  const tiles: Tile[] = [];
  for (let f = 0; tiles.length < WIPE_MOST && f < WIPE_EVERY * WIPE_MOST * 2; f++) {
    await lab.step(1);
    if (tv.doing().step !== 'wipe bar') break;
    if (f % WIPE_EVERY) continue;
    // (framed on his wiping hand, a little over the top: framed on his middle, his hand worked at the frame's edge)
    const hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
    keeper.hands(hands);
    const facing = G.player.facing;
    G.player.facing = keeper.root.rotation.y;
    lab.model.root.visible = false;
    tiles.push(...lab.capture(['front'], { at: hands[1].setY(hands[1].y + 0.08), distance: 1.1 })
      .map((tile) => ({ ...tile, view: `${(f / 60).toFixed(2)} s` })));
    lab.model.root.visible = true;
    G.player.facing = facing;
  }
  out.push({ label: '41-wipe-bar', tiles, notes: [`wiping the bar standing, from the hero's side of it: a frame every `
    + `${(WIPE_EVERY / 60).toFixed(2)} s, his rag on the top under his palm, his other hand at his side`] });
  return out;
}
