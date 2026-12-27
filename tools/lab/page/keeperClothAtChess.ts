// What `lab keeperday --parts chesscloth` reads: the keeper called to a game of chess at moments all through his work,
// a wipe under way among them, and his cloth on every frame of the visit: one cloth and no more, at his belt, hung its
// length. Called as he wiped the bar, the cloth stayed spread on it with nobody by and none hung at his belt, till he
// was back. Then he's let go home and must wipe again with it.
import { selectTable } from '../../../src/world/chessTable';
import { endVisit, hideVisit, invitePlayer, showVisit, visiting } from '../../../src/world/chessVisit';
import { KEEPER_RAG, keeperTalk, type TavernKeeper } from '../../../src/world/tavernKeeper';

const FRAME_S = 1 / 60;
/** the frames he's given to come to a moment, and to come back to it once home; to walk to the board and sit; to be sat
 *  there; and to walk home */
const COMES_IN = 2400, SITS_IN = 1800, SAT_FOR = 60, HOME_IN = 1800;
/** the least share of its length the cloth at his belt may show */
const HANGS_LEAST = 0.9;
/** the two faults this was written for, as they're said */
const LEFT_SPREAD = 'it lay spread on the top he left', NONE_AT_BELT = 'none was at his belt';

/** A moment he's called at: the task he's sent to (none: he waits at the bar for a talk), when it has come, and whether
 *  a partner's game calls him, as this game shows it. */
interface Moment {
  name: string;
  task?: string;
  come: (cloth: Cloth, doing: { job: string; step: string }) => boolean;
  partners?: boolean;
}
const wipesBar: Moment['come'] = ({ spread }, { step }) => spread && step === 'wipe bar';
const MOMENTS: readonly Moment[] = [
  { name: 'his cloth spread on the bar', task: 'wipeBar', come: wipesBar },
  { name: 'his cloth spread as he waits at the bar', come: ({ spread }, { step }) => spread && step === 'attend' },
  {
    name: 'his cloth spread on the small table', task: 'smallTable',
    come: ({ spread }, { step }) => spread && step === 'wipe table',
  },
  {
    name: 'his cloth in his fist as a wipe begins', task: 'longTable',
    come: ({ inFist }, { step }) => inFist && step === 'wipe table',
  },
  {
    name: 'his cloth at his belt', task: 'plates',
    come: ({ atBelt }, { job, step }) => atBelt && job === 'plates' && step !== 'walk',
  },
  { name: 'his cloth spread on the bar, by a partner', task: 'wipeBar', partners: true, come: wipesBar },
];

/** Where his cloth is seen: spread on a top, bunched in his fist, at his belt, and the share of its length it hangs. */
export interface Cloth { spread: boolean; inFist: boolean; atBelt: boolean; hangs: number }

interface ClothRoom { getObjectByName(name: string): { scale: { x: number } } | undefined }

interface Day {
  tv: TavernKeeper;
  room: { group: ClothRoom };
  frames(most: number, done?: () => boolean): Promise<number>;
  framesUnread(most: number, done?: () => boolean): Promise<number>;
}

/** What one visit read of his cloth, frame by frame. */
class Visit {
  frames = 0;
  leftSpread = 0;
  noneAtBelt = 0;
  gathered = 0;
  shortest = 1;

  read(cloth: Cloth): void {
    this.frames++;
    if (cloth.spread) this.leftSpread++;
    if (!cloth.atBelt) this.noneAtBelt++;
    else if (cloth.hangs < HANGS_LEAST) this.gathered++;
    if (cloth.atBelt) this.shortest = Math.min(this.shortest, cloth.hangs);
  }

  /** What's wrong with it. */
  wrong(): string[] {
    const found: string[] = [], of = `of ${this.frames} frames`;
    if (this.leftSpread) found.push(`${LEFT_SPREAD} for ${this.leftSpread} ${of}`);
    if (this.noneAtBelt) found.push(`${NONE_AT_BELT} for ${this.noneAtBelt} ${of}`);
    if (this.gathered) {
      found.push(`it hung short at his belt for ${this.gathered} ${of}, ${this.shortest.toFixed(2)} of its length`);
    }
    return found;
  }

  said(): string {
    return `${this.frames} frames away, left spread ${this.leftSpread}, none at his belt ${this.noneAtBelt}, `
      + `hung short ${this.gathered} (${this.shortest.toFixed(2)} of its length at the least)`;
  }
}

