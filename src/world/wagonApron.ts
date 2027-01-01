// Distance out from the timber sill to the last intact stones. Sample this
// same broken edge for the paving mesh, the soil colour and the loose stones.
import { PAVED_APRON } from '../data/wagon.ts';
import { mulberry } from '../util.ts';

export const apronHalf = 2.1;
export const apronPieces = 36;
const rng = mulberry(801);
// Earth pushes furthest into the paving along the worn middle. The stones
// tucked against each curb stay in place. Short stretches survive as groups.
const course = Array.from({ length: apronPieces + 1 }, (_, i) => {
  if (!i || i === apronPieces) return PAVED_APRON;
  const x = i / apronPieces;
  const wear = 0.86 * Math.sin(Math.PI * x) + 0.23 * Math.sin(9 * x) + 0.2 * Math.sin(23 * x);
  return PAVED_APRON - wear + 0.47 * (rng() - 0.5);
});

export function pavingEnd(across: number) {
  const u = Math.max(0, Math.min(1, 0.5 + across / (2 * apronHalf))) * apronPieces;
  const i = Math.min(apronPieces - 1, Math.floor(u));
  return course[i] + (course[i + 1] - course[i]) * (u - i);
}
