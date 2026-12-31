// `lab coop --scenarios versus`: a Versus room (net/versus.ts), the host a hero and the guest on the foes' side, over
// the lab's link (page/coopVersus.ts plays each step). From the owner: "mobs can be possessed by human players on the
// other team... spawn in black/white, top down view... free cam mode... point to any enemy and possess it, once
// possessed, color returns", "full control over their mob... including all possible attacks", "with reasonable
// cooldown ofc, no skill spamming", "attacks should reflect on the skill bar too, with descriptions".
//
// - The guest is told the room is Versus by the host's welcome, and picks the foes' side.
// - The host takes a portal alone: the guest goes along as its mob team, its hero out of the run from its start, the
//   world drawn grey. No screen draws that hero, so its game says where he is about once a second (the host's hero, as
//   always, 20 times: net/unseenReports.ts).
// - It possesses a foe: the host's game rules it its, both games name its player over it, its colour comes back, and
//   its bar's slots are the foe's moves by name.
// - Its first move pressed: the host's game makes it once, and the guest's bar counts its cooldown down; pressed again
//   within the cooldown, the host makes nothing more.
// - It lets go: free again on both games, the world grey again. Then the host leaves the run, both back in the village.
//
// - It steers its foe: on its own screen the foe walks within a few frames of the steering, ahead of the simulator's
//   reports (net/ownFoeLead.ts), and once let go stands where the host's game has it.
//
// Its canaries: the host's game forgets the moves' cooldowns before every frame, and the presses within one must be
// caught as moves made again; the guest's lead is off, and its foe must be caught answering a round trip late.
// The foe player's frames and his ghost's view: node/coopVersusSides.mjs; a foe waited for: node/coopVersusMuster.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { waitFor } from './coopEnd.mjs';
import { OUT } from './paths.mjs';
import { waitsForFoe, WISH_CANARY } from './coopVersusMuster.mjs';
import { sidesAndGhost } from './coopVersusSides.mjs';

/** where `--pictures` puts every screen */
const PICTURES = join(OUT, 'coop');
/** the frames a step waits for what it plays (the run's start readies the fight under the joining bar first) */
const STEP_FRAMES = 900;
/** the frames each game's reports of its hero are counted for, and the most a second of an unseen one, the least of one
 *  who fights */
const REPORTS = { frames: 240, unseen: 2, fighting: 15 };
/** the frames each game's reports have to reach the others' */
const SETTLE_FRAMES = 120;
/** the frames the first wave's foes have to rise (its countdown and their rise) */
const FOES_FRAMES = 2400;
/** the frames the world's grey has to drain or come back (it moves 2.5 of its whole a second) */
const GREY_FRAMES = 60;
/** grey enough to say black and white, and little enough to say the colour came back */
const GREY = { full: 0.95, gone: 0.05 };
/** the presses of the first move again within its cooldown, and the frames between two */
const AGAIN = { presses: 3, apart: 8 };
/** the least of a cooldown left for a press to be within it (s): the press is held 0.15 s */
const WITHIN = 0.4;
/** the frames a move pressed has to reach the host and be made (the foe may finish an action first) */
const MADE_FRAMES = 180;
/** each page's name in a picture's file */
const SCREENS = ['host', 'guest'];

/** what the problem of a move made again within its cooldown says (the canary must be caught by it) */
export const COOLDOWN_CANARY = 'made a move again within its cooldown';
/** what the problem of a foe answering its player's steering late on his screen says (the lead's canary's) */
export const LEAD_CANARY = 'answered its player\'s steering';
/** the frames the guest steers its foe, and then stands it still for the reports to catch up */
const STEER = { frames: 60, still: 150 };
/** how far a foe must move to be walking (m), the most frames its own player's screen may take to show it, how far
 *  apart it may end on the two screens (m) and the most it may move in a frame on its player's (m) */
const LEAD = { moved: 0.05, frames: 3, apart: 0.3, jump: 0.12 };

/** A step of the scenario on `page` (page/coopVersus.ts), what that game makes of Versus after it returned. */
export const step = (call, page, args) => call(page, 'coopVersus', args);

