// `lab village`'s campfire never sat on (from play: "you are in a specific view where mouse is locked you
// hover over campfire and it says sit instead of being able to interact with play together", #902: the campfire
// from above, and "Campfire should only show E for play together, never to sit, no matter the distance").
// The crosshair or cursor rests on the fire as he faces it, and the fire's floor is a seat: outlined, it took E, so
// the campfire by him was never named and Play together never opened. The fire's floor is left to the campfire at
// any distance (`fireLeftToItsObject` in `game/village.ts`): E there is Play together within its reach, nothing
// further off, never Sit. `canary` leaves no seat alone, as it was: the seat must take E.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { pointerLocked } from '../../../src/core/input';
import { groundHeight } from '../../../src/world/ground';
import { stands } from '../../../src/world/walkPath';
import { seatTopAt } from '../../../src/world/seats';
import { campfireLog } from './villageSatUse';
import { fireLeftToItsObject, villageObject } from '../../../src/game/village';
import { leaveSeatsTo } from '../../../src/entities/sitting';
import { coopOpen } from '../../../src/ui/coop';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';

/** the frames given for the crosshair to come over the fire and its seat to be outlined, for a key's effect, and
 *  the most for the lock to come */
const LOOKING = 30;
const REACT = 8;
const LOCK_COMES = 60;
/** how high over the floor at the fire's middle the crosshair is turned to (m: its logs and flames) */
const FIRE_HIGH = 0.3;

/** He stands where the campfire is used, over the shoulder with the pointer locked, the crosshair on the fire: whether
 *  the fire's floor was outlined to sit on, and whether E opened Play together. */
async function useFacingFire(lab: Lab): Promise<{ seatLit: boolean; opened: boolean; sat: boolean; prompt: Pictured }> {
  const fire = villageObject('campfire');
  if (!fire) throw new Error('lab: village: no campfire to stand by');
  const [sx, sz] = fire.stand;
  G.player.walkTo = null;
  G.player.place(new Vec3(sx, groundHeight(sx, sz), sz), 0);
  await viewBy(lab, 'third');
  lab.pointerLock(true);
  // (a key the game doesn't use, the gesture the lock is taken on)
  await lab.press('KeyJ');
  await lab.until(() => pointerLocked(), LOCK_COMES, 'the pointer locked');
  const sight = new Vec3(fire.at[0], groundHeight(fire.at[0], fire.at[1]) + FIRE_HIGH, fire.at[1]);
  await lab.step(LOOKING, () => ({ sight }));
  const seatLit = G.player.sitting.pointed;
  const says = seatLit ? 'the prompt is E Sit' : 'the prompt is Play together';
  const prompt = await lab.screen('facing the campfire, over the shoulder', [says]);
  await lab.press('KeyE');
  await lab.step(REACT, () => ({ sight }));
  return { seatLit, opened: coopOpen(), sat: G.player.sitting.takesKey, prompt };
}

/** Facing the campfire in a close view, E opens Play together and the fire's floor isn't offered to sit on. */
export async function campfireUsedUpClose(lab: Lab, canary: boolean): Promise<LightsChecked> {
  if (canary) leaveSeatsTo(() => false);
  const address = location.href;
  // (the lab's own link, `?net=local`: the dialog asks no server for its health, which production's refuses a page of
  // the lab's)
  history.replaceState(null, '', `${location.pathname}?net=local`);
  try {
    const { seatLit, opened, sat, prompt } = await useFacingFire(lab);
    const line =
      `over the shoulder, the crosshair on the fire: its floor ${seatLit ? 'outlined to sit on' : 'left alone'}, ` +
      `E ${opened ? 'opened Play together' : sat ? 'sat him down' : 'did nothing'}`;
    if (canary) return { lines: [line], problems: [], caught: seatLit && !opened, moments: [prompt] };
    const fine = !seatLit && opened;
    return { lines: [line], problems: fine ? [] : [line], caught: null, moments: [prompt] };
  } finally {
    leaveSeatsTo(fireLeftToItsObject);
    history.replaceState(null, '', address);
    if (coopOpen()) {
      await lab.press('Escape');
      await lab.step(REACT);
    }
    // (a canary's sit: any key gets him up, and the frames until he's up are the sit's)
    if (G.player.sitting.takesKey) {
      await lab.press('KeyJ');
      await lab.step(90);
    }
    await viewBy(lab, 'top');
    lab.pointerLock(false);
  }
}

/** He stands where the campfire is used, from above with the cursor on the fire: whether the fire's floor was
 *  outlined to sit on, and whether E opened Play together. */
async function useFromAbove(lab: Lab): Promise<{ seatLit: boolean; opened: boolean; sat: boolean; prompt: Pictured }> {
  const fire = villageObject('campfire');
  if (!fire) throw new Error('lab: village: no campfire to stand by');
  const [sx, sz] = fire.stand;
  G.player.walkTo = null;
  G.player.place(new Vec3(sx, groundHeight(sx, sz), sz), 0);
  await viewBy(lab, 'top');
  lab.pointerLock(false);
  const middle = new Vec3(fire.at[0], groundHeight(fire.at[0], fire.at[1]) + FIRE_HIGH, fire.at[1]);
  await lab.step(LOOKING, () => ({ aim: middle }));
  const seatLit = G.player.sitting.pointed;
  const says = seatLit ? 'the prompt is E Sit' : 'the prompt is Play together';
  const prompt = await lab.screen('by the campfire, from above with the cursor on it', [says]);
  await lab.press('KeyE');
  await lab.step(REACT, () => ({ aim: middle }));
  return { seatLit, opened: coopOpen(), sat: G.player.sitting.takesKey, prompt };
}

