// `lab coop --scenarios versus`: what a foe player is shown as and what he sees as a ghost (page/coopVersusSides.ts
// plays the steps). From play: "being killed in 3rd person or 1st, should move back to top down view.... while in
// ghost mode should not be possible to change to 3rd or 1st... it shows "watching" at the top... but I'm not a
// spectator in versus mode", "when selecting to play as foes.... it still shows I'm a mage in the list of players".
//
// - The party's frames on both games name the guest by his side (Foes, its horned mark), never his hero's class, and
//   his own frame says what he does, never Watching; the host's frame names its class.
// - The guest, a ghost (no foe), presses V: the view stays from above.
// - It possesses a foe and looks over its shoulder; the foe is killed on the host's game: the guest's view goes back
//   from above.
//
// Its canaries: the frames name the guest by his class again (`FOES_SHOWN` off), which must be caught, and the
// ghost's view free (`GHOST_VIEW` off): V turns it, and the view over a foe's shoulder stays through its death.
import { step, untilGuest } from './coopVersus.mjs';

/** the frames a step waits for the link (a possession granted, a death reported) */
const LINK_FRAMES = 600;
/** what the foe player's frame says he is, and the mark its card draws */
const FOES = { role: 'Foes', mark: 'foes' };
/** what a foe player's frame must never say: a spectator's word */
const WATCHING = 'Watching';
/** what the problems of each canary say (each must be caught by them) */
export const ROLES_CANARY = 'named the foe player';
/** Fault label for the defeated player’s view. */
export const GHOST_CANARY = 'the ghost\'s view';

/** The party's frames on both games read, held to the guest's side. Returns the problems. */
async function framesSay(pair, call, lines, tags) {
  const framesOn = async (page) => (await step(call, page, { step: 'frames' })).frames;
  const [host, guest] = await Promise.all(pair.pages.map(framesOn));
  const own = guest.find((frame) => frame.self);
  const ofGuest = host.find((frame) => frame.name === tags[1]);
  const hostOwn = host.find((frame) => frame.self);
  const said = (frame) => (frame ? `${frame.role} (${frame.mark}), "${frame.state}"` : 'no frame');
  lines.push(`the foe player's frame: on his own game ${said(own)}, on the host's ${said(ofGuest)}; `
    + `the host's own ${said(hostOwn)}; the host's frames ${host.map((frame) => frame.name).join(', ')}`);
  const problems = [];
  for (const [where, frame] of [['his own game', own], ['the host\'s game', ofGuest]]) {
    if (!frame) problems.push(`versus: no frame of the foe player on ${where}`);
    else if (frame.role !== FOES.role || frame.mark !== FOES.mark) {
      problems.push(`versus: ${where} ${ROLES_CANARY} "${frame.role}" (${frame.mark})`);
    }
  }
  if (own?.state.includes(WATCHING)) problems.push(`versus: the foe player's own frame says "${own.state}"`);
  if (hostOwn?.role === FOES.role) problems.push('versus: the host\'s own frame named a hero player Foes');
  return problems;
}

/** V pressed by the guest as a ghost: the view stays from above. Returns the problems. */
async function ghostKeepsAbove(pair, call, lines) {
  const seen = await step(call, pair.guest, { step: 'pressView' });
  lines.push(`the guest pressed V as a ghost: the view ${seen.view}`);
  if (seen.view === 'top') return [];
  return [`versus: ${GHOST_CANARY} turned to ${seen.view} by V`];
}

/** The guest possesses a foe, looks over its shoulder, and the foe is killed on the host's game: the guest's view
 *  goes back from above. Returns the problems. */
async function deathBringsAbove(pair, call, lines) {
  const { asked } = await step(call, pair.guest, { step: 'take' });
  if (!asked) return ['versus: the guest found no foe to take again'];
  const taken = await untilGuest(pair, call, (seen) => seen.foe === asked.id || !!seen.refused, LINK_FRAMES);
  if (taken.seen.foe !== asked.id) return [`versus: the guest's second ask for the ${asked.name} was never granted`];
  const over = await step(call, pair.guest, { step: 'view', view: 'third' });
  await step(call, pair.host, { step: 'kill', id: asked.id });
  const fell = await untilGuest(pair, call, (seen) => seen.foe < 0, LINK_FRAMES, 10);
  const after = await step(call, pair.guest, { step: 'seen' });
  const seenFrom = over.view === 'third' ? 'over its shoulder' : over.view;
  lines.push(`the guest's ${asked.name} was killed under it, seen ${seenFrom}: `
    + `${fell.met ? 'free' : 'still playing it'}, the view ${after.view}`);
  const problems = [];
  if (!fell.met) problems.push('versus: the guest still played the foe killed on the host\'s game');
  if (after.view !== 'top') problems.push(`versus: ${GHOST_CANARY} stayed ${after.view} after the foe's death`);
  return problems;
}

/** Each of the checks above, run as the run stands with the guest a ghost. */
async function checked(pair, call, lines, tags) {
  return [
    ...await framesSay(pair, call, lines, tags),
    ...await ghostKeepsAbove(pair, call, lines),
    ...await deathBringsAbove(pair, call, lines),
  ];
}

/** Whether some problem says `words`. */
const says = (problems, words) => problems.some((problem) => problem.includes(words));

/**
 * The foe player's frames, his ghost's view and its view through a foe's death, with the guest a ghost in the run
 * (`tags` the pair's name tags). With `canary`, all of it again with both canaries planted, each to be caught.
 * Returns the problems.
 */
export async function sidesAndGhost(pair, call, lines, { tags, canary = false }) {
  const problems = await checked(pair, call, lines, tags);
  if (!canary) return problems;
  for (const page of pair.pages) await step(call, page, { step: 'shown', ghost: false, roles: false });
  await pair.run(2);
  const planted = await checked(pair, call, lines, tags);
  for (const page of pair.pages) await step(call, page, { step: 'shown', ghost: true, roles: true });
  await step(call, pair.guest, { step: 'view', view: 'top' });
  const roles = says(planted, ROLES_CANARY);
  const ghost = says(planted, GHOST_CANARY);
  lines.push(`canary: the foe player named by his class ${roles ? 'caught' : 'missed'}, `
    + `the ghost's view free ${ghost ? 'caught' : 'missed'}`);
  if (!roles) problems.push('canary missed: the foe player named by his class went unseen');
  if (!ghost) problems.push('canary missed: the ghost\'s view free went unseen');
  return problems;
}
