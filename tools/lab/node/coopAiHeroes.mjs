// `lab coop --scenarios ai-heroes`: a Versus room with one Expert AI hero and every player on the foes' side, over the
// lab's link (page/coopAiHeroes.ts plays each step). From the owner: "should be possible to play as mobs against AI
// playing characters, and choose difficulty level", "should be possible to put 4 human mob players against 1 AI
// controlled character".
//
// - Both games are told the room's AI hero by the host's welcome, and both pick the foes' side.
// - The host takes a portal with no party (a mob team's way in, main.ts): both go into the run as its mob team, their
//   own heroes out of it, and every game has the AI hero.
// - Over the fight the AI hero is driven on the host's game (the fight's simulator) and a copy on the guest's: on the
//   host he walks and the foes lose life; on the guest his copy keeps to the way the host had him go.
// - The host leaves the run: the guest, the next of the mob team, takes the fight on (net/session.ts
//   `aiFightHandedOn`): its game drives the AI hero and the foes, which still lose life there, the host back in the
//   village. Then the guest leaves, the last of its team: the AI hero leaves with it (`aiHeroesLeave`), the run over,
//   both back in the village with no AI hero left on either.
//
// - The guest plays a foe as the host leaves: it must still take his keys on his own game, which runs the fight then.
//
// Its canary: the AI hero's keys swapped on the host for ones no brain presses, so he stands and strikes nothing,
// which the fight's checks must catch (his Health kept up meanwhile), and the leader's leaving made to end the run
// as it did before (`aiHandOnFaults`), which the hand-on's checks must catch.
import { waitFor } from './coopEnd.mjs';

/** the room's AI heroes and their level */
export const AI_ROOM = { ai: 1, aiLevel: 'expert' };
/** the frames a step waits for what it plays (the run's start readies the fight under the joining bar first) */
const STEP_FRAMES = 900;
/** the frames each game's reports have to reach the others' */
const SETTLE_FRAMES = 120;
/** the frames the first wave's foes have to rise */
const FOES_FRAMES = 2400;
/** the fight watched: its frames, and how often the two games' heroes are compared */
const FIGHT = { frames: 1200, every: 10 };
/** the least the AI hero must walk on the simulator's game over the fight (m) */
const WALKS = 2;
/** how far back on the host's AI hero's way the guest's copy may be shown (frames): half the link's 300 ms round
 *  trip and its 60 ms jitter, and what the timeline holds to play out smoothly; a copy is judged by the nearest
 *  point of the way the hero went over it, as a copy is shown that far behind (judged against where he is now, a
 *  charge's 15 m/s read as a copy 6 m off) */
const BEHIND_FRAMES = 40;
/** how far the copy may be off that way, on the median and at most (m) */
const APART = { median: 0.3, most: 1.5 };
/** what the problem of an AI hero who did nothing says (the canary must be caught by it) */
export const IDLE_CANARY = 'the AI hero struck no foe';
/** what the problem of a fight not handed on says (the canary must be caught by it) */
export const HAND_ON_CANARY = 'the guest never took the AI hero\'s fight on';
/** the frames the guest's game runs the fight it took on, its foes to lose life there */
const HANDED_FRAMES = 600;

/** A step of the scenario on `page` (page/coopAiHeroes.ts), what that game makes of the run after it. */
const step = (call, page, args) => call(page, 'coopAiHeroes', args);

/** The middle value of `values` (0 for none). */
function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** How far the point (x, z) is from the way through `points` (each { x, z }), segment by segment. */
function offWay(x, z, points) {
  let nearest = Infinity;
  for (let index = 0; index < points.length; index++) {
    const from = points[index];
    const to = points[Math.min(index + 1, points.length - 1)];
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length = dx * dx + dz * dz;
    const along = length ? Math.max(0, Math.min(1, ((x - from.x) * dx + (z - from.z) * dz) / length)) : 0;
    nearest = Math.min(nearest, Math.hypot(x - from.x - along * dx, z - from.z - along * dz));
  }
  return nearest;
}

/** what a foe player's portal button says where the room has AI heroes (ui/menus.ts `portalFoeStart`) */
const FOE_START = 'Lead the foes in';

/** What a portal's card says of the Versus room the host made, both players on the foes' side: the mode against
 *  AI, its AI heroes and their level, and the foe players, in numbers (from play: "portal dialog/pane should say
 *  something like Play Versus against AI... show some stats who is playing against whom there"). Its canary has
 *  the card say the run's rule, as it did. Returns the problems. */
