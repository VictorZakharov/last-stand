// `lab coop --scenarios turnabout --class warrior`: the guest, one Sword and an empty hand, turns a husk's back to him
// and cuts into it (page/coopTurnabout.ts, src/combat/skills/turnabout.ts). Both games must show his hand on it, its
// back to him and it stunned, and both must take off the same life, the cut into its back a stab's. Then a husk thrown
// aside, as a side Power Strike throws it, must fly and come down alike on both. `--canary`: the guest does nothing
// and nobody is thrown, which every check must fail.

/** the most frames for the husks to rise on both games */
const RISEN_MOST = 300;
/** the frames for his gear and his bar to be told */
const TOLD_FRAMES = 30;
/** the frames it's played for: the last cut's landing, and the link's delay */
const PLAYED = 330;
/** the frames before the hand goes out, and before the cut into its back: what's lost by then is the blow before */
const SEIZES_AT = 150;
const CUTS_AT = 196;
/** the frames a thrown husk is watched, up and down again */
const FLOWN_FRAMES = 90;
/** its back is to him within this (rad), his hand on it within this (m) */
const BACK_MOST = 0.6;
const HAND_MOST = 0.3;
/** a cut into its back takes at least so many times the first cut's: three, less the two's rolls */
const STAB_LEAST = 2;
/** a thrown one goes this far and high at the least, and comes down within this of where the other game has it (m) */
const FAR_LEAST = 1.5;
const UP_LEAST = 0.3;
const APART_MOST = 0.5;
const roles = ['the host', 'the guest'];

const least = (values) => values.reduce((low, value) => Math.min(low, value), Infinity);

/** When the husk was stunned, turned and held on a game: a line of a few of its frames, to tell what went wrong. */
function timelineOf(frames) {
  return frames.filter((seen) => seen.frame >= SEIZES_AT && seen.frame % 10 === 0).map((seen) => {
    const hand = seen.hand === null ? '' : ` hand ${(seen.hand * 100).toFixed(0)}${seen.holds ? ' holds' : ''}`;
    return `${seen.frame}: ${seen.off.toFixed(1)}${seen.dazed ? '*' : ''} ${seen.far.toFixed(1)} m${hand}`;
  }).join(', ');
}

/** What one game showed of the hold and the two cuts, as numbers. */
export function readTurnabout(frames) {
  const lifeAt = (frame) => frames.findLast((seen) => seen.frame <= frame)?.life ?? NaN;
  const stunned = frames.filter((seen) => seen.dazed && seen.frame > SEIZES_AT);
  const begins = frames[0]?.life ?? NaN;
  const ends = frames.at(-1)?.life ?? NaN;
  // (each blow is told late to the other game: read by the drops, whenever they came)
  const drops = [];
  frames.forEach((seen, index) => {
    const lost = index ? frames[index - 1].life - seen.life : 0;
    if (lost > 0.5) drops.push({ frame: seen.frame, lost });
  });
  return {
    hand: least(frames.flatMap((seen) => (seen.hand === null ? [] : [seen.hand]))),
    off: least(stunned.map((seen) => seen.off)),
    stunned: stunned.length,
    front: begins - lifeAt(SEIZES_AT),
    stab: Math.max(0, ...drops.filter((drop) => drop.frame > CUTS_AT).map((drop) => drop.lost)),
    lost: begins - ends,
    drops,
    told: timelineOf(frames),
  };
}

/** The problems of one game's reading. */
export function judgeTurnabout(role, read) {
  const problems = [];
  const fails = (what) => problems.push(`turnabout: on ${role}'s game ${what}`);
  if (!(read.hand <= HAND_MOST)) fails(`his hand was never on the husk (${read.hand.toFixed(2)} m off it)`);
  if (!read.stunned) fails('the husk was never stunned');
  if (!(read.off <= BACK_MOST)) fails(`its back was never to him (${read.off.toFixed(2)} rad off)`);
  if (!(read.front > 0)) fails('the first cut took nothing');
  if (!(read.stab >= STAB_LEAST * read.front)) {
    fails(`the cut into its back took ${read.stab.toFixed(0)}, the first ${read.front.toFixed(0)}`);
  }
  return problems;
}

