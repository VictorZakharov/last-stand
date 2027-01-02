import { roadX } from './wagon.ts';

interface Mark { x: number; z: number }

// The grey wolf defends the woods on its own bank. The short route
// between a bend and the den can be much shorter than the lateral offset
// on the map. A passer-by on the cobbles must still be left alone.
export function defendDen(b: Record<string, number>, wolf: Mark, player: Mark, hurt: boolean, dt: number) {
  const den = Math.hypot(b.denX - wolf.x, b.denZ - wolf.z);
  const range = Math.hypot(b.denX - player.x, b.denZ - player.z);
  const side = Math.sign(b.denX - roadX(b.denZ));
  const forest = (player.x - roadX(player.z)) * side;
  b.provoked = hurt ? 5 : Math.max(0, (b.provoked ?? 0) - dt);
  if (range > 13 || den > 12 || (!b.provoked && forest < 3.5)) b.hunting = 0;
  else if (den < 10 && (b.provoked || forest >= 4.25 && Math.hypot(wolf.x - player.x, wolf.z - player.z) < 6)) {
    b.hunting = 1;
  }
  return !!b.hunting;
}
