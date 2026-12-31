// E with a mug in hand by a bar stool, for `lab tavern`: the pointer on the stool's top, he sits and nothing is drunk;
// sat, E drinks; never two E prompts at once (Kenneth's notes, #704).
import { Node, Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { BAR_STOOL_X, BAR_STOOLS, KEEPER_SPOT } from '../../../src/data/tavern';
import { seatSpotAt } from '../../../src/world/seats';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { drinkChoice } from '../../../src/game/drinkChoice';
import type { Frame } from './lab';
import type { Stepper } from './takeAle';
import { satWhole } from './sit';
import type { Found } from './keeperKit';

const RATE = 60;

/** E with a mug in hand: the pointer on a bar stool's top, he sits and nothing is drunk; sat, E drinks; never two E
 *  prompts in a frame (a seat's E Sit with the drink's E). Driven from above, where the lab's mouse is the pointer:
 *  over the shoulder and through the eyes the crosshair is, which the lab doesn't turn. */
export async function ePriority(
  tv: TavernKeeper,
  run: Stepper,
  frames: (most: number, done?: () => boolean, input?: () => Frame) => Promise<number>,
  forget: () => void,
  roomOf: () => Node,
  myId: string,
  drinkShare: () => number
): Promise<Found> {
  const lines: string[] = [],
    problems: string[] = [];
  // (the stool before the keeper's stand, as a hero comes to be served)
  const stoolZ = BAR_STOOLS.reduce((a, b) => (Math.abs(b - KEEPER_SPOT.z) < Math.abs(a - KEEPER_SPOT.z) ? b : a));
  const stoolTop = () => roomOf().localToWorld(new Vec3(BAR_STOOL_X, 0.72, stoolZ));
  G.player.walkTo = null;
  G.player.place(roomOf().localToWorld(new Vec3(BAR_STOOL_X - 0.9, 0, stoolZ + 0.6)), Math.PI / 2);
  await run(20, () => ({ aim: stoolTop() }));
  const id = tv.mugs.mugs.find((m) => m.place.at === 'shelf')?.id;
  if (id === undefined) return { lines, problems: ['stool E: no mug for E'] };
  // (sitting let be, as a player's game has it: the lab's set-ups hold it off, `Player.sits`)
  G.player.sits = true;
  tv.mugs.move(id, { at: 'hero', who: myId }, { full: 1, dirty: false, held: true });
  forget();
  let twice = 0;
  // (the seat's E Sit and the drink's E both on offer: the game's own states for the two prompts, its foot's button
  // drawn from `drinkChoice` a frame on)
  let most = -1;
  const twoE = () => {
    most = Math.max(most, drinkShare());
    if (G.player.sitting.pointed && drinkChoice.shown && drinkChoice.eDrinks) twice++;
  };
  await frames(
    60,
    () => {
      twoE();
      return drinkChoice.shown;
    },
    () => ({ aim: stoolTop() })
  );
  const lit = await frames(
    60,
    () => {
      twoE();
      return G.player.sitting.pointed;
    },
    () => ({ aim: stoolTop() })
  );
  if (lit < 0) problems.push('stool E: with a mug in hand, the stool pointed at was never outlined');
  // (held at the lift while he chooses: what's drunk past it is drunk)
  const before = Math.max(drinkShare(), HELD_AT);
  await run(1, () => ({ keys: ['e'], aim: stoolTop() }));
  most = -1;
  // (and the drink never chosen by that E: the mug still held at the lift, undrunk, every frame till he's sat. Read by
  // its share alone this passed while E chose the drink in play, "it forces to drink the drink first", Kenneth's round
  // 6: the hero's update reads E before the tavern, and asked to sit, the seat's outline was let go)
  let picked = '';
  const stillHeld = () => {
    if (!picked && tv.mugs.get(id).held !== true)
      picked = `${tv.mugs.get(id).place.at}, full ${tv.mugs.get(id).full.toFixed(2)}`;
  };
  const sat = await frames(
    600,
    () => {
      twoE();
      stillHeld();
      return satWhole(G.player.sitting.pose);
    },
    () => ({ aim: stoolTop() })
  );
  // (the most drunk while he went to sit: drunk to its end meanwhile, its share then reads none)
  const drunkSitting = most - before;
  lines.push(
    `stool E: E on a stool with a mug in hand: ${
      sat < 0 ? 'NOT sat' : `sat in ${(sat / RATE).toFixed(1)} s`
    }, the drink ${
      drunkSitting > 0.05 ? `taken on ${(drunkSitting * 100).toFixed(0)}%` : 'not taken'
    }`
  );
  if (sat < 0)
    problems.push(`stool E: E with the pointer on a stool and a mug in hand never sat him (${whyNotSat()})`);
  if (drunkSitting > 0.05)
    problems.push(`stool E: E with the pointer on a stool drank his ale too (${(drunkSitting * 100).toFixed(0)}%)`);
  if (picked)
    problems.push(
      `stool E: E with the pointer on a stool chose the drink as he went to sit (the mug then ${picked})`
    );
  // (sat, the pointer off the seats: E drinks)
  const away = roomOf().localToWorld(new Vec3(BAR_STOOL_X - 2, 0, stoolZ - 1.5));
  await run(10, () => ({ aim: away }));
  await run(1, () => ({ keys: ['e'], aim: away }));
  const drank = await frames(
    240,
    () => {
      twoE();
      return drinkShare() > 0.3 || drinkShare() < 0;
    },
    () => ({ aim: away })
  );
  lines.push(
    `stool E: sat, E with the pointer off the seats: ${drank < 0 ? 'NOT drunk' : 'drunk'}; ${
      twice
    } frames with two E prompts`
  );
  if (drank < 0) problems.push('stool E: sat with his ale, E never drank it');
  if (twice) problems.push(`stool E: two E prompts on the screen at once (${twice} frames)`);
  await frames(ALE_LONGEST, () => drinkShare() < 0);
  G.player.sits = false;
  G.player.sitting.clear();
  await run(30, () => ({}));
  forget();
  return { lines, problems };
}
const ALE_LONGEST = 8 * RATE;
/** the drink's share held at the lift while he chooses (world/tavernKeeper.ts `HOLD_AT`) */
const HELD_AT = 0.16;

/** What holds the hero from sitting now, as `Player.freeToSit` and his sit's state have it (its private parts read). */
function whyNotSat(): string {
  const p = G.player as unknown as Record<string, unknown> & { casting?: { skill: { def: { ale?: boolean } } } };
  const sitting = p.sitting as Record<string, unknown>;
  const said = ['sits', 'glances', 'idle', 'aiming', 'aimHold', 'staggered', 'rooted', 'hitT', 'dash', 'channel']
    .map((key) => `${key} ${String(p[key])}`);
  const seat = sitting.pointedSeat as Parameters<typeof seatSpotAt>[0] | null;
  const at = sitting.pointedAt as Vec3;
  const spot = seat ? seatSpotAt(seat, at.x, at.z, G.player.pos, G.player.radius) : null;
  return [...said, `casting ${p.casting ? (p.casting.skill.def.ale ? 'ale' : 'other') : 'none'}`,
    `phase ${String(sitting.phase)}`, `asked ${String(sitting.asked)}`, `lit ${String(sitting.lit)}`,
    `a spot to sit from ${spot ? `at ${spot.fx.toFixed(2)}, ${spot.fz.toFixed(2)}` : 'NONE'}`].join(', ');
}
