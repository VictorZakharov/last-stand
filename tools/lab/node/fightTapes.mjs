// The AI heroes' fights frame by frame (`FightTape` in page/fightTape.ts), laid beside another playing of them: the
// run before's (`lab aiheroes --tape`), or the same fights played again, each after another (`--twice`). Said: the
// first prop that stood otherwise as they began, the first frame the two part at, what moved there, and what drew
// random numbers in one and not in the other. One tree must fight the same fight every time, so the frame they part
// at is where something read the browser's own time, how old the page is, or what a worker or a pipeline had ready.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { frameOf } from './randoms.mjs';

/** the form a kept tape is written in: one in another form (an older lab's) is written over, never read */
const FORM = 3;

/** what each number of a row is, before the foes' (`TapeKeeper.frame` in page/fightTape.ts) */
const HERO = ['the game\'s time', 'the hero\'s x', 'the hero\'s z', 'his Energy', 'his cast'];
/** what each number of a foe's three is */
const FOE = ['x', 'z', 'life'];

/** What a row's number `index` is, in words. */
export function columnName(index) {
  if (index < HERO.length) return HERO[index];
  const at = index - HERO.length;
  return `foe ${Math.floor(at / FOE.length) + 1}'s ${FOE[at % FOE.length]}`;
}

/** Where two tapes of one fight part: `{ frame, moved }`, `moved` each number that differs in that frame, or null. */
export function partingOf(mine, other) {
  const frames = Math.min(mine.rows.length, other.rows.length);
  for (let frame = 0; frame < frames; frame++) {
    const moved = mine.rows[frame].flatMap((value, index) => {
      const was = other.rows[frame][index];
      return value === was ? [] : [`${columnName(index)} ${value} against ${was}`];
    });
    if (moved.length) return { frame, moved };
  }
  return mine.rows.length === other.rows.length ? null : { frame: frames, moved: ['one ended'] };
}

/** The first prop that stood otherwise as two tapes of a fight began, in words, or null. */
export function propsPartingOf(mine, other) {
  const [here, there] = [mine.props ?? [], other.props ?? []];
  const most = Math.max(here.length, there.length);
  for (let at = 0; at < most; at++) {
    if (here[at] !== there[at]) return `${here[at] ?? 'none'} against ${there[at] ?? 'none'}`;
  }
  return null;
}

/** A stack's functions and the file and line of each as the browser ran it, the inner first. */
function callersSaid(callers) {
  const said = callers.split('\n').map(frameOf).filter(Boolean).map((frame) => {
    const file = frame.url.replace(/[?#].*$/, '').split('/').pop();
    return `${frame.name} ${file}:${frame.line + 1}`;
  });
  return said.join(' < ');
}

/** Who made the `at`th draw of a frame of `tape`, as said. */
function drawerOf(tape, frame, at) {
  const { by } = tape.draws[frame];
  return at < by.length ? callersSaid(tape.callers[by[at]]) : 'none';
}

/** The first frame two tapes of a fight drew random numbers otherwise in, and what was drawn otherwise there:
 *  `{ frame, said }`, or null. */
export function drawsPartingOf(mine, other) {
  const frames = Math.min(mine.draws?.length ?? 0, other.draws?.length ?? 0);
  for (let frame = 0; frame < frames; frame++) {
    const [here, there] = [mine.draws[frame], other.draws[frame]];
    const most = Math.max(here.by.length, there.by.length);
    for (let at = 0; at < most; at++) {
      const [drew, was] = [drawerOf(mine, frame, at), drawerOf(other, frame, at)];
      if (drew !== was) return { frame, said: `draw ${at + 1} by ${drew} against ${was}` };
    }
    if (here.last !== there.last) {
      return { frame, said: `the same ${most} draws, other numbers: the sequence was moved` };
    }
  }
  return null;
}

/** A line a fight: the same throughout in both runs, or the frame they part at and what moved. */
export function describePartings(mine, other) {
  return mine.flatMap((tape) => {
    const before = other.find((past) => past.fight === tape.fight);
    if (!before) return [`${tape.fight}: not in the other run`];
    const drawn = drawsPartingOf(tape, before);
    const props = propsPartingOf(tape, before);
    const drawnSaid = [
      ...(props ? [`  the props stood otherwise as it began: ${props}`] : []),
      ...(drawn ? [`  the draws part first at frame ${drawn.frame}: ${drawn.said}`] : []),
    ];
    const parting = partingOf(tape, before);
    if (!parting) return [`${tape.fight}: the same, all ${tape.rows.length} frames`, ...drawnSaid];
    const when = parting.frame < tape.rising ? 'as its foes rise' : `of the fight ${parting.frame - tape.rising}`;
    const moved = parting.moved.slice(0, 4).join('; ');
    return [`${tape.fight}: parts at frame ${parting.frame} of ${tape.rows.length} (${when}): ${moved}`, ...drawnSaid];
  });
}

/** The tapes kept in `file`, laid beside the ones the run before left there: the lines saying so. */
export function besideRunBefore(file, tapes) {
  const kept = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ form: FORM, tapes }));
  if (kept?.form !== FORM) return ['the fights kept: run it again to lay the two beside each other'];
  return ['beside the run before:', ...describePartings(tapes, kept.tapes)];
}

/** Whether two playings of a fight were one: begun among the same props, every row the same, and every random number
 *  drawn the same. */
const isSame = (mine, other) =>
  !propsPartingOf(mine, other) && !partingOf(mine, other) && !drawsPartingOf(mine, other);

/** The fights played twice in one run held to each other: the lines, and the problem where any came out otherwise. */
export function playedTwice(tapes, again) {
  const parted = tapes.filter((tape, index) => !isSame(tape, again[index]));
  const lines = ['played again, each after another:', ...describePartings(tapes, again)];
  const names = parted.map((tape) => tape.fight).join(', ');
  return { lines, problem: parted.length ? `played again, a fight came out otherwise (${names})` : null };
}
