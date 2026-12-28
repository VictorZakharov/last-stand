// How a partner drawing a chess chair out, as his copy shows him on the other game, compares with himself on his own
// (`lab coop --scenarios chess-chair`): the two pages' logs, frame for frame, his copy's running behind by the link.

/** the most his copy may run behind him (frames) */
const LAG_MOST = 90;
/** a chair is drawn out once it's this far from its place (m) */
export const OUT = 0.005;
/** how far his copy's chair may be from his own's at one moment, how far his hands and his body may be off where his
 * own game has them (m), and how much more than his own's a frame may move the chair (times, and m over it): shown at
 * each report as it came, 20 a second, the chair would go 8 cm at a step. A part of him may go into the chair
 * `deeper` (m) than it does on his own game, whose motion `lab sit` holds; and a hand or a foot of his copy may leave
 * its path for a single frame by `flash` (m): a foot set down reads up to 8 cm on either game, an old pose shown 27
 * to 51; and his head may go up or down in a frame `hop` (m) more than his own does then. His hand's glow may go
 * out or come back `lit` frames apart in all */
export const MOST = {
  chair: 0.03, hands: 0.06, body: 0.05, times: 1.5, over: 0.004, deeper: 0.01, flash: 0.12, hop: 0.02, lit: 8,
};
/** how far he must have drawn the chair out on his own game, and for how many frames his hands must have held it as it
 *  moved, for a reading to mean anything (m, frames) */
const DRAWN_LEAST = 0.3;
const HELD_LEAST = 20;
/** he has set off once he's this far from where he stood, and stands once he goes no further in a frame (m) */
const SETS_OFF = 0.01;
const STANDS = 0.0005;
/** how long his copy's last step up to it takes to come down after his own's (frames) */
const SETTLES = 20;
/** a hand holds the chair where the chair goes `moves` or more in a frame and his wrist slips along it `slips` at most
 *  (m) */
const HOLDS = { moves: 0.002, slips: 0.0015 };

const apart = (a, b) => Math.hypot(...a.map((value, index) => value - b[index]));
const cm = (metres) => (metres * 100).toFixed(1);
/** How far `one` way faces from `other` (rad in, degrees out). */
const degreesOff = (one, other) => Math.abs(Math.atan2(Math.sin(one - other), Math.cos(one - other))) * 180 / Math.PI;

/** How many frames `shown` (his copy's log) runs behind `own`: where the two went the same way nearest. */
export function lagOf(own, shown) {
  let best = 0;
  let least = Infinity;
  for (let lag = 0; lag <= Math.min(LAG_MOST, own.length - 1); lag++) {
    const pairs = Math.min(own.length, shown.length - lag);
    if (pairs < own.length / 2) break;
    let off = 0;
    for (let frame = 0; frame < pairs; frame++) off += apart(own[frame].at, shown[frame + lag].at);
    if (off / pairs < least) {
      least = off / pairs;
      best = lag;
    }
  }
  return best;
}

/** The most the chair moved from one frame of `log` to the next (m). */
function mostStep(log) {
  const steps = log.slice(1).map((frame, index) => Math.abs(frame.drawn - log[index].drawn));
  return Math.max(0, ...steps);
}

/** Whether his hand `side` (0 left, 1 right) holds the chair at frame `index` of `log`: it goes as the chair does. */
function holds(log, index, side) {
  const [now, last] = [log[index], log[index - 1]];
  if (!last || Math.abs(now.drawn - last.drawn) < HOLDS.moves) return false;
  return apart(now.wrists[side], last.wrists[side]) < HOLDS.slips;
}

/** How far `limb` leaves its path at frame `index` of `log` for that frame alone (m): none however fast it goes on. */
function strays(log, index, limb) {
  const [last, now, next] = [index - 1, index, index + 1].map((at) => limb(log[at]));
  return (apart(last, now) + apart(now, next) - apart(last, next)) / 2;
}