async function throwAside(pair, call, lines, id, canary) {
  const seenNow = () => Promise.all(pair.pages.map((page) => call(page, 'coopTurnaboutThrown', { id })));
  const problems = [];
  const before = await seenNow();
  if (!canary) await call(pair.pages[1], 'coopTurnaboutThrow', { id });
  const up = [0, 0];
  const felled = [false, false];
  let now = before;
  for (let frames = 0; frames < FLOWN_FRAMES; frames += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    now = await seenNow();
    now.forEach((husk, index) => {
      up[index] = Math.max(up[index], husk?.up ?? 0);
      felled[index] ||= !!husk?.down;
    });
  }
  now.forEach((husk, index) => {
    const far = husk ? husk.x - before[index].x : 0;
    lines.push(`${roles[index]}'s game: thrown aside, the husk went ${far.toFixed(2)} m, `
      + `${up[index].toFixed(2)} m up, ${felled[index] ? 'and lay' : 'never lying'}`);
    if (far < FAR_LEAST || up[index] < UP_LEAST || !felled[index]) {
      problems.push(`turnabout: on ${roles[index]}'s game the husk was not thrown aside`);
    }
  });
  const apart = Math.hypot(now[0].x - now[1].x, now[0].z - now[1].z);
  lines.push(`it lies ${(apart * 100).toFixed(0)} cm apart on the two games`);
  if (apart > APART_MOST) problems.push(`turnabout: the thrown husk lies ${apart.toFixed(2)} m apart`);
  return problems;
}

/** Plays it on `pair` (its run started, in its countdown). Returns the problems, its lines added to `lines`. */
export async function turnaboutOnBothScreens(pair, call, lines, { canary }) {
  const [host, guest] = pair.pages;
  await call(host, 'coopTurnaboutArm', { guest: false });
  await call(guest, 'coopTurnaboutArm', { guest: true });
  await pair.run(TOLD_FRAMES);
  const ids = await call(host, 'coopTurnaboutHusks');
  const risen = () => Promise.all(pair.pages.map((page) => call(page, 'coopTurnaboutRisen', ids)));
  let up = await risen();
  for (let frames = 0; frames < RISEN_MOST && !up.every(Boolean); frames += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    up = await risen();
  }
  if (!up.every(Boolean)) return ['turnabout: the husks never rose on both games'];
  await Promise.all(pair.pages.map((page) => call(page, 'coopTurnaboutBegin',
    { husk: ids.fought, presses: !canary })));
  await pair.run(PLAYED);
  const read = (await Promise.all(pair.pages.map((page) => call(page, 'coopTurnaboutSeen')))).map(readTurnabout);
  const problems = read.flatMap((seen, index) => judgeTurnabout(roles[index], seen));
  read.forEach((seen, index) => {
    const drops = seen.drops.map((drop) => `${drop.lost.toFixed(0)} at ${drop.frame}`).join(', ');
    lines.push(`${roles[index]}'s game: his hand ${(seen.hand * 100).toFixed(0)} cm off its hold, `
      + `the husk stunned ${seen.stunned} frames, its back ${seen.off.toFixed(2)} rad off him; `
      + `the first cut ${seen.front.toFixed(0)}, into its back ${seen.stab.toFixed(0)}; all it lost: ${drops}`);
    lines.push(`  its back's angle (* stunned), how far off he is and his hand (cm) by frame: ${seen.told}`);
  });
  if (Math.abs(read[0].lost - read[1].lost) > 1) {
    problems.push(`turnabout: the husk lost ${read[0].lost.toFixed(0)} on the host's game, `
      + `${read[1].lost.toFixed(0)} on the guest's`);
  }
  problems.push(...await throwAside(pair, call, lines, ids.thrown, canary));
  if (!canary) return problems;
  // (each game's hand, stun, back, cuts and throw)
  const wanted = ['never on the husk', 'never stunned', 'never to him', 'first cut took nothing', 'not thrown aside'];
  const missed = roles.flatMap((role) => wanted
    .filter((what) => !problems.some((problem) => problem.includes(role) && problem.includes(what)))
    .map((what) => `canary missed: on ${role}'s game "${what}" went unseen`));
  lines.push(`canary: a guest who does nothing ${missed.length ? 'went unseen' : 'caught'}`);
  return missed;
}
