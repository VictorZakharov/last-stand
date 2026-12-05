// `lab coop --scenarios helpers --party 3` (or 4): partners raising a downed hero together, and a hero raising the
// partner he pointed at (page/coopHelpers.ts; #1033 and its review: "should only raise where you're pointing at... it
// should be possible to move view away from helped partner, while raise key is held"). The party's wave is cleared to
// the choice. Two helpers: the guest falls, the third holds the revive key at him and then the host too, and the
// host's game must raise him twice as fast with two as with one; in a party of four the fourth joins them, and three
// raise him three times as fast (a raise's speed is its helpers' count, game/run.ts). The one pointed at: the guest
// and the third fall a few steps apart, both in the host's reach; the host holds the key aimed at the guest and,
// still holding it, turns his view to the third (his aim along it): the guest alone must rise, raised all along, the
// third never. Let go and pressed again at the third, the third rises. Before the review one helper raised every
// partner in his reach.
// `--canary` takes the lock out (the host raises whoever he aims at, frame by frame), which must be caught.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { STEP_FRAMES, leaveForLobby, toTheChoice } from './coopChoiceKit.mjs';
import { OUT } from './paths.mjs';

/** where `--pictures` puts the screens */
const PICTURES = join(OUT, 'coop');

/** the pages of the host, the guest, the third and the fourth (a party of four), as the pair has them */
const GUEST = 1;
const THIRD = 2;
const FOURTH = 3;
/** each page's slot in the party, by its page (`helpersRaise` asks them): in a party of four the third page joined
 *  in slot 3 and the fourth in slot 2, and the raises, logged by slot, were read as the wrong hero's */
let slots = [0, 1, 2, 3];
/** The slot of the hero on page `page`. */
const slotOf = (page) => slots[page];
/** where the downed partners lie, from the host's spot (m: each within his reach, 2 m off and 69 degrees apart
 *  from him, 2.2 m from each other: spread so each body shows apart in the pictures) */
const GUEST_FROM_HOST = [-1.1, 1.6];
const THIRD_FROM_HOST = [1.1, 1.6];
/** where the fourth stands, from the host's spot (m): 1.5 m from the guest, in reach of him (`COOP.reviveRange`,
 *  2.4 m), and clear of the host's aim at the third */
const FOURTH_FROM_HOST = [-2.2, 2.6];
/** the frames the third raises the guest alone before the host joins him (about a third of a raise by one) */
const ALONE_FRAMES = 60;
/** in a party of four, as many: half as long, so the raise isn't over before the fourth's word comes (the link's
 *  delay, some 25 frames: left at 60, the guest was up before the host counted three) */
const ALONE_OF_FOUR = 30;
/** the frames the host is given to turn his view to a spot (the lab's turn takes a frame or two) */
const POINT_FRAMES = 20;
/** the frames two raise the guest before the picture of it */
const SHOT_FRAMES = 20;
/** the frames the host raises the guest before he turns his aim to the third */
const BEFORE_TURN = 40;
/** the frames given to a raise (one helper's 2.3 s, and the link's delay) */
const RAISE_FRAMES = 300;
/** the frames after a raise before the raised hero can be felled again (`COOP.reviveGuard`, 1.5 s) */
const GUARD_FRAMES = 150;
/** how far a raise's speed may be from its helpers' share of one helper's time (a share of it) */
const RATE_SLACK = 0.1;

/** `at` moved by `by` (x, z). */
const offset = (at, by) => [at[0] + by[0], at[1] + by[1]];

/**
 * Steps every page a turn at a time until `done` holds of the host's raises (the frames logged so far), at most
 * `limit` frames. Returns the frames logged and whether it came.
 */
async function untilRaises(pair, call, done, limit) {
  const frames = [];
  for (let stepped = 0; stepped < limit; stepped += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    frames.push(...await call(pair.host, 'coopRaiseLog'));
    if (done(frames)) return { frames, met: true };
  }
  return { frames, met: false };
}

/** The raise of `slot` in a frame, or null where he's not down. */
const downIn = (frame, slot) => frame.down.find((down) => down.slot === slot) ?? null;

/** Whether `slot` is down in the last frame logged. */
const lastDown = (frames, slot) => frames.length > 0 && downIn(frames[frames.length - 1], slot) !== null;

/**
 * A raise's speed with each count of helpers (a share of a whole raise a second), from the frames where the count
 * held from one frame to the next.
 */