async function portalCardSaid(pair, call, lines, canary) {
  const wanted = ['Versus against AI', `${AI_ROOM.ai} AI hero`, 'Expert', '2 foe players'];
  const problems = [];
  for (const planted of canary ? [false, true] : [false]) {
    const { card, start } = await step(call, pair.host, { step: 'card', canary: planted });
    const missing = wanted.filter((words) => !card.includes(words));
    // (a foe player with AI heroes in the room leads the foes out: no party of his to choose)
    const leads = start === FOE_START;
    if (!planted) lines.push(`a portal's card says: "${card}", its button "${start}"`);
    if (!planted && missing.length) problems.push(`ai-heroes: the portal's card doesn't say ${missing.join(', ')}`);
    if (!planted && !leads) problems.push(`ai-heroes: the foe player's portal button says "${start}"`);
    if (planted) {
      const caught = missing.length > 0;
      lines.push(`canary: the card saying the run's rule ${caught ? 'caught' : 'went unseen'}, `
        + `the button asking for a party ${leads ? 'went unseen' : 'caught'}`);
      if (!caught) problems.push('ai-heroes: the canary\'s card saying the run\'s rule went unseen');
      if (leads) problems.push('ai-heroes: the canary\'s button asking for a party went unseen');
    }
  }
  return problems;
}

/** Both on the foes' side, the host through a portal with no party: both games in the run as its mob team, each with
 *  the room's AI hero. Returns the problems, none if the run began as it should. */
async function intoTheRun(pair, call, lines, canary) {
  const [hostSeen, guestSeen] = await Promise.all(pair.pages.map((page) => step(call, page, { step: 'seen' })));
  lines.push(`the room's AI heroes: ${hostSeen.roomAi} on the host's game, told the guest's ${guestSeen.roomAi}`);
  if (hostSeen.roomAi !== AI_ROOM.ai || guestSeen.roomAi !== AI_ROOM.ai) {
    return ['ai-heroes: the room\'s AI heroes weren\'t on every game'];
  }
  for (const page of pair.pages) await step(call, page, { step: 'side', side: 'mob' });
  await pair.run(SETTLE_FRAMES);
  const cardProblems = await portalCardSaid(pair, call, lines, canary);
  await step(call, pair.host, { step: 'portal' });
  const running = await waitFor(pair, (states) => states.every((state) => state.mode === 'run'), STEP_FRAMES);
  if (!running.met) {
    const after = await Promise.all(pair.pages.map((page) => step(call, page, { step: 'seen' })));
    const said = after.map((game) => `${game.mode}, ${game.versus ? 'Versus' : 'no Versus'}, side ${game.side}, `
      + `${game.departed ? 'departed' : 'not departed'}`);
    return [`ai-heroes: the host's portal took no mob team into the run (the host: ${said[0]}; the guest: ${said[1]})`];
  }
  if (cardProblems.length) return cardProblems;
  await pair.run(SETTLE_FRAMES);
  const seen = await Promise.all(pair.pages.map(page => step(call, page, { step: 'seen' })));
  const said = game =>
    `${game.mob ? 'a mob player' : 'no mob player'}, its hero out ${game.out || 'no: in the run'}, ` +
    `AI heroes ${game.heroes.map(hero => `${hero.tag}${hero.driven ? ' (driven here)' : ''}`).join(', ') || 'none'}`;
  lines.push(`in the run: the host ${said(seen[0])}; the guest ${said(seen[1])}`);
  const problems = [];
  for (const [index, game] of seen.entries()) {
    const who = index ? 'guest' : 'host';
    if (!game.mob) problems.push(`ai-heroes: the ${who} went into the run as no mob player`);
    if (game.out !== 'watching')
      problems.push(`ai-heroes: the ${who}'s own hero was in the run (out "${game.out}")`);
    if (game.heroes.length !== AI_ROOM.ai)
      problems.push(`ai-heroes: the ${who}'s game had ${game.heroes.length} AI heroes`);
  }
  if (seen[0].heroes[0]?.tag !== seen[1].heroes[0]?.tag)
    problems.push('ai-heroes: the two games named the AI hero apart');
  if (!seen[0].heroes[0]?.driven)
    problems.push("ai-heroes: the host's game, the fight's simulator, didn't drive the AI hero");
  if (seen[1].heroes[0]?.driven) problems.push("ai-heroes: the guest's game drove an AI hero of its own");
  return problems;
}

