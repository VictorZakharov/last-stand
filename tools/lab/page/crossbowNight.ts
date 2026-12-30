// The crossbow by night as he walks (tools/lab `crossbow --parts night`; Victor's third review of #1685: "some glitch
// at night, crossbow flickers when moving"). At midnight in the village he walks by a lamp in each of the player's
// views, a Rare crossbow in his hands (as the preview gives it), and every frame is read round the weapon as the game
// drew it. A flicker goes there and back: a frame's light off the mean of its two neighbours', and pixels well
// above or below both. It is read again with one suspect at a time taken out, on the same walk, so the one at fault
// shows by what falls; a common one and the Hunting Bow say what a walk reads with nothing wrong. (A first version
// stopped him and moved a camera of its own round him: it held the lamps' shadows still with him, and saw nothing.)
import { type Node, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import type { ViewMode } from '../../../src/core/renderer';
import type { RarityId } from '../../../src/types';
import { G } from '../../../src/state';
import { faceCamera } from '../../../src/core/renderer';
import { ITEM_GLOW } from '../../../src/core/materials';
import { RUST } from '../../../src/engine';
import { holdHour } from '../../../src/game/clock';
import { groundHeight } from '../../../src/world/ground';
import { makeItem } from '../../../src/loot/items';
import { drawnOf, overlapping } from './decorOverlaps';
import { inVillage } from './draws';
import { boxRound, tileOf } from './hallGlow';
import { readCanvas } from './light';

type Canvas = ReturnType<typeof readCanvas>;

/** a spot in the village he can stand on, the way he walks, and the frames he walks before and through the reading */
const SPOT: [number, number] = [6, 10];
const FACING = Math.PI / 2;
const STARTS = 30;
const READS = 32;
/** he passes a lamp's post this far to its side, midway through the reading (m) */
const PASSES = 1.2;
/** a walk past a lamp is clear if it goes this much of the furthest any goes */
const CLEAR = 0.97;
/** the box read round the weapon (m), and how many frames in a row are pictured */
const ACROSS = 0.9;
const PICTURED = 10;
/** a blink: this far from both neighbours the same way, and they this near each other (0 to 1) */
const BLINK = 0.16;
const ALIKE = 0.04;
/** the lamps he walks past */
const LAMPS = 3;
/** its light may swing this much more than with no lamp's shadow at all (% a frame); with the shadows drawn in turns,
 *  as they were, it must swing more than the second in some walk, or the walks show nothing */
const MORE_MOST = 0.2;
const TURNS_LEAST = 0.3;

/** What a walk read: how far a frame's light goes there and back, and the pixels that blink a frame (of a thousand). */
interface Walked {
  swing: number;
  blinks: number;
  tiles: Tile[];
}

/** One walk: what he holds, and what is taken out for it (given back by what it returns). */
interface Walk {
  said: string;
  base: string;
  rarity: RarityId;
  without?: () => () => void;
}

/** `tune`'s `name` at `value` till it's given back. */
function held<T extends object>(tune: T, name: keyof T, value: number): () => () => void {
  return () => {
    const was = tune[name];
    Object.assign(tune, { [name]: value });
    return () => { tune[name] = was; };
  };
}

/** The weapon put in his hands as he stands in the village. */
export function takeUp(base: string, rarity: RarityId): void {
  const hero = G.player;
  const weapon = makeItem({ slot: 'weapon', base, rarity, ilvl: 1, cls: hero.cls });
  hero.recomputeStats({ ...hero.equipped, weapon: { ...weapon, stats: {} } });
}

/** The part of him named `name`. */
function partOf(name: string): Node {
  const part = G.player.model.root.getObjectByName(name);
  if (!part) throw new Error(`lab: crossbow: no ${name} on the ranger`);
  return part;
}

/** Each pixel's brightest channel. */
function lightOf(canvas: Canvas): Float32Array {
  const light = new Float32Array(canvas.pixels.length / 4);
  for (let i = 0; i < light.length; i++) {
    const at = i * 4;
    light[i] = Math.max(canvas.pixels[at], canvas.pixels[at + 1], canvas.pixels[at + 2]);
  }
  return light;
}

const meanOf = (light: Float32Array): number => light.reduce((sum, value) => sum + value, 0) / light.length;

/** How many of a thousand of `now`'s pixels blink between its two neighbours. */
export function blinksIn(before: Float32Array, now: Float32Array, after: Float32Array): number {
  if (before.length !== now.length || after.length !== now.length) return 0;
  let found = 0;
  for (let i = 0; i < now.length; i++) {
    const [there, back] = [now[i] - before[i], now[i] - after[i]];
    const off = there * back > 0 && Math.min(Math.abs(there), Math.abs(back)) > BLINK;
    if (off && Math.abs(before[i] - after[i]) < ALIKE) found++;
  }
  return found / now.length * 1000;
}

/** Him set down at `from`, facing the way he walks. */
function setDown(from: [number, number]): void {
  G.player.walkTo = null;
  G.player.place(new Vec3(from[0], groundHeight(...from), from[1]), FACING);
  faceCamera(FACING);
}

/** How far he gets from `from` in a whole walk (m), nothing drawn. */
async function goes(lab: Lab, from: [number, number]): Promise<number> {
  setDown(from);
  lab.drawing = false;
  await lab.step(STARTS + READS, () => ({ keys: ['w'] }));
  return G.player.pos.x - from[0];
}

/**
 * Where walks past `LAMPS` street lamps start, nothing in their way. Found each time: the lamps are placed along
 * the roads, and a road redrawn moved the one a fixed walk went by, which then read the same with its shadows kept
 * as without.
 */
async function pastLamps(lab: Lab): Promise<[number, number][]> {
  await lab.useView('third');
  const posts = G.arena.village?.lampPosts ?? [];
  const length = await goes(lab, SPOT);
  const middle = length * (STARTS + READS / 2) / (STARTS + READS);
  const walks: { from: [number, number]; went: number }[] = [];
  for (const [x, z] of posts) {
    const tried: typeof walks = [];
    for (const side of [PASSES, -PASSES]) {
      const from: [number, number] = [x - middle, z + side];
      tried.push({ from, went: await goes(lab, from) });
    }
    walks.push(tried[0].went >= tried[1].went ? tried[0] : tried[1]);
  }
  const most = Math.max(...walks.map(({ went }) => went));
  const clear = walks.filter(({ went }) => went >= CLEAR * most).slice(0, LAMPS);
  if (clear.length < LAMPS) throw new Error(`lab: crossbow: he can walk past ${clear.length} of the village's lamps`);
  return clear.map(({ from }) => from);
}

/** `walk` walked from `from` in `view`, every frame read as the game drew it. */
async function walked(
  lab: Lab, walk: Walk, view: ViewMode, from: [number, number], pictured: boolean,
): Promise<Walked> {
  takeUp(walk.base, walk.rarity);
  const giveBack = walk.without?.();
  try {
    await lab.useView(view);
    setDown(from);
    const weapon = partOf(walk.base === 'Crossbow' ? 'crossbow' : 'bowGrip');
    const forward = () => ({ keys: ['w'] });
    lab.drawing = true;
    await lab.step(STARTS, forward);
    const lights: Float32Array[] = [];
    const tiles: Tile[] = [];
    let side = 0;
    for (let frame = 0; frame < READS; frame++) {
      await lab.step(1, forward, () => {
        const box = boxRound(weapon.getWorldPosition(new Vec3()), ACROSS);
        // (one size through the walk, or two frames' pixels aren't the same places)
        side ||= box.width;
        const canvas = readCanvas({ ...box, width: side, height: side });
        lights.push(lightOf(canvas));
        if (pictured && frame < PICTURED) tiles.push(tileOf(`frame ${frame}`, canvas));
      });
    }
    const means = lights.map(meanOf);
    let swing = 0;
    let blinks = 0;
    for (let i = 1; i < READS - 1; i++) {
      swing += Math.abs(means[i] - (means[i - 1] + means[i + 1]) / 2) / Math.max(1e-4, means[i]);
      blinks += blinksIn(lights[i - 1], lights[i], lights[i + 1]);
    }
    return { swing: swing / (READS - 2) * 100, blinks: blinks / (READS - 2), tiles };
  } finally {
    giveBack?.();
  }
}

const TUNE = RUST.tune;
const RARE = { base: 'Crossbow', rarity: 'rare' } as const;
/** the Rare one as it is, with no lamp's shadow, and with them in turns: past every lamp, in every view */
const JUDGED: Walk[] = [
  { said: 'as it is', ...RARE },
  { said: 'the lamps\' shadows out', ...RARE, without: held(TUNE, 'lampShadows', 0) },
  { said: 'the lamps\' shadows in turns', ...RARE, without: held(TUNE, 'lampTurns', 1) },
];
/** the other suspects taken out, and what a walk reads with nothing wrong: past the first lamp, in third person */
const SUSPECTS: Walk[] = [
  { said: 'its glow out', ...RARE, without: held(ITEM_GLOW, 'strength', 0) },
  { said: 'the bloom out', ...RARE, without: held(TUNE, 'bloom', 0) },
  { said: 'a common one', base: 'Crossbow', rarity: 'common' },
  { said: 'a Rare Hunting Bow', base: 'Hunting Bow', rarity: 'rare' },
];

/** The walks read by midnight, and the crossbow's faces of two materials that lie in one plane. */
export async function nightPart(lab: Lab, lines: string[], problems: string[], moments: Pictured[]): Promise<void> {
  await lab.setup({ view: 'third', nocked: true, gear: 'twoHanded', weapon: 'Crossbow', fresh: true });
  const drawn = drawnOf(partOf('crossbow'));
  // (its spare bolts lie hidden in one place till they're loosed together)
  const shown = overlapping(drawn).filter((line) => {
    const pair = /^(\d+) \S+ on (\d+) /.exec(line);
    return [pair![1], pair![2]].every((i) => drawn.meshes[Number(i)].visible);
  });
  lines.push(`faces in one plane: ${shown.length ? shown.join('; ') : 'none'}`);
  if (shown.length) problems.push(`the crossbow has faces of two materials in one plane: ${shown.join('; ')}`);
  holdHour(0);
  try {
    await inVillage(lab, [...SPOT], FACING);
    let turnsMost = 0;
    for (const [lamp, from] of (await pastLamps(lab)).entries()) {
      lines.push(`past a lamp, from ${from.map((at) => at.toFixed(1)).join(', ')}:`);
      for (const view of ['third', 'first', 'top'] as const) {
        const swings: number[] = [];
        const suspects = lamp === 0 && view === 'third' ? SUSPECTS : [];
        for (const walk of [...JUDGED, ...suspects]) {
          const got = await walked(lab, walk, view, from, lamp === 0 && walk === JUDGED[0]);
          swings.push(got.swing);
          lines.push(`  ${view}, ${walk.said}: its light swings ${got.swing.toFixed(2)}% a frame, `
            + `${got.blinks.toFixed(2)} pixels of a thousand blink`);
          if (got.tiles.length) moments.push({ label: `${view}: ${walk.said}`, tiles: got.tiles, notes: [] });
        }
        const [own, none, turns] = swings;
        turnsMost = Math.max(turnsMost, turns - none);
        if (own - none > MORE_MOST) {
          problems.push(`${view}: the crossbow flickers by night, its light swinging ${own.toFixed(2)}% a frame `
            + `against ${none.toFixed(2)}% with no lamp's shadow`);
        }
      }
    }
    if (turnsMost < TURNS_LEAST) {
      problems.push('no walk shows the lamps\' shadows drawn in turns: '
        + `at most ${turnsMost.toFixed(2)}% a frame over none, so a flicker would go unseen`);
    }
  } finally {
    holdHour(null);
  }
}