function speedsOf(frames, slot) {
  const sums = new Map();
  for (let index = 1; index < frames.length; index++) {
    const before = downIn(frames[index - 1], slot);
    const after = downIn(frames[index], slot);
    const seconds = frames[index].time - frames[index - 1].time;
    if (!before || !after || before.helpers !== after.helpers || before.helpers === 0 || seconds <= 0) continue;
    const sum = sums.get(before.helpers) ?? { raised: 0, seconds: 0 };
    sum.raised += after.revive - before.revive;
    sum.seconds += seconds;
    sums.set(before.helpers, sum);
  }
  return new Map([...sums].map(([helpers, sum]) => [helpers, sum.raised / sum.seconds]));
}

/** The slots the host raised in turn over the frames (none: -1), each once as it began. */
function raisedInTurn(frames) {
  const turns = [];
  for (const frame of frames) if (turns[turns.length - 1] !== frame.raising) turns.push(frame.raising);
  return turns;
}

/** The most `slot` was raised over the frames (0: never). */
const mostRaised = (frames, slot) => Math.max(0, ...frames.map((frame) => downIn(frame, slot)?.revive ?? 0));

/** the party's places, as the pictures' names say them */
const ROLES = ['host', 'guest', 'third', 'fourth'];

/**
 * With `--pictures`, the screens of the pages at `slots` as each game draws them now, into
 * `out/coop/helpers-<moment>-<role>-<side>.png` (`side`: this tree's, or the other commit's of an A/B).
 */
async function snap(pair, call, lines, shots, moment, shown) {
  if (!shots.pictures) return;
  mkdirSync(PICTURES, { recursive: true });
  const pages = shown.map((index) => pair.pages[index]);
  await Promise.all(pages.map((page) => call(page, 'coopHelperCloseIn')));
  await Promise.all(pages.map((page) => call(page, 'coopDrawing', { on: true })));
  await pair.run(1);
  for (const index of shown) {
    const file = join(PICTURES, `helpers-${moment}-${ROLES[index]}-${shots.side}.png`);
    await pair.pages[index].screenshot({ path: file });
  }
  await Promise.all(pages.map((page) => call(page, 'coopDrawing', { on: false })));
  lines.push(`pictured ${moment}: ${shown.map((index) => ROLES[index]).join(', ')}'s screens`);
}

/** Each page's hero stood at its spot, and every game shown it. */
async function standApart(pair, call, spots) {
  for (const [index, at] of spots.entries()) await call(pair.pages[index], 'coopHelperStand', { at });
  await pair.run(pair.turnFrames * 3);
}

/** Whether every game of the party shows the heroes in `felled` (slots) down. */
async function everyGameShowsDown(pair, call, felled) {
  const seen = await Promise.all(pair.pages.map((page) => call(page, 'coopHelperShowsDown', { slots: felled })));
  return seen.every(Boolean);
}

/**
 * The heroes of `pages` felled, and every game shown each down: the host's, and the others', each told by the host (in
 * a party of four the fourth's game showed the guest down some 30 frames after the host's, and held the key at a hero
 * standing as it had him). Returns a problem, or null.
 */
async function fell(pair, call, pages) {
  for (const page of pages) await call(pair.pages[page], 'coopFall');
  const felled = pages.map(slotOf);
  const allDown = (frames) => felled.every((slot) => lastDown(frames, slot));
  const seen = await untilRaises(pair, call, allDown, STEP_FRAMES);
  if (!seen.met) return `helpers: the host never showed slots ${felled.join(', ')} down`;
  for (let stepped = 0; stepped < STEP_FRAMES; stepped += pair.turnFrames) {
    if (await everyGameShowsDown(pair, call, felled)) return null;
    await untilRaises(pair, call, () => false, pair.turnFrames);
  }
  return `helpers: a partner's game never showed slots ${felled.join(', ')} down`;
}

/** How far `many` helpers' speed is from `many` times one's (`one`, `speeds` by count), and its words. */
function rateOf(speeds, many, one) {
  const speed = speeds.get(many) ?? 0;
  const times = one > 0 ? speed / one : 0;
  return { speed, times, off: one > 0 && Math.abs(times - many) > many * RATE_SLACK };
}

/** The guest raised by the third and then the host too: twice as fast with two; in a party of four, the fourth
 *  pressing as the host does (his game's word comes the link's delay later, the host's own at once), three times as
 *  fast with three. Returns the problems. */
