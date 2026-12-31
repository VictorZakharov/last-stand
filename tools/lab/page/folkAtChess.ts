// `lab folkheads --chess`: Bertram and Odo each at his chess board, where his day's work, and all it steps, is stopped:
// his face must live on there (he blinks, his eyes open between), and his grown head be drawn in the fineness he's seen
// at, not in the one he left his work in. On his way there he's stepped once a frame, never twice.
import type { Lab, Pictured, Report } from './lab';
import type { FolkHeadsOptions } from './folkHeads';
import type { Worn } from '../../../src/entities/models/person/worn';
import type { Node } from './sceneApi.ts';
import { enterRoom } from '../../../src/game/rooms';
import { G } from '../../../src/state';
import { requestGame } from '../../../src/ui/screens/chess/visit';
import { endVisit, visiting } from '../../../src/world/chessVisit';
import { closeMatch } from '../../../src/net/chessMatch';
import { builtRoom } from './roomFrame';
import { wearGrown } from './wearGrown';

interface Player { root: Node; worn: Worn }

const PLAYERS = {
  bertram: { room: 'tavern', of: 'keeper', said: 'Bertram' },
  odo: { room: 'merchant', of: 'odo', said: 'Odo' },
} as const;
/** how long he may take to his seat, and how long he's watched there (frames) */
const WALK = 3000, WATCHED = 900;
/** how shut his lids must come in a blink, and how open they must be between two */
const LIDS = { shut: 0.8, open: 0.5 };
/** so far off (m) that his lightest grown head is drawn: how he leaves his work */
const FAR_OFF = 60;

/** The fineness his grown head is drawn in. */
function shown({ worn }: Player): string {
  let name = 'none';
  worn.real!.root.traverse((piece) => {
    if (piece.visible && / (far|middle|near)$/.test(piece.name)) name = piece.name.split(' ')[1];
  });
  return name;
}

/** His face over a while at the board, and the head he's drawn in there. */
async function watched(lab: Lab, him: Player, said: string, problems: string[]): Promise<string> {
  let blinks = 0, shut = false, open = 1;
  await lab.step(WATCHED, undefined, () => {
    const { blink } = him.worn.face;
    open = Math.min(open, blink);
    if (blink > LIDS.shut && !shut) blinks++;
    shut = blink > LIDS.shut;
  });
  if (!blinks) problems.push(`${said} never blinks at his board`);
  if (open > LIDS.open) problems.push(`${said}'s eyes are never open at his board`);
  const drawn = shown(him);
  // (as he reads it himself: his grown head's own place is at his feet)
  const away = him.worn['fromCamera']();
  him.worn.real!.seenFrom(away);
  const due = shown(him);
  if (drawn !== due)
    problems.push(
      `${said} is drawn in his ${drawn} head at his board, ${away.toFixed(1)} m off, where his ${due} one is due`
    );
  return `${said} at his board: ${blinks} blinks in ${(WATCHED / 60).toFixed(0)} s, his ${drawn} head drawn from ` +
    `${away.toFixed(1)} m`;
}

/** `him` stepped as the game steps him, and counted: what's given back puts it as it was and says how often he was
 *  stepped, and how often again in a frame that had stepped him. `canary`: nothing of him steps, and that twice. */
function counted(him: Player, canary: boolean): () => { steps: number; twice: number } {
  const { frame } = him.worn;
  let last = -1, steps = 0, twice = 0;
  const once = (dt: number): void => {
    if (G.time === last) twice++;
    last = G.time;
    steps++;
    if (!canary) frame.call(him.worn, dt);
  };
  him.worn.frame = canary
    ? dt => {
        once(dt);
        once(dt);
      }
    : once;
  return () => {
    him.worn.frame = frame;
    return { steps, twice };
  };
}

/** Each of them, or one. */
export async function folkAtChess(lab: Lab, options: FolkHeadsOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  for (const [who, { room, of, said }] of Object.entries(PLAYERS) as [keyof typeof PLAYERS, typeof PLAYERS['odo']][]) {
    if (options.who && options.who !== who) continue;
    if (G.arena.room !== room) enterRoom(room);
    await lab.until(() => G.arena.room === room, 600, `${room} never opened`);
    await lab.step(30);
    const him = (builtRoom(room) as unknown as Record<string, () => Player>)[of]();
    lines.push(await wearGrown(lab, who, him.worn, problems) ?? 'no head is grown here');
    if (!him.worn?.real) continue;
    him.worn.real.seenFrom(FAR_OFF);
    // (the canary: nothing steps his head, as nothing did at the board)
    const count = counted(him, options.canary);
    requestGame(who);
    await lab.until(() => !!visiting()?.seated, WALK, `${said} never sat at his board`);
    const found: string[] = [];
    lines.push(await watched(lab, him, said, found));
    const { steps, twice } = count();
    if (twice)
      found.push(
        `${said} is stepped twice in ${twice} frames of ${
          steps - twice
        }: his blinks and what hangs on him go at double speed`
      );
    if (!options.canary) problems.push(...found);
    else if (found.length < 3) problems.push(`the canary: ${said}'s face left as it was, stepped twice, went unseen`);
    closeMatch();
    endVisit();
  }
  return { text: lines.join('\n'), problems, moments };
}