/** Every screen pictured as the game draws it, into `versus-<name>-<screen>.png` (`--pictures`). */
async function picture(pair, call, lines, name) {
  mkdirSync(PICTURES, { recursive: true });
  for (const page of pair.pages) await call(page, 'coopDrawing', { on: true });
  await pair.run(1);
  for (const [index, page] of pair.pages.entries()) {
    const url = await call(page, 'coopScreenPicture');
    const file = `versus-${name}-${SCREENS[index]}.png`;
    writeFileSync(join(PICTURES, file), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  }
  for (const page of pair.pages) await call(page, 'coopDrawing', { on: false });
  lines.push(`pictured every screen, ${name}, in ${PICTURES}`);
}

/** The pair stepped `every` frames at a time, at most `limit`, until `done` holds of the guest's Versus as it's seen.
 *  Returns the last seen and whether it held. */
export async function untilGuest(pair, call, done, limit, every = 30) {
  let seen = await step(call, pair.guest, { step: 'seen' });
  for (let frames = 0; frames < limit && !done(seen); frames += every) {
    await pair.run(every);
    seen = await step(call, pair.guest, { step: 'seen' });
  }
  return { seen, met: done(seen) };
}

/** How often each game says where its hero is to any one listener, the guest's drawn on no screen. Returns the
 *  problems. */
async function reportsCounted(pair, lines) {
  // (by whom they went to: with a fight server in the room, a report goes to it and to the players apart)
  const heard = [new Map(), new Map()];
  pair.onSent = (from, sent) => {
    for (const { data } of sent) {
      if (data?.ch !== 'pl') continue;
      const to = JSON.stringify(data.to ?? 'all');
      heard[from]?.set(to, (heard[from].get(to) ?? 0) + 1);
    }
  };
  await pair.run(REPORTS.frames);
  pair.onSent = null;
  const [host, guest] = heard.map((counts) => Math.max(0, ...counts.values()) * 60 / REPORTS.frames);
  lines.push(`reports of their heroes a second: the host's ${host.toFixed(1)}, `
    + `the guest's unseen one ${guest.toFixed(1)}`);
  if (host < REPORTS.fighting) return [`versus: the host's hero was reported ${host.toFixed(1)} times a second`];
  if (guest && guest <= REPORTS.unseen) return [];
  return [`versus: a hero no screen draws was reported ${guest.toFixed(1)} times a second`];
}

/** The guest on the foes' side, the host through a portal alone: the guest along as its mob team, grey. Returns the
 *  problems, none if the run began as it should. */
async function intoTheRun(pair, call, lines) {
  const [hostSeen, guestSeen] = await Promise.all(
    pair.pageParties().map(page => step(call, page, { step: 'seen' }))
  );
  lines.push(
    `the room: Versus on the host's game ${hostSeen.on ? 'yes' : 'no'}, told the guest's ${guestSeen.on ? 'yes' : 'no'}`
  );
  if (!hostSeen.on || !guestSeen.on) return ["versus: the room wasn't Versus on every game"];
  await step(call, pair.guest, { step: 'side', side: 'mob' });
  await pair.run(SETTLE_FRAMES);
  await step(call, pair.host, { step: 'portal' });
  const running = await waitFor(pair, (states) => states.every((state) => state.mode === 'run'), STEP_FRAMES);
  if (!running.met) return ['versus: the host\'s portal took no mob team into the run'];
  await pair.run(GREY_FRAMES);
  const seen = await step(call, pair.guest, { step: 'seen' });
  lines.push(`the guest in the run: ${seen.mob ? 'on the mob team' : 'not a mob player'}, its hero out `
    + `${seen.out || 'no: in the run'}, the world ${seen.grey.toFixed(2)} grey, the bar ${seen.bar ? 'up' : 'down'}`);
  const problems = [];
  if (!seen.mob) problems.push('versus: the guest went into the run as no mob player');
  if (seen.out !== 'watching') problems.push(`versus: the guest's hero was in the run (out "${seen.out}")`);
  if (seen.grey < GREY.full) problems.push(`versus: the free camera's world was ${seen.grey.toFixed(2)} grey`);
  if (!seen.bar) problems.push('versus: the mob player\'s bar was down');
  problems.push(...await reportsCounted(pair, lines));
  return problems;
}

/** A foe possessed by the guest: ruled its on both games, named over it, its colour back and its moves on the bar.
 *  Returns the foe asked for (null: none) and the problems. */
async function possessFoe(pair, call, lines, tags) {
  const risen = await untilGuest(pair, call, (seen) => seen.free > 0, FOES_FRAMES, 60);
  if (!risen.met) return { foe: null, problems: ['versus: no foe rose that the guest could possess'] };
  const { asked } = await step(call, pair.guest, { step: 'take' });
  if (!asked) return { foe: null, problems: ['versus: the guest found no foe to take'] };
  const taken = await untilGuest(pair, call, (seen) => seen.foe === asked.id || !!seen.refused, STEP_FRAMES);
  if (!taken.met || taken.seen.foe !== asked.id) {
    const why = taken.seen.refused || 'no word from the host';
    return { foe: null, problems: [`versus: the guest's ask for the ${asked.name} was never granted (${why})`] };
  }
  await pair.run(GREY_FRAMES);
  const [hostSeen, guestSeen] = await Promise.all(pair.pageParties().map((page) => step(call, page, { step: 'seen' })));
  const named = (seen) => seen.possessed.find((each) => each.id === asked.id)?.tag ?? '';
  const names = guestSeen.slots.map((slot) => slot.name);
  lines.push(`the guest possessed the ${asked.name}: named "${named(hostSeen)}" on the host's game, `
    + `"${named(guestSeen)}" on its own; the world ${guestSeen.grey.toFixed(2)} grey; `
    + `its moves ${guestSeen.moves.join(', ')}, the bar's slots ${names.join(', ') || 'none'}`);
  const problems = [];
  if (named(hostSeen) !== tags[1])
    problems.push(`versus: the host's game named the foe's player "${named(hostSeen)}"`);
  if (named(guestSeen) !== tags[1])
    problems.push(`versus: the guest's game named its own foe's player "${named(guestSeen)}"`);
  if (guestSeen.grey > GREY.gone)
    problems.push(`versus: the possessed foe's world stayed ${guestSeen.grey.toFixed(2)} grey`);
  if (!guestSeen.moves.length) problems.push(`versus: the ${asked.name} had no moves`);
  if (names.join('|') !== guestSeen.moves.join('|'))
    problems.push("versus: the bar's slots weren't the foe's moves");
  return { foe: asked, problems };
}

/** The guest looks round its foe by the mouse in the close views, as its hero would (from play: "after possessing a
 *  foe, I dont have camera control with mouse in 3rd or 1st person"), and not from above. Returns the problems. */
async function looksAround(pair, call, lines) {
  const wanted = {};
  for (const view of ['third', 'first', 'top']) {
    wanted[view] = (await step(call, pair.guest, { step: 'view', view })).look;
  }
  lines.push(`the guest's mouse looks round its foe: over the shoulder ${wanted.third}, through its eyes `
    + `${wanted.first}, from above ${wanted.top}`);
  const problems = [];
  if (!wanted.third) problems.push('versus: no mouse look over the possessed foe\'s shoulder');
  if (!wanted.first) problems.push('versus: no mouse look through the possessed foe\'s eyes');
  if (wanted.top) problems.push('versus: the mouse held for look from above');
  return problems;
}

/** The frame of `track` the foe first moved `LEAD.moved` from where it stood (-1 never). */
function firstMoved(track) {
  const [start] = track;
  return track.findIndex((at) => Math.hypot(at.x - start.x, at.z - start.z) > LEAD.moved);
}

/** The most the foe moved in one frame of `track` (m). */
function mostJump(track) {
  let most = 0;
  for (let index = 1; index < track.length; index++) {
    const [was, now] = [track[index - 1], track[index]];
    most = Math.max(most, Math.hypot(now.x - was.x, now.z - was.z));
  }
  return most;
}

/** The guest steers its foe a second, then stands it still: on its own screen it walks within `LEAD.frames`, and
 *  ends where the host's game has it. With `canary`, the guest's lead is off. Returns the problems. */
async function steersAtOnce(pair, call, lines, foe, { canary }) {
  if (canary) await step(call, pair.guest, { step: 'lead', on: false });
  // (stood still first: its walk from before he took it, still playing out on his screen, read as his steering's)
  await step(call, pair.guest, { step: 'steer', x: 0, z: 0 });
  await pair.run(STEER.still);
  await step(call, pair.guest, { step: 'track', id: -1, on: true });
  await step(call, pair.host, { step: 'track', id: foe.id, on: true });
  await step(call, pair.guest, { step: 'steer', x: 1, z: 0 });
  await pair.run(STEER.frames);
  await step(call, pair.guest, { step: 'steer', x: 0, z: 0 });
  await pair.run(STEER.still);
  const { track: own } = await step(call, pair.guest, { step: 'track', id: -1, on: false });
  const { track: host } = await step(call, pair.host, { step: 'track', id: foe.id, on: false });
  if (canary) await step(call, pair.guest, { step: 'lead', on: true });
  const [guestFirst, hostFirst] = [firstMoved(own), firstMoved(host)];
  const [ownEnd, hostEnd] = [own.at(-1), host.at(-1)];
  const apart = ownEnd && hostEnd ? Math.hypot(ownEnd.x - hostEnd.x, ownEnd.z - hostEnd.z) : Infinity;
  const jump = mostJump(own);
  const said = frame => (frame < 0 ? 'never' : `after ${frame} frames`);
  lines.push(
    `the guest steered its ${foe.name} ${STEER.frames} frames: it walked on its own screen ${said(guestFirst)}, ` +
      `on the host's ${said(hostFirst)}; stood still, ${(apart * 100).toFixed(0)}` +
      ` cm apart on the two screens, its most ` +
      `in a frame on its own ${(jump * 100).toFixed(0)} cm`
  );
  const problems = [];
  if (guestFirst < 0 || guestFirst > LEAD.frames) {
    problems.push(`versus: the possessed foe ${LEAD_CANARY} ${said(guestFirst)} on his screen`);
  }
  if (hostFirst < 0) problems.push("versus: the host's game never walked the steered foe");
  if (apart > LEAD.apart)
    problems.push(`versus: the steered foe stood ${(apart * 100).toFixed(0)} cm apart on the two screens`);
  if (jump > LEAD.jump)
    problems.push(`versus: the steered foe jumped ${(jump * 100).toFixed(0)} cm in a frame on its player's screen`);
  return problems;
}

/** The first move pressed until the host's game makes it (a foe busy with an action makes none). Returns the host's
 *  count of moves made then. */
async function pressUntilMade(pair, call) {
  let made = 0;
  for (let frames = 0; frames < MADE_FRAMES && !made; frames += 10) {
    await step(call, pair.guest, { step: 'press', move: 0 });
    await pair.run(10);
    made = (await step(call, pair.host, { step: 'seen' })).made;
  }
  return made;
}

/** The first move made, then pressed again within its cooldown: made once on the host's game, counted down on the
 *  guest's bar. With `canary`, the host forgets its cooldowns. Returns the problems. */
async function movesHeld(pair, call, lines, { canary, pictures }) {
  await step(call, pair.host, { step: 'watch' });
  if (canary) await step(call, pair.host, { step: 'forget', on: true });
  const first = await pressUntilMade(pair, call);
  if (!first) return [`versus: the first move pressed was never made in ${MADE_FRAMES} frames`];
  const counting = await untilGuest(pair, call, (seen) => seen.readyIn > 0, SETTLE_FRAMES, 5);
  const left = counting.seen.readyIn;
  const slot = counting.seen.slots[0];
  lines.push(`the first move made once; the guest's bar: ${left.toFixed(2)} s left, its slot `
    + `${slot?.cooling ? `cooling ("${slot.cd}")` : 'ready'}`);
  if (pictures) await picture(pair, call, lines, 'possessed');
  const problems = [];
  if (!counting.met) problems.push('versus: the guest\'s bar never heard the move\'s cooldown');
  if (counting.met && !slot?.cooling) problems.push('versus: the bar\'s first slot didn\'t show its cooldown');
  let presses = 0;
  for (; presses < AGAIN.presses; presses++) {
    const seen = await step(call, pair.guest, { step: 'seen' });
    if (seen.readyIn < WITHIN) break;
    await step(call, pair.guest, { step: 'press', move: 0 });
    await pair.run(AGAIN.apart);
  }
  await pair.run(AGAIN.apart);
  const made = (await step(call, pair.host, { step: 'seen' })).made;
  lines.push(`pressed again ${presses} times within its cooldown: the host made ${made - first} more`);
  if (!presses) problems.push('versus: the first move\'s cooldown ran out before it was pressed again');
  if (made > first) problems.push(`versus: the host's game ${COOLDOWN_CANARY} (${made - first} more)`);
  if (canary) await step(call, pair.host, { step: 'forget', on: false });
  return problems;
}

/** The guest lets go: free on both games, grey again. Returns the problems. */
async function letsGo(pair, call, lines, foe) {
  await step(call, pair.guest, { step: 'letGo' });
  const free = await untilGuest(pair, call, (seen) => seen.foe < 0 && !seen.possessed.length, STEP_FRAMES, 10);
  await pair.run(SETTLE_FRAMES);
  const [hostSeen, guestSeen] = await Promise.all(
    pair.pageParties().map(page => step(call, page, { step: 'seen' }))
  );
  lines.push(
    `the guest let go of the ${foe.name}: ${free.met ? 'free' : 'still playing it'}, the host's game ` +
      `${hostSeen.possessed.length ? 'still has it possessed' : 'has it free'}, the world ` +
      `${guestSeen.grey.toFixed(2)} grey`
  );
  const problems = [];
  if (!free.met) problems.push('versus: the guest let go and still played its foe');
  if (hostSeen.possessed.length)
    problems.push("versus: the host's game kept the foe possessed after it was let go");
  if (guestSeen.grey < GREY.full)
    problems.push(`versus: the free camera's world came back ${guestSeen.grey.toFixed(2)} grey`);
  return problems;
}

/** The host leaves the run: both games back in the village. Returns the problems. */
async function bothBack(pair, call, lines) {
  await call(pair.host, 'coopLeaveRun');
  const fallen = await waitFor(pair, (states) => states[0].summary, STEP_FRAMES);
  if (fallen.met) await call(pair.host, 'coopSummaryDone');
  const back = await waitFor(pair, (states) => states.every((state) => state.mode === 'menu'), STEP_FRAMES);
  const states = await pair.run(SETTLE_FRAMES);
  for (const [index, state] of states.entries()) {
    if (state.summary) await call(pair.pages[index], 'coopSummaryDone');
  }
  const seen = await step(call, pair.guest, { step: 'seen' });
  lines.push(`the host left the run: ${back.met ? 'both back in the village' : 'not every game back'}, `
    + `the guest's world ${seen.grey.toFixed(2)} grey, its bar ${seen.bar ? 'up' : 'down'}`);
  const problems = [];
  if (!back.met) problems.push('versus: the mob player stayed in the run its heroes had left');
  if (seen.grey > GREY.gone) problems.push(`versus: the village stayed ${seen.grey.toFixed(2)} grey after the run`);
  if (seen.bar) problems.push('versus: the mob player\'s bar stayed up in the village');
  return problems;
}

/**
 * A Versus run on a pair already in a Versus room (`tags` their name tags): the guest plays a foe, its moves held to
 * their cooldowns. Returns the problems (`canary`: the host's cooldowns forgotten, which must be caught).
 */
export async function versusRun(pair, call, lines, { tags, canary = false, pictures = false, dedicated = false }) {
  const problems = await intoTheRun(pair, call, lines);
  if (problems.length) return problems;
  if (pictures) await picture(pair, call, lines, 'free');
  const { foe, problems: taking } = await possessFoe(pair, call, lines, tags);
  problems.push(...taking);
  if (!foe) return problems;
  problems.push(...await looksAround(pair, call, lines));
  problems.push(...await steersAtOnce(pair, call, lines, foe, { canary }));
  if (dedicated) {
    // Only the server sees the attack itself. The player's bar has to receive its cooldown.
    await step(call, pair.guest, { step: 'press', move: 0 });
    const used = await untilGuest(pair, call, seen => seen.readyIn > 0, MADE_FRAMES, 5);
    if (!used.met) problems.push('versus: no cooldown reached the foe player from the server');
    problems.push(...await letsGo(pair, call, lines, foe));
    problems.push(...await bothBack(pair, call, lines));
    return problems;
  }
  problems.push(...await movesHeld(pair, call, lines, { canary, pictures }));
  problems.push(...await letsGo(pair, call, lines, foe));
  problems.push(...await waitsForFoe(pair, call, lines, { canary }));
  problems.push(...await sidesAndGhost(pair, call, lines, { tags, canary }));
  problems.push(...await bothBack(pair, call, lines));
  if (!canary) return problems;
  const caught = problems.some((problem) => problem.includes(COOLDOWN_CANARY));
  const late = problems.some((problem) => problem.includes(LEAD_CANARY));
  const unanswered = problems.some((problem) => problem.includes(WISH_CANARY));
  lines.push(`canary: the host's cooldowns forgotten ${caught ? 'caught' : 'missed'}, `
    + `the guest's foe led no more ${late ? 'caught' : 'missed'}, `
    + `its wish never answered ${unanswered ? 'caught' : 'missed'}`);
  const missed = [];
  if (!unanswered) missed.push('canary missed: a wish never answered went unseen');
  if (!caught) missed.push('canary missed: the host\'s cooldowns forgotten went unseen');
  if (!late) missed.push('canary missed: the guest\'s foe shown a round trip late went unseen');
  const planted = [COOLDOWN_CANARY, LEAD_CANARY, WISH_CANARY];
  const kept = problems.filter((problem) => !planted.some((canaryWords) => problem.includes(canaryWords)));
  return [...kept, ...missed];
}
