// `lab coop --scenarios marks`: a skill's mark on the ground on both screens (page/coopMarks.ts; issue #1176: "co-op
// shows it on both screens"). In the run's countdown the guest casts Glacial Nova, and each game must lay its frost
// mark where it shows the guest: his own game where he stands, the host's where its copy of him stands. `--canary`
// lays every mark of the host's game 2 m east, which must be read there.

/** how far a mark's middle may lie from where its game shows the caster (m: the copy's place trails his a little) */
const OFF_MOST = 0.5;
/** the canary's shift (m), and the least of it that must be read */
const CANARY_SHIFT = 2;
const CANARY_READ = 1.5;
/** the frames the key is held, and the most each game may take to lay its mark */
const PRESS_FRAMES = 2;
const LAID_MOST = 180;

/** The distance between two places on the ground. */
const apart = (one, other) => Math.hypot(one.x - other.x, one.z - other.z);

/** Steps the pair until every page has a mark more than it had in `before`, at most `LAID_MOST` frames; returns
 *  what each shows then. */
async function untilLaid(pair, call, before) {
  let seen = before;
  for (let frames = 0; frames < LAID_MOST; frames += pair.turnFrames) {
    if (seen.every((now, index) => now.marks.length > before[index].marks.length)) return seen;
    await pair.run(pair.turnFrames);
    seen = await Promise.all(pair.pages.map((page, index) => call(page, 'coopMarksSeen', { guestIsMe: index === 1 })));
  }
  return seen;
}

/**
 * Plays it on `pair` (its run started, in its countdown). Returns the problems, its lines added to `lines`.
 */
export async function marksOnBothScreens(pair, call, lines, { canary }) {
  const [host, guest] = pair.pages;
  const roles = ['the host', 'the guest'];
  await call(host, 'coopMarksReady', { shift: canary ? CANARY_SHIFT : 0 });
  const { key } = await call(guest, 'coopMarksReady', { shift: 0 });
  const seen = () =>
    Promise.all(pair.pages.map((page, index) => call(page, 'coopMarksSeen', { guestIsMe: index === 1 })));
  const before = await seen();
  await call(guest, 'coopHold', { frame: { keys: [key] } });
  await pair.run(PRESS_FRAMES);
  await call(guest, 'coopHold', { frame: null });
  const after = await untilLaid(pair, call, before);
  await call(host, 'coopMarksReady', { shift: 0 });
  const problems = [];
  let canaryRead = null;
  for (const [index, now] of after.entries()) {
    const role = roles[index];
    if (now.marks.length <= before[index].marks.length || !now.guest) {
      problems.push(`marks: ${role}'s game laid no mark for the guest's Nova`);
      continue;
    }
    const mark = now.marks[now.marks.length - 1];
    const off = apart(mark, now.guest);
    const east = mark.x - now.guest.x;
    lines.push(
      `${role}'s game: the guest's frost ${off.toFixed(2)} m from where it shows him (${east.toFixed(2)} m east)`
    );
    if (canary && index === 0) {
      canaryRead = east;
      continue;
    }
    if (off > OFF_MOST) problems.push(`marks: ${role}'s game laid the guest's frost ${off.toFixed(2)} m off him`);
  }
  if (!canary) return problems;
  const caught = canaryRead !== null && canaryRead >= CANARY_READ;
  lines.push(`canary: the host's marks laid ${CANARY_SHIFT} m east ${caught ? 'caught' : 'went unseen'}`);
  if (!caught) problems.push(`canary missed: the host's marks laid ${CANARY_SHIFT} m east went unseen`);
  return problems;
}