async function twoRaiseFaster(pair, call, lines, { spots, reviveTime, shots }) {
  const four = pair.pages.length > FOURTH;
  const fallen = await fell(pair, call, [GUEST]);
  if (fallen) return [fallen];
  await call(pair.pages[THIRD], 'coopHelperHold', { at: spots[GUEST] });
  const alone = await untilRaises(pair, call, () => false, four ? ALONE_OF_FOUR : ALONE_FRAMES);
  const joining = four ? [0, FOURTH] : [0];
  for (const page of joining) await call(pair.pages[page], 'coopHelperHold', { at: spots[GUEST] });
  const joined = await untilRaises(pair, call, () => false, SHOT_FRAMES);
  await snap(pair, call, lines, shots, four ? 'three-raising' : 'two-raising', [0, GUEST, THIRD]);
  const guestUp = (frames) => !lastDown(frames, slotOf(GUEST));
  const together = await untilRaises(pair, call, guestUp, RAISE_FRAMES);
  for (const page of [THIRD, ...joining]) await call(pair.pages[page], 'coopHelperHold', { at: null });
  if (!together.met) return ['helpers: the third and the host held the key at the guest, and he was never raised'];
  const frames = [...alone.frames, ...joined.frames, ...together.frames];
  const speeds = speedsOf(frames, slotOf(GUEST));
  const one = speeds.get(1) ?? 0;
  const two = rateOf(speeds, 2, one);
  const three = rateOf(speeds, 3, one);
  const many = four ? `, ${(three.speed * reviveTime).toFixed(2)} by three (${three.times.toFixed(2)} times)` : '';
  lines.push(`${four ? 'three' : 'two'} helpers: raised ${(one * reviveTime).toFixed(2)} of a raise each `
    + `${reviveTime} s by one, ${(two.speed * reviveTime).toFixed(2)} by two (${two.times.toFixed(2)} times as fast)`
    + many);
  const problems = [];
  const oneOff = Math.abs(one * reviveTime - 1) > RATE_SLACK;
  if (!one) problems.push('helpers: the host never counted the third alone raising the guest');
  else if (oneOff) problems.push('helpers: one helper raised at another speed');
  if (!two.speed) problems.push('helpers: the host never counted two raising the guest');
  else if (two.off) problems.push('helpers: two raised no twice as fast as one');
  if (four && !three.speed) problems.push('helpers: the host never counted three raising the guest');
  else if (four && three.off) problems.push('helpers: three raised no three times as fast as one');
  return problems;
}

/** the outline round a downed hero (`DOWN_OUTLINE` in src/ui/coop.ts) */
const DOWN_RED = 0xff3030;

/**
 * With the guest and the third down, each game's outline goes round a downed hero, in red: the host's (a partner
 * down) and the guest's own (himself, or the third). Returns the problems.
 */
async function outlinedDown(pair, call, lines) {
  const problems = [];
  const said = [];
  for (const slot of [0, GUEST]) {
    const seen = await call(pair.pages[slot], 'coopOutlinedDown');
    const downed = seen.slots.some((outlined) => outlined === slotOf(GUEST) || outlined === slotOf(THIRD));
    const red = seen.color === DOWN_RED;
    said.push(`${ROLES[slot]}'s outlines slots ${seen.slots.join(', ') || 'none'} ${red ? 'red' : 'not red'}`);
    if (!downed || !red) problems.push(`helpers: the ${ROLES[slot]}'s game outlined no downed hero in red`);
  }
  lines.push(`down outlined: ${said.join('; ')}`);
  return problems;
}

/** Where the host aims (x, z): nearer the way to `spot` than to `other`, from his own spot. */
async function aimsAt(pair, call, { from, spot, other }) {
  const aim = await call(pair.host, 'coopHelperAim');
  const way = (to) => Math.atan2(to[0] - from[0], to[1] - from[1]);
  const off = (to) => Math.abs(Math.atan2(Math.sin(way(aim) - way(to)), Math.cos(way(aim) - way(to))));
  return off(spot) < off(other);
}

/** The host points at `slot`'s spot without pressing, his view settled on it. */
async function pointAt(pair, call, spots, slot) {
  await call(pair.host, 'coopHelperHold', { at: spots[slot], press: false });
  await untilRaises(pair, call, () => false, POINT_FRAMES);
}

/** Whether every frame from the first the host raised anyone has him raising `slot` (and any did). */
const lockedOn = (frames, slot) => {
  const raising = frames.map((frame) => frame.raising).filter((raised) => raised >= 0);
  return raising.length > 0 && raising.every((raised) => raised === slot);
};

/**
 * The host points at the guest and holds the key, then turns his view to the third, still holding: the guest alone
 * must rise, the third never raised. Returns the problems.
 */
