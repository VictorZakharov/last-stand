// `lab coop --scenarios helpers`'s page side (node/coopHelpers.mjs drives it): partners raising a downed hero
// together, and a hero raising the partner he pointed at (#1033's review: "should only raise where you're pointing
// at... it should be possible to move view away from helped partner, while raise key is held"). The host's game
// rules a raise, so its page logs each downed partner's raise frame by frame, with the helpers raising him there.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { COOP } from '../../../src/data/balance';
import { setZoom, settleCamera } from '../../../src/core/renderer';
import type { Player } from '../../../src/entities/player';
import { coopHold } from './coopEnd';
import type { Lab } from './lab';

/** One frame of the host's raises: the game's time (s), and for each partner down by slot, how far he's raised and
 *  how many raise him there, and the slot this game's own hero raises (none: -1). */
export interface RaiseFrame {
  time: number;
  raising: number;
  down: { slot: number; revive: number; helpers: number }[];
}

/** the frames logged since the watch began */
let log: RaiseFrame[] = [];
/** the watch's hook and the canary's, kept to be taken off */
let watching: (() => void) | null = null;
let forgetting: (() => void) | null = null;

/** The slot each hero raises, as this game has it (an older tree's hero has none: read as none). */
const raisingOf = (hero: Player): number => (hero as { raising?: number }).raising ?? -1;

/** How many of the party raise `downed` on this game: standing, in reach, and raising him. */
function helpersOf(downed: Player): number {
  const inReach = (hero: Player): boolean =>
    Math.hypot(hero.pos.x - downed.pos.x, hero.pos.z - downed.pos.z) < COOP.reviveRange;
  return G.players.filter((hero) => hero.active && raisingOf(hero) === downed.slot && inReach(hero)).length;
}

/** This frame's raises, as this game has them. */
function raiseFrame(): RaiseFrame {
  const downed = G.players.filter((hero) => hero.downed && hero.inRun);
  return {
    time: G.time,
    raising: raisingOf(G.player),
    down: downed.map((hero) => ({ slot: hero.slot, revive: hero.revive, helpers: helpersOf(hero) })),
  };
}

/** Logs every frame's raises from now (`on` false: stops). Returns the seconds one helper takes to raise. */
export function coopRaiseWatch(lab: Lab, { on }: { on: boolean }): number {
  if (watching) lab.beforeFrame.splice(lab.beforeFrame.indexOf(watching), 1);
  watching = null;
  log = [];
  if (!on) return COOP.reviveTime;
  watching = (): void => {
    log.push(raiseFrame());
  };
  lab.beforeFrame.push(watching);
  return COOP.reviveTime;
}

/** The frames logged since the last read. */
export function coopRaiseLog(): RaiseFrame[] {
  const frames = log;
  log = [];
  return frames;
}

/** Stands this game's hero at a place (x, z), as a step there would. */
export function coopHelperStand(_lab: Lab, { at }: { at: [number, number] }): void {
  G.player.pos.set(at[0], G.player.pos.y, at[1]);
  G.player.obj.position.x = at[0];
  G.player.obj.position.z = at[1];
}

/** This game's camera brought in as close as its view lets it, settled on its hero (the pictures' framing). */
export function coopHelperCloseIn(): void {
  setZoom(0);
  settleCamera(G.player.pos);
}

/** This game's hero's slot in the party (a party of four's pages joined in no order of their slots). */
export function coopHelperSlot(): number {
  return G.player.slot;
}

/** Whether this game shows every hero of `slots` down. */
export function coopHelperShowsDown(_lab: Lab, { slots }: { slots: number[] }): boolean {
  return slots.every((slot) => G.players.some((hero) => hero.slot === slot && hero.downed));
}

/** Where this game's hero stands (x, z). */
export function coopHelperAt(): [number, number] {
  return [G.player.pos.x, G.player.pos.z];
}

/** Holds the revive key aimed at a place (x, z) every frame from now; null lets go. */
export function coopHelperHold(lab: Lab, { at, press = true }: { at: [number, number] | null; press?: boolean }): void {
  if (!at) {
    coopHold(lab, { frame: null });
    return;
  }
  // (pointed as a player points: the mouse over the place from above, the view turned to it in the close views,
  // where the hero aims along the camera)
  const point = new Vec3(at[0], 0, at[1]);
  coopHold(lab, { frame: { keys: press ? ['e'] : [], aim: point, sight: point } });
}

/** Where this game's hero aims, as the game reads it (x, z). */
export function coopHelperAim(): [number, number] {
  return [G.player.aim.x, G.player.aim.z];
}

/** The partner down nearest the place this game's hero aims at (none: -1). */
function nearestToAim(): number {
  const aim = G.player.aim;
  const far = (hero: Player): number => Math.hypot(hero.pos.x - aim.x, hero.pos.z - aim.z);
  const downed = G.players.filter((hero) => !hero.local && hero.downed && hero.inRun);
  downed.sort((a, b) => far(a) - far(b));
  return downed[0]?.slot ?? -1;
}

/** The canary: the lock taken out, every frame this game's hero raises whoever he aims at, as one does with none. */
export function coopForgetRaised(lab: Lab, { on }: { on: boolean }): void {
  if (forgetting) lab.beforeFrame.splice(lab.beforeFrame.indexOf(forgetting), 1);
  forgetting = null;
  if (!on) return;
  forgetting = (): void => {
    (G.player as { raising?: number }).raising = nearestToAim();
  };
  lab.beforeFrame.push(forgetting);
}

/** The heroes this game outlines (their slots, none: an empty list) and in what colour (as a hex), if any. */
export async function coopOutlinedDown(): Promise<{ slots: number[]; color: number | null }> {
  // (loaded as it's called: an older tree has the outline, but this reads it the same on both sides of an A/B)
  const { outlinedLook } = await import('../../../src/ui/overlay/outline');
  const look = outlinedLook();
  if (!look) return { slots: [], color: null };
  const slots = G.players.filter((hero) => hero.obj === look.root).map((hero) => hero.slot);
  return { slots, color: look.color };
}