/** How far off the campfire's middle he stands for the far check (m): past its reach, within the sit's. */
const FAR_OFF = 5;

/** Stood `FAR_OFF` off the campfire, from above with the cursor on the fire: whether the fire's floor was
 *  outlined to sit on, and what E did. */
async function useFarFromAbove(
  lab: Lab
): Promise<{ seatLit: boolean; opened: boolean; walked: boolean; prompt: Pictured }> {
  const fire = villageObject('campfire');
  if (!fire) throw new Error('lab: village: no campfire to stand by');
  const [fx, fz] = fire.at;
  const r = G.player.radius;
  let sx = fx, sz = fz + FAR_OFF, found = false;
  for (let a = 0; a < Math.PI * 2 && !found; a += Math.PI / 8) {
    const x = fx + Math.sin(a) * FAR_OFF,
      z = fz + Math.cos(a) * FAR_OFF;
    if (stands(x, z, r)) {
      sx = x;
      sz = z;
      found = true;
    }
  }
  if (!found) throw new Error('lab: village: no clear floor far off the campfire');
  G.player.walkTo = null;
  G.player.place(new Vec3(sx, groundHeight(sx, sz), sz), 0);
  await viewBy(lab, 'top');
  lab.pointerLock(false);
  const middle = new Vec3(fire.at[0], groundHeight(fire.at[0], fire.at[1]) + FIRE_HIGH, fire.at[1]);
  await lab.step(LOOKING, () => ({ aim: middle }));
  const seatLit = G.player.sitting.pointed;
  const says = seatLit ? 'the prompt is E Sit' : 'no Sit prompt (Campfire named)';
  const prompt = await lab.screen('far off the campfire, from above with the cursor on it', [says]);
  await lab.press('KeyE');
  await lab.step(REACT, () => ({ aim: middle }));
  return { seatLit, opened: coopOpen(), walked: G.player.sitting.under, prompt };
}

/** Far off the campfire with the cursor on it, E is never Sit: nothing to use there, and the floor left alone. */
export async function campfireNeverSatFromAfar(lab: Lab, canary: boolean): Promise<LightsChecked> {
  if (canary) leaveSeatsTo(() => false);
  const address = location.href;
  // (the lab's own link, `?net=local`: the dialog asks no server for its health, which production's refuses a page of
  // the lab's)
  history.replaceState(null, '', `${location.pathname}?net=local`);
  try {
    const { seatLit, opened, walked, prompt } = await useFarFromAbove(lab);
    const line = `far off, the cursor on the fire: its floor ${seatLit ? 'outlined to sit on' : 'left alone'}, `
      + `E ${opened ? 'opened Play together' : walked ? 'went to sit' : 'did nothing'}`;
    if (canary) return { lines: [line], problems: [], caught: seatLit && !opened, moments: [prompt] };
    const fine = !seatLit && !opened && !walked;
    return { lines: [line], problems: fine ? [] : [line], caught: null, moments: [prompt] };
  } finally {
    leaveSeatsTo(fireLeftToItsObject);
    history.replaceState(null, '', address);
    if (coopOpen()) {
      await lab.press('Escape');
      await lab.step(REACT);
    }
    // (a canary's sit: any key gets him up, and the frames until he's up are the sit's)
    if (G.player.sitting.takesKey) {
      await lab.press('KeyJ');
      await lab.step(90);
    }
    await viewBy(lab, 'top');
    lab.pointerLock(false);
  }
}
/** By the campfire from above with the cursor on it, E opens Play together and the fire's floor isn't offered. */
export async function campfireUsedFromAbove(lab: Lab, canary: boolean): Promise<LightsChecked> {
  if (canary) leaveSeatsTo(() => false);
  const address = location.href;
  // (the lab's own link, `?net=local`: the dialog asks no server for its health, which production's refuses a page of
  // the lab's)
  history.replaceState(null, '', `${location.pathname}?net=local`);
  try {
    const { seatLit, opened, sat, prompt } = await useFromAbove(lab);
    const line = `from above, the cursor on the fire: its floor ${seatLit ? 'outlined to sit on' : 'left alone'}, `
      + `E ${opened ? 'opened Play together' : sat ? 'sat him down' : 'did nothing'}`;
    if (canary) return { lines: [line], problems: [], caught: seatLit && !opened, moments: [prompt] };
    const problems = !seatLit && opened ? [] : [line];
    if (opened) {
      const log = campfireLog(villageObject('campfire')!);
      const x = (log.ax + log.bx) / 2, z = (log.az + log.bz) / 2;
      const aim = new Vec3(x, seatTopAt(log, x, z), z);
      await lab.step(REACT, () => ({ aim }));
      if (G.player.sitting.pointed) problems.push('campfire: log selected behind Play together');
      await lab.step(1, () => ({ aim, keys: ['e'] }));
      await lab.step(REACT, () => ({ aim }));
      if (coopOpen() || G.player.sitting.asking || !G.player.sitting.pointed)
        problems.push('campfire: E must close Play together and uncover the log without sitting');
    }
    return { lines: [line], problems, caught: null, moments: [prompt] };
  } finally {
    leaveSeatsTo(fireLeftToItsObject);
    history.replaceState(null, '', address);
    if (coopOpen()) {
      await lab.press('Escape');
      await lab.step(REACT);
    }
    // (a canary's sit: any key gets him up, and the frames until he's up are the sit's)
    if (G.player.sitting.takesKey) {
      await lab.press('KeyJ');
      await lab.step(90);
    }
    await viewBy(lab, 'top');
    lab.pointerLock(false);
  }
}