/** The fight watched once the foes have risen: the AI hero walks and strikes on the host's game, and the guest's copy
 *  keeps near him. With `canary`, his keys on the host go dead first. Returns the problems. */
async function theFight(pair, call, lines, canary) {
  let start = await step(call, pair.host, { step: 'seen' });
  for (let frames = 0; frames < FOES_FRAMES && start.foes === 0; frames += 60) {
    await pair.run(60);
    start = await step(call, pair.host, { step: 'seen' });
  }
  if (!start.foes) return ['ai-heroes: no foe rose for the AI hero to fight'];
  if (canary) await step(call, pair.host, { step: 'idle' });
  const from = start.heroes[0];
  let walked = 0;
  const apart = [];
  const way = [];
  for (let frames = 0; frames < FIGHT.frames; frames += FIGHT.every) {
    await pair.run(FIGHT.every);
    const [hostSeen, guestSeen] = await Promise.all(pair.pages.map((page) => step(call, page, { step: 'seen' })));
    const hero = hostSeen.heroes[0];
    const copy = guestSeen.heroes[0];
    if (!hero || !copy) break;
    walked = Math.max(walked, Math.hypot(hero.x - from.x, hero.z - from.z));
    way.push(hero);
    if (way.length > BEHIND_FRAMES / FIGHT.every + 1) way.shift();
    if (hero.alive && copy.alive) apart.push(offWay(copy.x, copy.z, way));
  }
  const end = await step(call, pair.host, { step: 'seen' });
  const dealt = end.foesLost - start.foesLost;
  lines.push(`the fight (${FIGHT.frames / 60} s): the AI hero walked up to ${walked.toFixed(1)} m and the foes lost `
    + `${Math.round(dealt)} life on the host's game; the guest's copy ${median(apart).toFixed(2)} m off his way on the `
    + `median, ${Math.max(0, ...apart).toFixed(2)} m at most (${apart.length} moments)`);
  const problems = [];
  if (walked < WALKS) problems.push(`ai-heroes: the AI hero walked ${walked.toFixed(1)} m in the fight`);
  if (dealt <= 0) problems.push(`ai-heroes: ${IDLE_CANARY}`);
  if (!apart.length) problems.push('ai-heroes: the AI hero and his copy were never both up to compare');
  if (median(apart) > APART.median || Math.max(0, ...apart) > APART.most) {
    problems.push(`ai-heroes: the guest's copy strayed from the AI hero (${median(apart).toFixed(2)} m on the median, `
      + `${Math.max(0, ...apart).toFixed(2)} at most)`);
  }
  return problems;
}

/** The guest plays a foe, too hardy for the AI hero to fell. Whether he does. */
async function playsAFoe(pair, call) {
  for (let frames = 0; frames < FOES_FRAMES; frames += SETTLE_FRAMES) {
    await step(call, pair.host, { step: 'hardy' });
    await step(call, pair.guest, { step: 'possess' });
    await pair.run(SETTLE_FRAMES);
    if ((await step(call, pair.guest, { step: 'seen' })).played) return true;
  }
  return false;
}

/** The foe the guest played before the fight became his game's to run: his still, and taking his keys. Before, it was
 *  his in name alone and thought for itself (its reading's canary: the foe let go must read so). */
async function stillPlaysHisFoe(pair, call, lines, now) {
  const { steered } = await step(call, pair.guest, { step: 'unsteer' });
  lines.push(`the foe the guest played is ${now.played ? 'his' : 'gone from him'} and `
    + `${now.steered ? 'takes his keys' : 'thinks for itself'} on his own game`);
  if (steered) return ['ai-heroes: canary missed: a foe let go read as taking its player\'s keys'];
  if (!now.played || !now.steered) {
    return ['ai-heroes: the guest\'s foe took no keys of his once his game ran the fight'];
  }
  return [];
}

/** The host, the mob team's leader, leaves the run: the guest takes the fight on, its game driving the AI hero, his
 *  foes still lose life there, and the one he played is his still. Returns the problems. */
