// Replay the same three remote seats and their actual game messages on one screen.
// The multi-browser coop scenario checks delivery. Here we can inspect the fingers on every carry.
import { home, SIDES } from '../../../../src/chess/four';
import { squareAt } from '../../../../src/chess/rules';
import { COOP } from '../../../../src/data/balance';
import { ROOM_IDS } from '../../../../src/data/houses';
import { Player } from '../../../../src/entities/player';
import { freshNumbers } from '../../../../src/game/stats';
import { fourMatch, inviteFour, moveFour, startFour } from '../../../../src/net/fourChess';
import { hearerOf } from '../../../../src/net/messages';
import { session } from '../../../../src/net/session';
import { PartnerPlayout, Smoother, Timeline, Track } from '../../../../src/net/timeline';
import { G } from '../../../../src/state';
import { chessOpen } from '../../../../src/ui/screens/chess/chess';
import {
  chessTable,
  fourSeats,
  holdingPiece,
  pieceOn,
  piecesMoving,
  seatSpot,
  squareWorld,
} from '../../../../src/world/chessTable';
import { fourPoint } from '../../../../src/world/fourBoard';
import { goInto, goOut, standAt } from '../decorStand';
import type { Lab, Pictured } from '../lab';
import { Vec3, type Node } from '../sceneApi';
import { asked, caught, type Steps } from '../uiKit';
import { click } from './chessFour';

const missing = { name: SIDES[1] + ' grip', what: 'leave the Sapphire player’s arms in their ordinary sitting pose' };
const frames: Pictured[] = [];
const lines: string[] = [], problems: string[] = [];
const partners = new Map<string, Player>();

function placeAt(player: Player, side: number) {
  const spot = seatSpot(fourSeats()[side])!;
  player.place(new Vec3(spot.x, 0, spot.z), spot.yaw);
  Object.assign(player.remote, { x: spot.x, z: spot.z, f: spot.yaw });
  Object.assign(player.remote.sit, { w: 1, hip: spot.hip, foot: spot.foot, before: 1, after: 1 });
}

function sitPartner(side: number, hero: string) {
  const id = SIDES[side];
  const player = new Player(hero, {}, false);
  partners.set(id, player);
  G.players.push(player);
  player.slot = side;
  player.reset();
  placeAt(player, side);
  session.peers.set(id, {
    id, slot: side, tag: player.cls.name, player, look: null, colour: null, inRun: false,
    room: ROOM_IDS.indexOf('tavern') + 1, readying: false, readyShare: 0, placed: true, shownAt: NaN,
    clock: new Timeline(1000 / COOP.sendRate), track: new Track(), smooth: new Smoother(),
    actions: new PartnerPlayout(), numbers: freshNumbers(), rtt: null, pings: [],
  });
  inviteFour(id);
  hearerOf('fourChess')!({ action: 'join', id: fourMatch()!.id, seat: side }, id, player);
}

function grip(player: Player, pawn: Node) {
  const at = pawn.getWorldPosition(new Vec3());
  at.y += .037 * pawn.scale.y;
  const { L, R } = player.model.hands!;
  return Math.min(...[L, R].map(hand => Math.max(...[hand.f[0], hand.thumb].map(digit =>
    digit.j[2].localToWorld(new Vec3(0, -digit.len[2] + digit.r * .45, 0)).distanceTo(at)))));
}

// The local player has left. Two remote players now report a public duel in the same room.
async function watchDuel(lab: Lab) {
  const white = partners.get(SIDES[1])!, black = partners.get(SIDES[2])!;
  placeAt(white, 0);
  const moves: number[][] = [];
  function tell(side: 'w' | 'b') {
    const [from, opponent] = side === 'w' ? [1, 2] : [2, 1];
    const report = { t: 'cgw', venue: 'tavern', id: 'duel', kind: 'pvp', side, with: SIDES[opponent], moves };
    hearerOf('cgw')!(report, SIDES[from], partners.get(SIDES[from]));
  }
  tell('w');
  tell('b');
  await lab.step(10);
  const send = hearerOf('chDrag')!;
  const preview = { id: 'duel', sq: squareAt('e2'), ply: 0, x: 63, z: 0 };
  send(preview, SIDES[2], black);
  send({ ...preview, ply: 1 }, SIDES[1], white);
  send({ ...preview, x: 999 }, SIDES[1], white);
  await lab.step(3);
  if (piecesMoving()) throw new Error('Spectator accepted a drag from the wrong side, turn or board bounds');
  send(preview, SIDES[1], white);
  await lab.step(3);
  if (!piecesMoving()) throw new Error('Spectator missed the live drag');
  await lab.step(78);
  if (holdingPiece()) throw new Error('A stale drag did not expire');
  // A timeout starts the return. Allow time to cross the board and lower the pawn.
  await lab.until(() => !piecesMoving(), 60, 'Stale pawn never landed');
  if (pieceOn(preview.sq)!.getWorldPosition(new Vec3()).distanceTo(squareWorld(preview.sq)) > .001) {
    throw new Error('The expired drag left its pawn off the starting square');
  }
  await lab.step(50);
  for (const side of ['w', 'b'] as const) {
    const from = squareAt(side === 'w' ? 'e2' : 'e7'), to = squareAt(side === 'w' ? 'e4' : 'e5');
    const pawn = pieceOn(from)!;
    moves.push([from, to]);
    tell(side);
    let lifted = 0;
    for (let frame = 0; frame < 42; frame++) {
      await lab.step(3);
      // Let any ordinary sitting pose still in the worker finish after switching tables.
      if (frame % 6 === 0) await window.__labClock.realFrame();
      if (pawn.getWorldPosition(new Vec3()).y <= squareWorld(from).y + .01) continue;
      lifted++;
      if (grip(side === 'w' ? white : black, pawn) > .033) throw new Error('Spectator lost ' + side + ' grip');
    }
    if (lifted < 3 || pieceOn(to) !== pawn || piecesMoving()) {
      const player = side === 'w' ? white : black;
      throw new Error('Spectator missed ' + side + ' move ' + JSON.stringify({
        lifted, moving: piecesMoving(), landed: pieceOn(to) === pawn, posed: !!player.chessPose,
        sit: player.remote.sit.w, visible: player.obj.visible, at: player.pos,
      }));
    }
  }
}

