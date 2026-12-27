// `lab coop --scenarios chess-chair`: a partner sits on a chessboard's high-backed chair, and the other game shows
// him draw it out by its rail, step round it, sit and put it back as his own does (`ROUND_CHAIR` in
// src/entities/chair.ts). In the library with no run, the guest sits and gets up while each page logs the chair and
// him, frame by frame (page/coopChair.ts), and the two logs are held to each other (coopChairJudge.mjs). Then the
// ways it could be left out of its place: he goes out of the house as he draws it, both set off for it at once, and
// he drops out of the room as he draws it. `--canary`: the host's game never hears how far he has drawn it, which
// must read as a chair that stood still, and the chair pushed out once he's gone must read as left out. `--film`
// films both screens' sit.
import { filmWritten } from './sceneFilm.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bothMoved, deeperThanHis, judgeChair } from './coopChairJudge.mjs';
import { OUT } from './paths.mjs';

const ROOM = 'library';
/** frames for both to be in the room, and for the watcher's camera to settle */
const ENTER_FRAMES = 90;
const SETTLE_FRAMES = 30;
/** the most frames he may take to be sat, and to be up again */
const SIT_FRAMES = 720;
const UP_FRAMES = 420;
/** frames logged sat, and after he's up (his copy runs behind him by the link) */
const SAT_FRAMES = 45;
const AFTER_FRAMES = 60;
/** the frames within which a chair he left drawn out must be back in its place on the other game */
const BACK_FRAMES = 60;
/** how far he has it drawn as he goes (m) */
const HALFWAY = 0.3;
/** the chair pushed out by the canary (m) */
const PUSHED = 0.2;
/** the films' frames a second (page/coopChair.ts) */
const FILM_RATE = 30;

/**
 * Plays it on `pair` (its room open already). Returns the problems found, its lines added to `lines`.
 */
