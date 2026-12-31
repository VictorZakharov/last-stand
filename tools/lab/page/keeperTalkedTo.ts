// What `lab keeperday --parts talks` reads: the keeper talked to again and
// again wherever his work has him, by the talk's
// own camera (game/talkCam.ts): he stays, his face is in the picture, the hero
// is out of it and comes back after. Then a game of
// chess called off: on his way back to work E is on him, not on his empty place.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { updateCamera } from '../../../src/core/renderer';
import { HOUSE_OBJECTS } from '../../../src/data/houses';
import { keepWithHim } from '../../../src/game/folkPlaces';
import { frameTalk, talkCamera } from '../../../src/game/talkCam';
import { selectTable } from '../../../src/world/chessTable';
import { endVisit, invitePlayer, visiting } from '../../../src/world/chessVisit';
import { KEEPER_CALLS, keeperTalk, type TavernKeeper } from '../../../src/world/tavernKeeper';

const FRAME_S = 1 / 60;
/** how far he may go on as he's talked to (m), and how high his face is (m) */
const STAYS_WITHIN = 0.6, FACE_HIGH = 1.6;
/** the hero's height, for the camera (m), and the room's floor he's kept on (room m) */
const HERO_HIGH = 1.8, FLOOR = { x: 3.1, z: 3.3 };
/** frames of work between two talks: no fewer, and so many more by turns */
const WORKS = { least: 120, more: 173, turns: 7 };
/** how a talk comes round: the angle and the distance the hero stands off him (rad, m) */
const ROUND = 2.4, OFF = { near: 0.6, step: 0.3, steps: 5 };

/** the frames he walks to the board before the game is called off, and the most his way back may take */
const CHESS = { walked: 240, back: 3600 };

interface Day {
  tv: TavernKeeper;
  room: { group: { localToWorld(at: Vec3): Vec3 }; serveAle(hero: unknown): void };
  stand(x: number, z: number, facing: number): void;
  framesUnread(most: number, done?: () => boolean): Promise<number>;
}
interface Asked { talks: number; tasks: string[]; flownIn: number; flownOut: number; inPicture: number }

/** Interrupt the keeper with conversations during his working day. */
export async function talkedTo(
  day: Day,
  asked: Asked,
  canary: boolean
): Promise<{ lines: string[]; problems: string[] }> {
  const { tv, room } = day,
    problems: string[] = [];
  const him = HOUSE_OBJECTS.find(o => o.id === 'keeper')!,
    at = tv.keeper()!.root.position;
  let shown = true,
    away = 0;
  Object.assign(G.player, {
    show: (on: boolean) => {
      shown = on;
    },
    vel: new Vec3(),
    walkTo: null,
    idle: false,
  });
  const run = async (frames: number): Promise<void> => {
    for (let f = 0; f < frames; f++) {
      await day.framesUnread(1);
      keepWithHim(him);
      talkCamera(FRAME_S);
      updateCamera(FRAME_S, G.player.pos, HERO_HIGH);
      G.camera.updateMatrixWorld();
    }
  };
  // (the canary's: the talk unheard, he goes on with his work)
  KEEPER_CALLS.talkUnheard = canary;
  for (let k = 0; k < asked.talks; k++) {
    tv.setTask(asked.tasks[k % asked.tasks.length]);
    await run(WORKS.least + (k % WORKS.turns) * WORKS.more);
    const { job, step } = tv.doing(),
      met = at.clone(),
      off = OFF.near + (k % OFF.steps) * OFF.step;
    const wrong = (what: string): void => {
      problems.push(`talked to at ${job}: ${step}, ${met.x.toFixed(2)}, ${met.z.toFixed(2)}: ${what}`);
    };
    day.stand(
      Math.min(FLOOR.x, at.x + Math.sin(k * ROUND) * off),
      Math.min(FLOOR.z, at.z + Math.cos(k * ROUND) * off),
      0
    );
    keeperTalk.talking = true;
    frameTalk(him);
    await run(asked.flownIn);
    if (Math.hypot(at.x - him.stand[0], at.z - him.stand[1]) > 1.5) away++;
    if (Math.hypot(at.x - met.x, at.z - met.z) > STAYS_WITHIN)
      wrong(`he went on to ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`);
    if (shown) wrong('the hero stood in the picture');
    const face = room.group.localToWorld(new Vec3(at.x, FACE_HIGH, at.z)).project(G.camera);
    if (Math.max(Math.abs(face.x), Math.abs(face.y)) > asked.inPicture) wrong('his face was out of the picture');
    if (k % 3 === 0) room.serveAle(G.player);
    keeperTalk.talking = false;
    frameTalk(null);
    await run(asked.flownOut);
    if (!shown || G.player.idle) wrong('the hero was left hidden or held after it');
  }
  KEEPER_CALLS.talkUnheard = false;
  // (left at his place behind the bar all through his way back, E beside him did nothing, #1760)
  selectTable('tavern');
  invitePlayer('bertram', 'w');
  if (!visiting()) problems.push('chess: he never set off for the board');
  let back = 0, apart = 0;
  for (let f = 0; visiting() && f < CHESS.walked + CHESS.back; f++) {
    if (f === CHESS.walked) visiting()!.leave();
    if (visiting()!.update(FRAME_S)) endVisit();
    await run(1);
    if (!visiting()?.returning) continue;
    back++;
    apart = Math.max(apart, Math.hypot(at.x - him.at[0], at.z - him.at[1]));
  }
  if (visiting()) {
    problems.push('chess: he never came back to work');
    endVisit();
  }
  if (!back) problems.push('chess: his way back was never seen');
  if (apart > 0.1) problems.push(`chess: E was ${apart.toFixed(2)} m off him on his way back`);
  if (!away) problems.push('talks: he was never talked to away from the bar');
  const lines = [
    `talks: ${asked.talks} about his work, ${away} away from his stand; ${back} frames back from chess, E ` +
    `${apart.toFixed(2)} m off him at most; ${problems.length} wrong`,
  ];
  if (!canary) return { lines, problems };
  return {
    lines,
    problems: problems.some(one => one.includes('went on'))
      ? []
      : ['talks canary: him walking on as he was talked to went unseen'],
  };
}
