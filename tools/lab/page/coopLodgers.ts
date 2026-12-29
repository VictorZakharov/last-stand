// `lab coop --scenarios lodgers`' side on each page (node/coopLodgers.mjs): the Ember & Oak's upper floor shared. The
// guest lies on a bed or sits on a stool up there, and the host's game must show him so, on that floor.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { SIT } from '../../../src/entities/sitting';
import { onStorey, setAloft } from '../../../src/world/ground';
import { TAVERN_LOFT } from '../../../src/data/houses/tavern';
import type { Seat } from '../../../src/world/seatKit';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { besides, nameOf } from './tavernSeats';
import type { Lab } from './lab';

/** the back room's bed, and the stool at its table */
export type LodgersSeat = 'bed' | 'stool';

/** The first bed, or the first stool, of the upper floor. */
function lodgersSeat(kind: LodgersSeat): Seat {
  const seat = G.arena.seats.find((each) => (each.floor ?? 0) >= TAVERN_LOFT.top && nameOf(each).startsWith(kind));
  if (!seat) throw new Error(`lab: coop lodgers: no ${kind} upstairs`);
  return seat;
}

/** This game's hero stood upstairs beside the `kind` seat, looking at it. */
function standBeside(kind: LodgersSeat): Seat {
  const seat = lodgersSeat(kind);
  setAloft(true);
  const from = onStorey(true, () => besides(seat));
  if (!from) throw new Error(`lab: coop lodgers: nowhere to stand by the ${kind}`);
  G.player.walkTo = null;
  G.player.sitting.clear();
  G.player.place(new Vec3(from.at[0], TAVERN_LOFT.top, from.at[1]), from.facing);
  faceCamera(from.facing);
  settleCamera(G.player.pos);
  return seat;
}

/** The host put upstairs by the `kind` seat, or down in the hall. */
export function coopLodgersWatch(_lab: Lab, { kind, up }: { kind: LodgersSeat; up: boolean }): void {
  if (up) {
    standBeside(kind);
    return;
  }
  setAloft(false);
  G.player.place(new Vec3(0.9, 0, 1.6), 0);
}

/** The guest put by the `kind` seat and told to use it, as a click on it does. */
export function coopLodgersUse(_lab: Lab, { kind }: { kind: LodgersSeat }): void {
  const seat = standBeside(kind);
  SIT.auto = !seat.bed;
  G.player.sitting.only = seat;
  G.player.sits = true;
  if (seat.bed) G.player.sitting.useAt(G.player, seat);
}

/** What a game has of its one partner: how far down and laid back he is, how high he's drawn, and whether he is. */
export interface LodgerSeen { down: number; laid: number; high: number; floor: number; shown: boolean }

/** The partner as this game shows him, or this game's own hero (`own`). */
export function coopLodgersSeen(_lab: Lab, { own }: { own: boolean }): LodgerSeen {
  const who = own ? G.player : G.players.find((each) => !each.local);
  if (!who) throw new Error('lab: coop lodgers: no partner');
  const pose = own ? G.player.sitting.pose : who.remote.sit;
  const { obj, model } = who;
  return {
    down: pose?.w ?? 0, laid: Math.abs(pose?.recline ?? 0), high: obj.position.y,
    floor: TAVERN_LOFT.top, shown: obj.visible && model.root.visible,
  };
}