export async function partnerDrawsChair(pair, callPage, lines, { canary = false, film = null }) {
  const [host, guest] = pair.pages;
  const both = (fn, args = {}) => Promise.all(pair.pages.map((page) => callPage(page, fn, args)));
  const now = (page) => callPage(page, 'coopChairNow');
  const films = { own: [], partner: [] };

  const takeFilms = async () => {
    if (film === null) return;
    films.partner.push(...await callPage(host, 'coopChairFilm'));
    films.own.push(...await callPage(guest, 'coopChairFilm'));
  };
  /** Frames run till `done`, `limit` at most, each page's film taken as it goes; whether it ever was. */
  const until = async (done, limit) => {
    for (let frames = 0; frames < limit; frames += pair.turnFrames) {
      await pair.run(pair.turnFrames);
      await takeFilms();
      if (await done()) return true;
    }
    return false;
  };
  const enter = async (pages) => {
    await Promise.all(pages.map((page) => callPage(page, 'coopEnterHouse', { id: ROOM })));
    await pair.run(ENTER_FRAMES);
  };
  const stand = async () => {
    await callPage(host, 'coopChairStand', { watches: true });
    await callPage(guest, 'coopChairStand', { watches: false });
    await pair.run(SETTLE_FRAMES);
  };
  const drawsOut = async () => {
    await callPage(guest, 'coopChairSit');
    return until(async () => (await now(guest)).drawn > HALFWAY, SIT_FRAMES);
  };
  /** How far out the host's chair is once `left` has had its time. */
  const leftOut = async () => {
    await pair.run(BACK_FRAMES);
    return (await now(host)).drawn;
  };

  /** One whole sit, both pages' logs of it. */
  const wholeSit = async () => {
    await callPage(host, 'coopChairWatch', { who: 'partner', filmed: film !== null });
    await callPage(guest, 'coopChairWatch', { who: 'own', filmed: film !== null });
    await callPage(guest, 'coopChairSit');
    if (!await until(async () => (await now(guest)).sat, SIT_FRAMES)) return 'he never sat on the chair';
    await until(() => false, SAT_FRAMES);
    await callPage(guest, 'coopChairRise');
    if (!await until(async () => !(await now(guest)).under, UP_FRAMES)) return 'he never got up from the chair';
    await until(() => false, AFTER_FRAMES);
    return null;
  };

  await pair.resync();
  await enter(pair.pages);
  await stand();
  if (canary) await callPage(host, 'coopChairDeaf');
  if (film !== null) await both('coopDrawing', { on: true });
  const failed = await wholeSit();
  if (film !== null) await both('coopDrawing', { on: false });
  if (failed) return [`chess-chair: ${failed}`];
  const { frames: own, into: ownInto } = await callPage(guest, 'coopChairLog');
  const { frames: shown, into } = await callPage(host, 'coopChairLog');
  await both('coopChairStop');
  const judged = judgeChair(own, shown, pair.frameMs);
  lines.push(...judged.lines, `  himself, ${ownInto.summary}`, `  his copy, ${into.summary}`);
  lines.push(`  both logs, frame by frame: ${keptLogs(own, shown, judged.lag)}`);
  const found = [...judged.problems, ...deeperThanHis(ownInto.tooDeep, into.tooDeep)];
  if (film !== null) lines.push(filmed(films, film));

  if (canary) {
    const still = judged.problems.some((each) => each.startsWith('the partner\'s chair was'));
    const missed = still ? [] : ['chess-chair: canary: a chair the host never heard moved went unseen'];
    lines.push(`canary: the host never told how far he had drawn it ${still ? 'caught' : 'went unseen'}`);
    await callPage(host, 'coopChairPush', { out: PUSHED });
    const pushed = (await leftOut()) !== 0;
    lines.push(`canary: the chair pushed out of its place ${pushed ? 'caught' : 'went unseen'}`);
    return pushed ? missed : [...missed, 'chess-chair: canary: a chair left out of its place went unseen'];
  }

  if (!await drawsOut()) return [...prefixed(found), 'chess-chair: he never drew it out again'];
  await callPage(guest, 'coopLeaveHouse');
  const afterDoor = await leftOut();
  lines.push(`he goes out of the house as he draws it: ${said(afterDoor)}`);
  if (afterDoor !== 0) found.push('the chair stayed out of its place as he left the house');

  await enter([guest]);
  await stand();
  await callPage(host, 'coopChairWatch', { who: 'own', filmed: false });
  await callPage(guest, 'coopChairWatch', { who: 'own', filmed: false });
  await both('coopChairSit');
  const settled = async () => {
    const [hosts, guests] = await both('coopChairNow');
    return (hosts.sat && !guests.under) || (guests.sat && !hosts.under);
  };
  const oneSat = await until(settled, SIT_FRAMES);
  const [hosts, guests] = await both('coopChairLog');
  await both('coopChairStop');
  const together = bothMoved(hosts.frames, guests.frames);
  const came = oneSat ? 'one sat, the other gave it up' : 'both or neither sat on it';
  lines.push(`both setting off for it at once: ${came}, both moving it for ${together} frames`);
  if (!oneSat) found.push('both setting off for the chair at once, it wasn\'t one who sat and one who gave it up');
  if (together) found.push(`both heroes moved the one chair at once, for ${together} frames`);
  await both('coopChairRise');
  await pair.run(UP_FRAMES);

  await stand();
  if (!await drawsOut()) return [...prefixed(found), 'chess-chair: he never drew it out a third time'];
  await callPage(guest, 'coopTavernDisconnect');
  const afterDrop = await leftOut();
  lines.push(`he drops out of the room as he draws it: ${said(afterDrop)}`);
  if (afterDrop !== 0) found.push('the chair stayed out of its place as he dropped out of the room');
  return prefixed(found);
}

/** Both pages' logs of the sit kept to be read frame by frame, his copy's `lag` frames behind; says where. */
function keptLogs(own, shown, lag) {
  const folder = join(OUT, 'coop');
  mkdirSync(folder, { recursive: true });
  const file = join(folder, 'chess-chair.json');
  writeFileSync(file, JSON.stringify({ lag, own, shown }));
  return file;
}

const prefixed = (found) => found.map((each) => `chess-chair: ${each}`);

const said = (out) => (out === 0 ? 'back in its place' : `left ${(out * 100).toFixed(1)} cm out`);

/** Both screens' frames made into an mp4 each, named for this side of an A/B. */
function filmed(films, filePrefix) {
  const moments = Object.entries(films).map(([who, frames]) => ({
    label: `chair ${who === 'own' ? 'on his own game' : 'on his partner\'s'}`,
    tiles: frames.map((frame) => ({ png: `data:image/jpeg;base64,${frame}` })),
  }));
  return filmWritten([[{ filePrefix }, { moments }]], join(OUT, 'coop'), FILM_RATE);
}