/** The frame from which he's on his way. */
const setsOff = (log) => Math.max(1, log.findIndex(({ at }) => apart(at, log[0].at) > SETS_OFF));

/** The frame at which he has walked up to the chair and stands. */
function arrives(log) {
  const from = setsOff(log);
  const stands = log.findIndex((frame, index) => index > from && apart(frame.at, log[index - 1].at) < STANDS);
  return stands < 0 ? from : stands;
}

/** The most his copy's head goes up or down in a frame past what his own does then (m), and which frame: his body
 * hopping 3 cm as the page took him from the worker, which no hand or foot on the chair or the floor said. From when
 * he stands at the chair: each game walks him there by a cycle of its own. His own's is taken from the frame before to
 * the frame after: the link's delay is no whole number of frames, and as he bends into his first step, 2.7 cm a frame,
 * his copy bending a frame later read as a hop of 2.5. */
function hopOf(own, shown, lag) {
  let worst = { off: 0, frame: 0 };
  const rise = (log, index) => log[index].head - log[index - 1].head;
  for (let index = arrives(own) + SETTLES; index < own.length - 1 && shown[index + lag]; index++) {
    const his = [index - 1, index, index + 1].map((at) => rise(own, at));
    const copys = rise(shown, index + lag);
    const off = Math.max(copys - Math.max(...his), Math.min(...his) - copys, 0);
    if (off > worst.off) worst = { off, frame: index + lag };
  }
  return worst;
}

/** The furthest a hand or a foot of his leaves its path for one frame of `log`, and which frame: an old pose shown
 * for a frame, too short for any other reading. From when he sets off: before it his copy's first pose may be one
 * asked for before the workers were waited for each frame (`stepPosed`). */
function flashOf(log) {
  let worst = { off: 0, frame: 0 };
  for (let index = setsOff(log); index < log.length - 1; index++) {
    for (const part of ['wrists', 'ankles']) {
      for (const side of [0, 1]) {
        const off = strays(log, index, (frame) => frame[part][side]);
        if (off > worst.off) worst = { off, frame: index };
      }
    }
  }
  return worst;
}

/** How far his copy's hands are off where he has them on the chair at most (m), and for how many frames he held it. */
function handsOffChair(own, shown, lag) {
  let off = 0;
  let held = 0;
  for (let index = 1; index < own.length && shown[index + lag]; index++) {
    for (const side of [0, 1]) {
      if (!holds(own, index, side)) continue;
      held++;
      off = Math.max(off, apart(own[index].wrists[side], shown[index + lag].wrists[side]));
    }
  }
  return { off, held };
}

/**
 * His copy's sit judged against his own: `lines` said, `problems` found.
 *
 * @param own his own game's log of the chair and himself
 * @param shown the other game's log of the same chair and his copy
 * @param frameMs how long a frame is
 */
