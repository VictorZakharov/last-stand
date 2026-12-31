// Cancellation from Top and a capture from the opponent's seat. The spare hand must clear the victim first.
import { squareAt } from '../../../../src/chess/rules';
import { chessMatch } from '../../../../src/net/chessMatch';
import { pieceOn, piecesMoving } from '../../../../src/world/chessTable';
import { caught, type Steps } from '../uiKit';
import { screenShown, SCREEN_CANARY } from '../uiScreens';
import { closeChess, sitAtBoard } from './chess';
import { checkGrip, mouse, PRESSED_AT } from './chessReach';

const STATE: Steps = {
  order: 269,
  async open(lab) {
    await sitAtBoard(lab);
    document.querySelector<HTMLElement>('#chess [data-view="top"]')!.click();
    await lab.step(72);
    const game = chessMatch()!.game;
    const pawn = pieceOn(squareAt('e2'))!, start = pawn.position.clone();
    for (const end of ['pointercancel', 'pointerup', 'lostpointercapture']) {
      mouse('pointerdown', 'e2');
      mouse('pointermove', 'e4');
      await lab.step(58);
      checkGrip('e2', 'e4');
      if (end === 'pointercancel') {
        mouse('pointermove', 'a8');
        await lab.step(36);
        checkGrip('e2', 'a8');
      } else {
        mouse('pointermove');
        await lab.step(16);
        checkGrip('e2', 'e4');
      }
      mouse(end);
      await lab.until(() => !piecesMoving(), 100, 'Cancelled drag never returned');
      if (game.last || pawn.position.distanceTo(start) > 0.0001)
        throw new Error(end + ' off board changed the position');
      await lab.step(36);
    }
    // Two short clicks, then a drag released before the hand has reached the piece.
    for (const sq of ['e2', 'e4']) {
      mouse('pointerdown', sq);
      await lab.step(3);
      mouse('pointerup', sq, PRESSED_AT);
      await lab.step(4);
    }
    await lab.until(() => !piecesMoving(), 160, 'Click move never landed');
    await lab.step(56);
    if (pieceOn(squareAt('e4')) !== pawn) throw new Error('Two clicks missed e4 ' +
      JSON.stringify([game.last, pawn.userData.place, document.querySelector('#chess .ch-said')?.textContent]));
    mouse('pointerdown', 'd7');
    mouse('pointermove', 'd5');
    mouse('pointerup', 'd5');
    await lab.step(2);
    await lab.until(() => !piecesMoving(), 160, 'Fast drop never landed');
    await lab.step(40);
    const victim = pieceOn(squareAt('d5'))!;
    document.querySelector<HTMLElement>('#chess [data-view="opponent"]')!.click();
    await lab.step(64);
    mouse('pointerdown', 'e4');
    mouse('pointermove', 'd5');
    await lab.step(58);
    checkGrip('e4', 'd5');
    if (!victim || victim.userData.moving || game.moves.length !== 2) throw new Error('Captured before release');
    mouse('pointerup', 'd5');
    await lab.step(2);
    await lab.until(() => victim.position.y > start.y + 0.045, 120, 'Victim never lifted');
    if (pawn.position.y < start.y + 0.1) throw new Error('Attacker lowered before capture');
  },
  check: (canary, lab) => screenShown('chess', {
    named: 'Clearing a capture', root: '#chess', box: '#chess .ch-box',
    controls: '#chess .ch-eye, #chess .ch-min, #chess .ch-x, #chess .ch-view, #chess .btn', least: 5,
  }, canary, lab),
  canary: caught(SCREEN_CANARY),
  async close(lab) {
    await lab.until(() => !piecesMoving(), 210, 'Capture never finished');
    const game = chessMatch()!.game;
    if (game.moves.length !== 3 || game.turn !== 'b' || pieceOn(squareAt('d5'))?.userData.piece.c !== 'w') {
      throw new Error('Expected exactly one capture on d5');
    }
    await lab.step(40);
    // Clear both paths from the played position. Drag White's king onto its
    // rook, then tap Black's king and the opposite rook.
    for (const ply of ['b8c6', 'g1f3', 'c8g4', 'f1c4', 'd8d7']) {
      if (!game.move(squareAt(ply.slice(0, 2)), squareAt(ply.slice(2)))) throw new Error('Illegal setup ' + ply);
    }
    document.querySelector<HTMLElement>('#chess [data-view="top"]')!.click();
    await lab.step(65);
    for (const [king, rook, end, inner, notation] of [
      ['e1', 'h1', 'g1', 'f1', 'O-O'],
      ['e8', 'a8', 'c8', 'd8', 'O-O-O'],
    ]) {
      const k = pieceOn(squareAt(king)),
        r = pieceOn(squareAt(rook));
      const count: number = game.moves.length;
      mouse('pointerdown', king);
      await lab.step(3);
      if (!document.querySelector('#chess .ch-said')?.textContent?.includes('Castle'))
        throw new Error('Missing castle hint for ' + king);
      if (king === 'e1') {
        mouse('pointermove', rook);
        await lab.step(56);
      } else {
        // (let go where it was pressed: at the board's height, over 5 px off up here, it was a drag onto its own
        // square)
        mouse('pointerup', king, PRESSED_AT);
        await lab.step(4);
        mouse('pointerdown', rook);
      }
      mouse('pointerup', rook);
      await lab.step(2);
      await lab.until(() => !piecesMoving(), 270, 'Castle never finished');
      if (!k || !r || game.moves.length !== count + 1 || game.sans.at(-1) !== notation ||
          pieceOn(squareAt(end)) !== k || pieceOn(squareAt(inner)) !== r) throw new Error('Failed to play ' + notation);
      await lab.step(55);
    }
    await closeChess(lab);
  },
};
export default STATE;
