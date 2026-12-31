// `lab ui`'s `versus` state: the Versus screen (ui/screens/versus/) as a mob player has it in a run, a Rift Witch
// possessed, its moves on the hero's own bottom bar lent to it (`lendBottomBar` in ui/hud.ts). The page plays its own
// mob team (`ownMobTeam`, as `lab versusviews` does), and the session's Versus link is put back as it closes. Its
// canary gives the bar back to the hero while the foe is played, which the slots read must catch; its energy is
// `uiVersusEnergy.ts`'s, checked first, with its own canary.
import { Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import { askPossess, cannotPossess, letGo, possessedHere, setVersusNet, versusNetNow } from '../../../src/net/versus';
import { movesOf } from '../../../src/entities/foeMoves';
import { lendBottomBar } from '../../../src/ui/hud';
import { artMissing } from '../../../src/ui/screens/versus/moveFaces';
import { FOOT_KEPT } from '../../../src/ui/screens/versus/versusSheet';
import type { Enemy } from '../../../src/entities/enemy';
import { heroHudShown, ownMobTeam } from './versusViews';
import { energyShown } from './uiVersusEnergy';
import { cooldownShown } from './uiVersusCooldown';
import { evadeLeft } from './uiVersusEvade';
import type { Found, Planted } from './uiKit';
import { boxOf, type Lab } from './lab';

/** where the witch rises: open ground near the arena's middle, as `lab versusviews` stands its foes (m) */
const FOE_AT = { x: 0, z: 9 } as const;
/** the most frames its rise is waited for */
const RISE_FRAMES = 600;
/** the frames the bar is given to follow a change */
const SETTLE_FRAMES = 6;
/** the frames the world is given to take its colour back once the foe is taken (it eases out of grey) */
const COLOUR_FRAMES = 90;

/** the canary's plant: the bar given back to the hero with the foe still played */
export const VERSUS_CANARY: Planted = { name: 'the bottom bar wasn\'t the foe\'s moves', what: 'the bar given back' };

/** the line's canary: it stands at the screen's foot, over the slots the bar lent (`FOOT_KEPT`) */
export const FOOT_CANARY: Planted = { name: 'the line over the bar lay on its slots', what: 'the line at the foot' };
/** how far the line's drawn foot may reach into a slot (px: a pixel's rounding) */
const FOOT_SLACK = 1;

/** what the state put in place, to take away as it closes */
const held: { net: ReturnType<typeof versusNetNow>; foe: Enemy | null } = { net: null, foe: null };

/** A witch risen near the hero and possessed by this page's own mob team. */
export async function openVersus(lab: Lab): Promise<void> {
  held.net = versusNetNow();
  ownMobTeam();
  heroHudShown(false);
  const at = new Vec3(FOE_AT.x, 0, FOE_AT.z);
  const foe = lab.spawnFoe('witch', at, { wave: G.run?.wave ?? 1 });
  held.foe = foe;
  for (let frames = 0; frames < RISE_FRAMES && cannotPossess(foe); frames += 10) await lab.step(10);
  askPossess(foe);
  await lab.step(COLOUR_FRAMES);
}

/** The foe let go and taken away, the session's link back. */
export async function closeVersus(lab: Lab): Promise<void> {
  letGo();
  await lab.step(2);
  if (held.foe) {
    const at = G.enemies.indexOf(held.foe);
    if (at >= 0) G.enemies.splice(at, 1);
    held.foe.dispose();
  }
  held.foe = null;
  setVersusNet(held.net);
  heroHudShown(true);
  await lab.step(SETTLE_FRAMES);
}

/** The bottom bar's slots, by their moves' names (the hero's own say none). */
const slotNames = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('#hotbar .slot')].map((slot) => slot.dataset.move ?? '(the hero\'s)');

/** The slots that show a painted icon. */
const slotsPainted = (): number => document.querySelectorAll('#hotbar .slot .icon.art').length;

/** The line over the bar as drawn, held clear of the bottom bar's slots (from play: "Playing The Elder Thornheart"
 *  drawn over LMB, RMB and 1). With `canary`, laid at the screen's foot as it was, which must be caught. */
async function footClear(lab: Lab, canary: boolean): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  FOOT_KEPT.over = !canary;
  try {
    await lab.step(SETTLE_FRAMES);
    const line = boxOf(document.querySelector('#versus-bar .vs-box')!);
    const slots = [...document.querySelectorAll('#hotbar .slot')].map((slot) => boxOf(slot));
    const top = Math.min(...slots.map((slot) => slot.top));
    found.lines.push(`versus: the line's foot at ${line.bottom.toFixed(0)} px, the slots' top at ${top.toFixed(0)}`);
    if (!slots.length) found.problems.push('versus: no slot on the bottom bar to stand the line over');
    else if (line.bottom > top + FOOT_SLACK) found.problems.push(`versus: ${FOOT_CANARY.name}`);
  } finally {
    FOOT_KEPT.over = true;
    await lab.step(SETTLE_FRAMES);
  }
  return found;
}

/** The foe possessed, the status line over the bar shown, the bottom bar's slots its moves. */
export async function versusShown(canary: boolean, lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  const foe = possessedHere();
  if (!foe || foe !== held.foe) {
    found.problems.push('versus: the witch was never possessed');
    return found;
  }
  const energy = await energyShown(lab, foe, canary);
  found.lines.push(...energy.lines);
  found.problems.push(...energy.problems);
  const cooling = await cooldownShown(lab, foe, canary);
  found.lines.push(...cooling.lines);
  found.problems.push(...cooling.problems);
  const foot = await footClear(lab, canary);
  found.lines.push(...foot.lines);
  found.problems.push(...foot.problems);
  const reflexes = await evadeLeft(lab, foe, canary);
  found.lines.push(...reflexes.lines);
  found.problems.push(...reflexes.problems);
  if (canary) {
    lendBottomBar(false);
    await lab.step(SETTLE_FRAMES);
  }
  const moves = movesOf(foe).map((move) => move.name);
  const shown = slotNames();
  const status = document.querySelector('#versus-bar .vs-what')?.textContent ?? '';
  found.lines.push(`versus: playing ${foe.def.name}, the bar ${shown.join(', ') || 'empty'}, over it "${status}"`);
  if (shown.join('|') !== moves.join('|')) found.problems.push(`versus: ${VERSUS_CANARY.name}`);
  if (!status.startsWith('Playing')) found.problems.push('versus: the status line didn\'t say what\'s played');
  const painted = slotsPainted();
  const missing = artMissing();
  found.lines.push(
    `versus: ${painted} of ${shown.length} slots painted, every move\'s icon ` +
    `${missing.length ? `but ${missing.join(', ')}` : 'there'}`
  );
  if (!canary && painted !== moves.length)
    found.problems.push(`versus: ${moves.length - painted} of the witch\'s moves shown with no icon`);
  if (missing.length) found.problems.push(`versus: moves named with no icon: ${missing.join(', ')}`);
  return found;
}