export function judgeChair(own, shown, frameMs) {
  const problems = [];
  const lag = lagOf(own, shown);
  const pairs = own.map((frame, index) => [frame, shown[index + lag]]).filter(([, copy]) => copy);
  const most = (read, where = () => true) => (
    Math.max(0, ...pairs.filter(([frame]) => where(frame)).map(([frame, copy]) => read(frame, copy))));
  const isOut = (frame) => frame.drawn > OUT;
  const drawn = [own, shown].map((log) => Math.max(...log.map((frame) => frame.drawn)));
  const chairOff = most((frame, copy) => Math.abs(frame.drawn - copy.drawn));
  const hands = handsOffChair(own, shown, lag);
  const footOff = (frame, copy) => Math.max(...frame.ankles.map((ankle, side) => apart(ankle, copy.ankles[side])));
  const feetOff = most(footOff, isOut);
  const bodyOff = most((frame, copy) => apart(frame.at, copy.at), isOut);
  const turnedOff = most((frame, copy) => degreesOff(frame.facing, copy.facing), isOut);
  const [ownStep, shownStep] = [mostStep(own), mostStep(shown)];
  const [ownFlash, shownFlash] = [flashOf(own), flashOf(shown)];
  const hop = hopOf(own, shown, lag);
  const litApart = pairs.filter(([frame, copy]) => frame.lit !== copy.lit).length;
  const free = pairs.filter(([frame, copy]) => isOut(frame) && !copy.taken).length;
  const lines = [
    `the chair drawn out ${cm(drawn[0])} cm on his own game, ${cm(drawn[1])} on his partner's, `
      + `${Math.round(lag * frameMs)} ms later`,
    `  his partner's chair off his own's by ${cm(chairOff)} cm at most, moved ${cm(shownStep)} cm in a frame at most `
      + `(his own ${cm(ownStep)})`,
    `  his copy's hands off his own on it by ${cm(hands.off)} cm at most as it moves (${hands.held} frames held); `
      + `while it's out, his place by ${cm(bodyOff)}, his feet ${cm(feetOff)}, his facing `
      + `by ${turnedOff.toFixed(0)} degrees`,
    `  a hand or foot of his copy's off its path for a single frame by ${cm(shownFlash.off)} cm at most (frame `
      + `${shownFlash.frame}; his own ${cm(ownFlash.off)})`,
    `  his head up or down in a frame by ${cm(hop.off)} cm at most more than his own (frame ${hop.frame})`,
    `  free for his partner to sit on for ${free} of the ${own.filter(isOut).length} frames it was out`,
    `  his hand glowing on one screen alone for ${litApart} frames`,
  ];
  if (drawn[0] < DRAWN_LEAST) problems.push(`he never drew the chair out on his own game (${cm(drawn[0])} cm)`);
  if (hands.held < HELD_LEAST) {
    problems.push(`his hands held the chair for ${hands.held} frames alone on his own game`);
  }
  if (chairOff > MOST.chair) problems.push(`the partner's chair was ${cm(chairOff)} cm off where he had drawn it`);
  if (shownStep > ownStep * MOST.times + MOST.over) {
    problems.push(`the partner's chair went ${cm(shownStep)} cm in a frame`);
  }
  if (hands.off > MOST.hands) {
    problems.push(`his copy's hands were ${cm(hands.off)} cm off where he had them on the chair`);
  }
  if (bodyOff > MOST.body) problems.push(`his copy stood ${cm(bodyOff)} cm off where he did`);
  if (shownFlash.off > MOST.flash) {
    const off = `${cm(shownFlash.off)} cm off for a frame`;
    problems.push(`his copy flashed into another pose at frame ${shownFlash.frame}, ${off}`);
  }
  if (hop.off > MOST.hop) problems.push(`his copy hopped ${cm(hop.off)} cm in a frame at frame ${hop.frame}`);
  if (litApart > MOST.lit) problems.push(`his hand glowed on one screen alone for ${litApart} frames`);
  if (free) problems.push(`the chair he was drawing was free for his partner to sit on for ${free} frames`);
  if (shown.at(-1).drawn !== 0) problems.push(`the partner's chair was left ${cm(shown.at(-1).drawn)} cm out`);
  return { lines, problems, lag };
}

/** What of his copy went into the chair too deep and deeper than on his own game, as problems: `own` and `shown` what
 *  went too deep on each (`InChair.tooDeep`). */
export function deeperThanHis(own, shown) {
  return shown.flatMap(({ part, into, depth, at, frames }) => {
    const his = own.find((each) => each.part === part && each.into === into)?.depth ?? 0;
    if (depth <= his + MOST.deeper) return [];
    return [`his copy went ${part} ${cm(depth)} cm into ${into} (${at}), on ${frames} frames (his own ${cm(his)})`];
  });
}

/** How many frames both games' own heroes moved the one chair at once. */
export function bothMoved(one, other) {
  return one.filter((frame, index) => frame.own && other[index]?.own).length;
}