/** Him called to the board at each of `MOMENTS`, sat there, and let go back to his work. */
export async function clothAtChess(day: Day, canary: boolean): Promise<{ lines: string[]; problems: string[] }> {
  const lines: string[] = [], problems: string[] = [];
  // (the canary's: his cloth let lie where it was as he was called, as it did)
  KEEPER_RAG.leftBehind = canary;
  for (const moment of MOMENTS) {
    const { line, wrong } = await calledAt(day, moment);
    if (line) lines.push(`chess cloth: called with ${moment.name}: ${line}`);
    problems.push(...wrong.map((what) => `chess cloth: called with ${moment.name}, ${what}`));
  }
  KEEPER_RAG.leftBehind = false;
  if (!canary) return { lines, problems };
  const missed = [LEFT_SPREAD, NONE_AT_BELT].filter((fault) => !problems.some((one) => one.includes(fault)));
  return { lines, problems: missed.map((fault) => `chess cloth canary: ${fault} went unseen`) };
}

/** One visit whole: called at `moment`, sat, home and wiping again. */
async function calledAt(day: Day, moment: Moment): Promise<{ line?: string; wrong: string[] }> {
  const { tv } = day;
  keeperTalk.toBar = !moment.task;
  if (moment.task) tv.setTask(moment.task);
  const came = await day.framesUnread(COMES_IN, () => moment.come(clothOf(tv, day.room.group), tv.doing()));
  keeperTalk.toBar = false;
  if (came < 0) return { wrong: [`that never came (${tv.doing().job}: ${tv.doing().step})`] };
  const visit = called(moment);
  if (!visit) return { wrong: ['he never set off for the board'] };
  const read = new Visit();
  let home = false;
  // (a frame of the visit as the game steps it: his room, then his walk)
  const goesOn = async (most: number, done: () => boolean): Promise<boolean> => {
    for (let frame = 0; frame < most && !home; frame++) {
      await day.framesUnread(1);
      read.read(clothOf(tv, day.room.group));
      home = !!visit.update(FRAME_S);
      if (done()) return true;
    }
    return false;
  };
  const sat = await goesOn(SITS_IN, () => visit.seated);
  await goesOn(SAT_FOR, () => false);
  visit.leave();
  await goesOn(HOME_IN, () => home);
  if (moment.partners) hideVisit('bertram');
  else endVisit();
  const wrong = [...(sat ? [] : ['he never sat at it']), ...(home ? [] : ['he never came home']), ...read.wrong()];
  const again = await wipesAgain(day);
  if (again.took < 0) wrong.push('he never wiped the bar again once home');
  if (again.miscounted) wrong.push(`he had no cloth or two of them for ${again.miscounted} frames once home`);
  return { line: `${read.said()}; wiping again ${(again.took * FRAME_S).toFixed(1)} s after he was home`, wrong };
}

/** The visit he's called to, by this game's hero or by a partner's. */
function called({ partners }: Moment): ReturnType<typeof visiting> {
  selectTable('tavern');
  if (partners) return showVisit('bertram', 'w');
  invitePlayer('bertram', 'w');
  return visiting();
}

/** His cloth as it's drawn now, in `room`'s frame's group. */
export function clothOf(tv: TavernKeeper, room: ClothRoom): Cloth {
  const him = tv.keeper()!, { visible, scale } = him.rag;
  const spread = (room.getObjectByName('keeper rag flat')?.scale.x ?? 0) > 0.5;
  return { spread, inFist: visible && !him.ragTucked, atBelt: visible && him.ragTucked, hangs: scale.y };
}

/** Sent to wipe the bar once home: how long till his cloth is spread there (frames, -1 never), and the frames till then
 *  that show no cloth, or two. */
async function wipesAgain(day: Day): Promise<{ took: number; miscounted: number }> {
  let miscounted = 0;
  day.tv.setTask('wipeBar');
  const took = await day.frames(COMES_IN, () => {
    const { spread, inFist, atBelt } = clothOf(day.tv, day.room.group);
    if ([spread, inFist, atBelt].filter(Boolean).length !== 1) miscounted++;
    return spread && day.tv.doing().step === 'wipe bar';
  });
  return { took, miscounted };
}
