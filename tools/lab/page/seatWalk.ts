// The hero's walk to a seat, watched so that a check whose hero never sat says what stopped him.
import { G } from '../../../src/state';

/** How near him an obstacle is said (m, from his edge to its). */
const NEAR = 0.6;

/** What a walk keeps of its way (`Sitting`'s own, read here alone). */
interface Walking {
  phase: string | null;
  heldFor: number;
  noNearer: number;
  best: number;
  spot: { fx: number; fz: number } | null;
}

const placeSaid = (x: number, z: number): string => `${x.toFixed(2)}, ${z.toFixed(2)}`;

/** What stands within `NEAR` of the hero, as circles. */
function nearHim(): string {
  const { pos, radius } = G.player;
  const near = G.arena.obstacles.filter(({ x, z, r }) => Math.hypot(x - pos.x, z - pos.z) - r - radius < NEAR);
  return near.map((circle) => `${placeSaid(circle.x, circle.z)} (${circle.r.toFixed(2)} m)`).join('; ') || 'nothing';
}

/** A watch on the walk under way: `look` once a frame, `said` for how the last one went. */
export function watchSeatWalk(): { look: () => void; said: () => string } {
  let last = 'he never set off for a seat';
  return {
    look: () => {
      const { phase, heldFor, noNearer, best, spot } = G.player.sitting as unknown as Walking;
      if (phase !== 'walk' || !spot) return;
      last = `his walk to ${placeSaid(spot.fx, spot.fz)} last at ${placeSaid(G.player.pos.x, G.player.pos.z)}, `
        + `${best.toFixed(2)} m from it at its nearest, held ${heldFor.toFixed(2)} s, no nearer for `
        + `${noNearer.toFixed(2)} s; by him ${nearHim()}`;
    },
    said: () => last,
  };
}
