// A chess chair a co-op partner draws out, steps round and draws in again (`chair.ts`), as this game shows him. His game
// says one number of it, how far through his way he is (`Sitting.chairShare`, StateMsg `sc`): which chair it is, where
// it stands, his hands on it and his own place round it all follow from that and where he stands. Shown without it, he
// stepped into a gap that wasn't there, his hands at his sides and the chair in its place.
import { G } from '../state';
import { seatSpot, type Seat, type SeatSpot } from '../world/seats';
import type { AnimState } from '../types';
import { chairFacing, chairHands, chairSent, roundChair, type ChairSent } from './chair';
import type { Hand } from './models/hands';
import type { Player } from './player';

/** how far from where his share of the way has him at a chair he may be shown for it to be the one (m): two chairs of
 *  one board stand over a metre apart */
const NEAR = 0.45;
/** a chair that isn't where his way has it as this game takes it up (this game's own hero let go of it) eases there: its
 *  time constant (s) */
const EASES = 0.1;

/** Where he stands to draw `spot`'s chair out, about: his way begins there. */
const begins = (spot: SeatSpot) => ({ x: spot.fx, z: spot.fz });

export class PartnerChair {
  /** the chair he's at by his own game's word, whether or not it's shown moved by him here */
  private spot: SeatSpot | null = null;
  private share = 0;
  /** how many times the usual size he is (`Player.size`) */
  private size = 1;
  /** how far on his share went this frame */
  private step = 0;
  /** where he stood as he began to draw it out, his way's first steps from there and its last back to it, and whose
   *  chair that was */
  private stood = { x: 0, z: 0 };
  private stoodBy: Seat | null = null;
  /** whether this game has it moved by him, and how far it still is off his way's place for it (m) */
  private moves = false;
  private off = 0;

  /** The seat of the chair he draws out or in, or none. */
  get at(): Seat | undefined { return this.spot?.seat; }

  /** The way he turns to face at it (rad), or none: he moves no chair. */
  get faces(): number | null { return this.spot && chairFacing(this.spot, this.share); }

  /** His hands on the chair, over his pose, or none. (Sent as plain numbers too: he's posed in a worker all the way
   *  from his walk up to it. Posed on the page for the chair alone, his legs set off round it from where the page had
   *  last had them, 50 cm from his own, and an old pose of his showed for a frame as the worker took him back.) */
  hold(hands?: { L: Hand; R: Hand }): AnimState['over'] {
    const { spot, share } = this;
    if (!spot || !hands) return undefined;
    return Object.assign(() => chairHands(spot, share, hands.L, hands.R, this.size), { chair: this.sent(spot) });
  }

  /** The chair for the worker's pose, which is shown a frame on: where it will be from him by then (sent as it is now,
   *  his hand trailed the rail by a frame of its way, 3 cm). */
  private sent(spot: SeatSpot): ChairSent {
    const next = Math.max(0, Math.min(1, this.share + this.step));
    const [now, then] = [this.share, next].map((share) => roundChair(spot, this.stood, share, this.size));
    const chair = chairSent(spot, next, this.size);
    const back = then.out - now.out;
    chair.slide[12] -= Math.sin(spot.yaw) * back + then.x - now.x;
    chair.slide[14] -= Math.cos(spot.yaw) * back + then.z - now.z;
    return chair;
  }

  /** A frame of it, before he's placed: the chair where his share of his way has it, and his own place, his hips and
   *  his feet by the same share, so he's on it and round it as on his own game. */
  follow(partner: Player, dt: number): void {
    const { remote } = partner;
    this.size = partner.size;
    const drawing = remote.chair > 0 && remote.chair < 1 && !partner.away && partner.alive;
    const spot = drawing ? this.still() ?? chairOf(partner) : null;
    const was = this.spot;
    if (spot?.seat !== this.at) this.letGo();
    if (spot && !this.spot) this.standsFor(partner, spot);
    this.spot = spot;
    if (!spot) return;
    this.step = spot === was ? remote.chair - this.share : 0;
    this.share = remote.chair;
    // (every step of it by his share: his reports say no speed as he's placed by his sit, and between them he'd go in
    // twenty small jerks a second, his feet setting off round the chair in another stride than on his own game)
    const way = roundChair(spot, this.stood, this.share, this.size);
    remote.x = way.x;
    remote.z = way.z;
    remote.vx = 0;
    remote.vz = 0;
    remote.sit.w = way.down;
    remote.sit.foot = way.foot;
    this.move(partner, way.out, dt);
  }

  /** The chair back in its place, unless another has it. */
  letGo(): void {
    if (this.moves && this.spot) this.spot.seat.entry!.slide!.position.z = 0;
    this.moves = false;
    this.spot = null;
  }

  /** Where his way at `spot`'s chair begins: where he's shown stood as he sets off, or where it began as he went down
   *  if he's getting up (about there, if this game never saw him go down). */
  private standsFor(partner: Player, spot: SeatSpot): void {
    if (partner.remote.chair < 0.5) this.stood = { x: partner.pos.x, z: partner.pos.z };
    else if (this.stoodBy !== spot.seat) this.stood = begins(spot);
    this.stoodBy = spot.seat;
  }

  private move(partner: Player, out: number, dt: number): void {
    const { seat } = this.spot!;
    const slide = seat.entry!.slide!;
    const others = seat.reserved || G.player.sitting.holdsChair(seat)
      || G.players.some((p) => p !== partner && !p.local && p.slot < partner.slot && p.chair.at === seat);
    if (others) {
      this.moves = false;
      return;
    }
    if (!this.moves) this.off = -slide.position.z - out;
    this.moves = true;
    this.off *= Math.exp(-dt / EASES);
    slide.position.z = -out - this.off;
  }

  /** The chair he had last frame, while it's in the place shown. */
  private still(): SeatSpot | null {
    return this.spot && G.arena.seats.includes(this.spot.seat) ? this.spot : null;
  }
}

/** The chess chair `partner` is drawing: the one round which his share of the way has him nearest where he stands. */
function chairOf(partner: Player): SeatSpot | null {
  const { x, z, chair } = partner.remote;
  let nearest: SeatSpot | null = null;
  let least = NEAR;
  for (const seat of G.arena.seats) {
    const spot = seat.entry?.slide ? seatSpot(seat, x, z, partner.radius) : null;
    if (!spot) continue;
    const way = roundChair(spot, begins(spot), chair, partner.size);
    const off = Math.hypot(way.x - x, way.z - z);
    if (off >= least) continue;
    least = off;
    nearest = spot;
  }
  return nearest;
}

/** Whether `spot`'s chair is a partner's though `me` has begun to go round it: both set off for it before either heard
 *  of the other. The one of the lower slot keeps it, on every game alike, and one already sat on it. */
export function chairGoesTo(spot: SeatSpot, me: { slot: number }): boolean {
  if (!spot.seat.entry?.slide) return false;
  return G.players.some((p) => {
    if (p.local || p.away) return false;
    if (p.chair.at === spot.seat) return p.slot < me.slot;
    const { w, hides } = p.remote.sit;
    return !!hides && w === 1 && Math.hypot(p.pos.x - spot.x, p.pos.z - spot.z) < NEAR;
  });
}
