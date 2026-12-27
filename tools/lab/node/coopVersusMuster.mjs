// `lab coop --scenarios versus`: a foe still to come waited for (src/net/versusMuster.ts), the hero's own game the one
// that simulates the fight. From the owner: "mobs that did not appear yet on that wave should have an autopossess
// option... once they spawn, you will possess them".
//
// - The guest, a ghost, is told what the wave has still to send, which its own game doesn't know.
// - It waits for one of those kinds: the host's game hears it, and gives it the next of the kind to rise.
//
// Its canary: the host's game answers no wish, and the foe risen with nobody given it must be caught.
import { step, untilGuest } from './coopVersus.mjs';

/** the frames the host's count takes to reach the guest, and those the next of a kind may take to rise */
const TOLD_FRAMES = 600;
const RISE_FRAMES = 2400;
/** what the problem of a wish never answered says (the canary must be caught by it) */
export const WISH_CANARY = 'waited for one still to come and was given none';

/** The guest waits for a foe still to come and plays it once it has risen. Returns the problems. */
export async function waitsForFoe(pair, call, lines, { canary }) {
  await step(call, pair.host, { step: 'comeMore' });
  const told = await untilGuest(pair, call, (seen) => seen.coming.length > 0, TOLD_FRAMES);
  if (!told.met) return ['versus: the guest was never told what the wave still has to send'];
  const [kind, count] = told.seen.coming[0];
  if (canary) await step(call, pair.host, { step: 'answers', on: false });
  await step(call, pair.guest, { step: 'wish', kind });
  const heard = await untilGuest(pair, call, (seen) => seen.waits.includes(kind), TOLD_FRAMES);
  await step(call, pair.host, { step: 'bringNext' });
  const given = await untilGuest(pair, call, (seen) => seen.foe >= 0, canary ? TOLD_FRAMES : RISE_FRAMES);
  lines.push(`the guest was told of ${count} ${kind} to come and waited for one: `
    + `${heard.met ? 'the host heard it' : 'the host never said so'}, `
    + `${given.met ? `the ${given.seen.foeName} its own as it rose` : 'none given it'}`);
  if (canary) await step(call, pair.host, { step: 'answers', on: true });
  await step(call, pair.guest, { step: 'wish', kind: null });
  await step(call, pair.guest, { step: 'letGo' });
  await pair.run(TOLD_FRAMES / 5);
  const problems = [];
  if (!heard.met) problems.push('versus: the guest\'s wish never reached the host\'s game');
  if (!given.met) problems.push(`versus: the guest ${WISH_CANARY}`);
  return problems;
}