async function raisesThePointed(pair, call, lines, { spots, canary, shots }) {
  const fallen = await fell(pair, call, [GUEST, THIRD]);
  if (fallen) return [fallen];
  const outlines = await outlinedDown(pair, call, lines);
  await pointAt(pair, call, spots, GUEST);
  const atGuest = await aimsAt(pair, call, { from: spots[0], spot: spots[GUEST], other: spots[THIRD] });
  if (canary) await call(pair.host, 'coopForgetRaised', { on: true });
  await call(pair.host, 'coopHelperHold', { at: spots[GUEST] });
  const pressed = await untilRaises(pair, call, () => false, BEFORE_TURN);
  await call(pair.host, 'coopHelperHold', { at: spots[THIRD] });
  const turning = await untilRaises(pair, call, () => false, POINT_FRAMES);
  const atThird = await aimsAt(pair, call, { from: spots[0], spot: spots[THIRD], other: spots[GUEST] });
  await snap(pair, call, lines, shots, 'turned-away', [0, GUEST, THIRD]);
  const after = await untilRaises(pair, call, (frames) => !lastDown(frames, slotOf(GUEST)), RAISE_FRAMES);
  await snap(pair, call, lines, shots, 'first-up', [0, THIRD]);
  if (canary) await call(pair.host, 'coopForgetRaised', { on: false });
  await call(pair.host, 'coopHelperHold', { at: null });
  const frames = [...pressed.frames, ...turning.frames, ...after.frames];
  const third = mostRaised(frames, slotOf(THIRD));
  const locked = lockedOn(frames, slotOf(GUEST));
  lines.push(`the one pointed at: aimed at the guest ${atGuest} as he pressed, at the third ${atThird} as he held on; `
    + `raised slots ${raisedInTurn(frames).join(' then ')}; `
    + `the guest raised ${after.met}, the third ${third.toFixed(2)}`);
  const problems = [...outlines];
  if (!atGuest) problems.push('helpers: the host\'s view never came to the guest before he pressed');
  if (!atThird) problems.push('helpers: the host\'s view never turned to the third as he held the key');
  if (!locked) problems.push('helpers: the host didn\'t keep raising the guest he pointed at as he pressed');
  if (!after.met) problems.push('helpers: the host held the key at the guest, turned, and the guest never rose');
  if (third > 0) problems.push('helpers: the host raised the third, whom he didn\'t point at as he pressed');
  return problems;
}

/** Let go and pressed again pointed at the third, the host raises him. Returns the problems. */
async function raisesTheNext(pair, call, lines, { spots }) {
  await pointAt(pair, call, spots, THIRD);
  await call(pair.host, 'coopHelperHold', { at: spots[THIRD] });
  const raised = await untilRaises(pair, call, (frames) => !lastDown(frames, slotOf(THIRD)), RAISE_FRAMES);
  await call(pair.host, 'coopHelperHold', { at: null });
  lines.push(`pressed again at the third: raised ${raised.met}`);
  return raised.met ? [] : ['helpers: let go and pressed again at the third, the host never raised him'];
}

/**
 * Plays it on `pair` (its run started, a party of three). Returns the problems, its lines added to `lines`; leaves
 * every game in the lobby.
 */
export async function helpersRaise(pair, call, lines, { canary, pictures = false, side = 'this' }) {
  const shots = { pictures, side };
  const choice = await toTheChoice(pair, call, 'helpers');
  if (choice) return [choice];
  const host = await call(pair.host, 'coopHelperAt');
  const spots = [host, offset(host, GUEST_FROM_HOST), offset(host, THIRD_FROM_HOST), offset(host, FOURTH_FROM_HOST)];
  spots.length = pair.pages.length;
  slots = await Promise.all(pair.pages.map((page) => call(page, 'coopHelperSlot')));
  await standApart(pair, call, spots);
  const reviveTime = await call(pair.host, 'coopRaiseWatch', { on: true });
  const problems = canary ? [] : await twoRaiseFaster(pair, call, lines, { spots, reviveTime, shots });
  if (!canary) await pair.run(GUARD_FRAMES);
  const pointed = await raisesThePointed(pair, call, lines, { spots, canary, shots });
  if (!canary) problems.push(...pointed, ...await raisesTheNext(pair, call, lines, { spots }));
  await call(pair.host, 'coopRaiseWatch', { on: false });
  await leaveForLobby(pair, call);
  if (!canary) return problems;
  const caught = pointed.some((problem) => problem.includes('didn\'t point at'));
  lines.push(`canary: the host's lock taken out ${caught ? 'caught' : 'went unseen'}`);
  return caught ? [] : ['canary missed: the host\'s lock taken out went unseen'];
}