async function handedOn(pair, call, lines, ended) {
  const played = !ended && await playsAFoe(pair, call);
  await call(pair.host, 'coopLeaveRun');
  const met = await waitFor(pair, (states) => states[0].mode === 'menu', STEP_FRAMES);
  await pair.run(SETTLE_FRAMES);
  const start = await step(call, pair.guest, { step: 'seen' });
  const hero = start.heroes[0];
  const taken = start.mode === 'run' && !!hero?.driven;
  const problems = [];
  if (!played && !ended) problems.push('ai-heroes: the guest was given no foe to play');
  if (played && taken) problems.push(...await stillPlaysHisFoe(pair, call, lines, start));
  await pair.run(HANDED_FRAMES);
  const end = await step(call, pair.guest, { step: 'seen' });
  const dealt = end.foesLost - start.foesLost;
  const walked = hero && end.heroes[0] ? Math.hypot(end.heroes[0].x - hero.x, end.heroes[0].z - hero.z) : 0;
  lines.push(
    `the host left the run: ${met.met ? 'back in the village' : 'not back'}; the guest ` +
    `${start.mode === 'run' ? 'fights on' : 'out of the run'}, ` +
      `the AI hero ${taken ? 'driven on its game' : 'not driven there'}, walked ${walked.toFixed(1)}` +
      ` m and the foes lost ` +
      `${Math.round(dealt)} life there in ${HANDED_FRAMES / 60} s`
  );
  if (!met.met) problems.push('ai-heroes: the host stayed in the run it left');
  if (!taken) return [...problems, `ai-heroes: ${HAND_ON_CANARY}`];
  if (end.mode !== 'run') problems.push('ai-heroes: the run the guest took on ended at once');
  if (dealt <= 0 && walked < WALKS)
    problems.push('ai-heroes: the AI hero did nothing once the guest took his fight on');
  return problems;
}

/** The last of the mob team leaves the run (taking the AI hero with him): both back in the village, with no AI hero.
 *  Returns the problems. */
async function bothBack(pair, call, lines) {
  // (an AI hero who fell ends the run himself: there is no run left to leave)
  const before = await step(call, pair.guest, { step: 'seen' });
  if (before.mode === 'run') await call(pair.guest, 'coopLeaveRun');
  else lines.push('the run was over before the guest left it: the AI hero fell');
  const fallen = await waitFor(pair, (states) => states[1].summary, STEP_FRAMES);
  if (fallen.met) await call(pair.guest, 'coopSummaryDone');
  const back = await waitFor(pair, (states) => states.every((state) => state.mode === 'menu'), STEP_FRAMES);
  const states = await pair.run(SETTLE_FRAMES);
  for (const [index, state] of states.entries()) {
    if (state.summary) await call(pair.pages[index], 'coopSummaryDone');
  }
  const seen = await Promise.all(pair.pages.map((page) => step(call, page, { step: 'seen' })));
  const left = seen.map((game) => game.heroes.length);
  lines.push(`the guest left the run: ${back.met ? 'both back in the village' : 'not every game back'}, `
    + `AI heroes left ${left.join(' and ')}`);
  const problems = [];
  if (!back.met) problems.push('ai-heroes: a game stayed in the run its mob team had left');
  if (left.some((count) => count > 0)) problems.push('ai-heroes: an AI hero was left after the run');
  return problems;
}

/**
 * A Versus run against the room's AI hero on a pair already in a Versus room with one (`AI_ROOM`): both play the
 * foes. Returns the problems (`canary`: the AI hero's keys dead on the host, which must be caught).
 */
export async function aiHeroesRun(pair, call, lines, { canary = false }) {
  const problems = await intoTheRun(pair, call, lines, canary);
  if (problems.length) return problems;
  problems.push(...await theFight(pair, call, lines, canary));
  if (canary) for (const page of pair.pages) await step(call, page, { step: 'endOnLeave', on: true });
  const fighting = await step(call, pair.host, { step: 'seen' });
  if (fighting.mode === 'run') problems.push(...await handedOn(pair, call, lines, canary));
  else lines.push('the run was over before the host left it: the AI hero fell, nothing to hand on');
  problems.push(...await bothBack(pair, call, lines));
  if (canary) for (const page of pair.pages) await step(call, page, { step: 'endOnLeave', on: false });
  if (!canary) return problems;
  const idleCaught = problems.some((problem) => problem.includes(IDLE_CANARY));
  const handCaught = problems.some((problem) => problem.includes(HAND_ON_CANARY));
  lines.push(`canary: the AI hero's keys dead ${idleCaught ? 'caught' : 'missed'}, the run ended as its leader left `
    + `${handCaught ? 'caught' : 'missed'}`);
  if (!idleCaught) return [...problems, 'canary missed: an AI hero who did nothing went unseen'];
  if (!handCaught) return [...problems, 'canary missed: a fight not handed on went unseen'];
  return problems.filter((problem) => !problem.includes(IDLE_CANARY) && !problem.includes('walked')
    && !problem.includes(HAND_ON_CANARY));
}