const STATE: Steps = {
  order: 69,
  screen: '1152x720@1',
  async open(lab) {
    frames.length = lines.length = problems.length = 0;
    await goInto(lab, 'tavern');
    document.querySelector<HTMLButtonElement>('#perf-ask:not(.hidden) .pa-later')?.click();
    const spot = seatSpot(fourSeats()[0])!;
    await standAt(lab, spot.fx, spot.fz, spot.yaw);
    G.player.sitting.takeSeat(G.player, spot);
    await lab.until(chessOpen, 1200, 'Chair did not open chess');
    click('[data-mode="four"]');
    click('.ch-card.ch-action');
    sitPartner(1, 'mage');
    sitPartner(2, 'warrior');
    sitPartner(3, 'ranger');
    startFour();
    await lab.step(90);
    const table = fourMatch()!;
    if (table.phase !== 'play' || table.players.some(id => !id)) throw new Error('Missing human seat');
    async function film(count: number, sample?: () => void) {
      for (let i = 0; i < count; i++) {
        await lab.step(3);
        sample?.();
        if (!asked.canary) frames.push(await lab.screenNow('party-' + String(frames.length).padStart(3, '0')));
      }
    }
    click('[data-view="room"]');
    await lab.step(65);
    await film(23);
    click('[data-view="top"]');
    await film(24);
    if (asked.canary) partners.get(SIDES[1])!.chessPose = undefined;
    for (let side = 0; side < 4; side++) {
      const id = table.players[side];
      const player = partners.get(id) ?? G.player;
      const from = home(side, 4, 1), to = home(side, 4, 3);
      const board = chessTable()!.board;
      const start = board.localToWorld(fourPoint(from));
      if (side === 0) moveFour(from, to);
      else hearerOf('fourChess')!({ action: 'move', id: table.id, ply: side, a: from, b: to }, id, player);
      // The move replaces the pawn's model. Find the new one at the start of the carry.
      let pawn: Node | undefined;
      const gaps: number[] = [];
      await film(30, () => {
        if (!pawn) board.parent!.traverse(node => {
          if (node.userData.piece?.k !== 'p') return;
          const at = node.getWorldPosition(new Vec3());
          if (Math.hypot(at.x - start.x, at.z - start.z) < .01) pawn = node;
        });
        if (pawn && pawn.getWorldPosition(new Vec3()).y > start.y + .005) gaps.push(grip(player, pawn));
      });
      const end = board.localToWorld(fourPoint(to));
      if (!pawn || table.game.ply !== side + 1 || pawn.getWorldPosition(new Vec3()).distanceTo(end) > .001) {
        problems.push(SIDES[side] + ' did not land');
      }
      const worst = gaps.length ? Math.max(...gaps) : Infinity;
      const report = SIDES[side] + ' grip · ' + gaps.length + ' lifted frames, max gap '
        + (worst * 1000).toFixed(1) + ' mm';
      lines.push(report);
      if (gaps.length < 6 || !(worst < .033)) problems.push(report);
    }
    await film(10);
  },
  check: () => ({ lines: frames.length ? [...lines, frames.length + ' frames at 20 fps'] : lines, problems }),
  pictures: async () => frames,
  canary: caught(missing),
  async close(lab) {
    click('.ch-close');
    await lab.step(3);
    for (const player of partners.values()) if (player.chessPose) throw new Error('Pose survived four-way exit');
    click('.ch-close');
    await lab.step(90);
    await watchDuel(lab);
    for (const id of partners.keys()) session.peers.delete(id);
    await lab.step(3);
    for (const [id, player] of partners) {
      if (player.chessPose) throw new Error('Chess still posing ' + id);
      G.players.splice(G.players.indexOf(player), 1);
      player.dispose();
    }
    partners.clear();
    await goOut(lab);
  },
};
export default STATE;
