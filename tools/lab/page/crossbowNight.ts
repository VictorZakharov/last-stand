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

/** where he walks from, the way he goes, and the frames he walks before and through the reading */
const FROM: [number, number] = [6, 10];
const FACING = Math.PI / 2;
const STARTS = 30;
const READS = 32;
/** the box read round the weapon (m), and how many frames in a row are pictured */
const ACROSS = 0.9;
const PICTURED = 10;
/** a blink: this far from both neighbours the same way, and they this near each other (0 to 1) */
const BLINK = 0.16;
const ALIKE = 0.04;
/** its light may swing at most this share of what it does with the lamps' shadows in turns, as they were */
const SWING_MOST = 0.6;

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

/** `walk` walked in `view`, every frame read as the game drew it. */
async function walked(lab: Lab, walk: Walk, view: ViewMode, pictured: boolean): Promise<Walked> {
  takeUp(walk.base, walk.rarity);
  const giveBack = walk.without?.();
  try {
    await lab.useView(view);
    G.player.walkTo = null;
    G.player.place(new Vec3(FROM[0], groundHeight(...FROM), FROM[1]), FACING);
    faceCamera(FACING);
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
/** the Rare one as it is and with each suspect taken out, then what a walk reads with nothing wrong */
const WALKS: Walk[] = [
  { said: 'as it is', base: 'Crossbow', rarity: 'rare' },
  { said: 'its glow out', base: 'Crossbow', rarity: 'rare', without: held(ITEM_GLOW, 'strength', 0) },
  { said: 'the lamps\' shadows out', base: 'Crossbow', rarity: 'rare', without: held(TUNE, 'lampShadows', 0) },
  { said: 'the bloom out', base: 'Crossbow', rarity: 'rare', without: held(TUNE, 'bloom', 0) },
  { said: 'the lamps\' shadows in turns', base: 'Crossbow', rarity: 'rare', without: held(TUNE, 'lampTurns', 1) },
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
    await inVillage(lab, [...FROM], FACING);
    for (const view of ['third', 'first', 'top'] as const) {
      const read = new Map<string, Walked>();
      for (const walk of WALKS) {
        const got = await walked(lab, walk, view, walk === WALKS[0]);
        read.set(walk.said, got);
        lines.push(`${view}, ${walk.said}: its light swings ${got.swing.toFixed(2)}% a frame, `
          + `${got.blinks.toFixed(2)} pixels of a thousand blink`);
        if (got.tiles.length) moments.push({ label: `${view}: ${walk.said}`, tiles: got.tiles, notes: [] });
      }
      const [own, turns] = [read.get('as it is')!, read.get('the lamps\' shadows in turns')!];
      if (own.swing > SWING_MOST * turns.swing) {
        problems.push(`${view}: the crossbow flickers by night, its light swinging ${own.swing.toFixed(2)}% a frame `
          + `against ${turns.swing.toFixed(2)}% with the lamps' shadows drawn in turns`);
      }
    }
  } finally {
    holdHour(null);
  }
}
