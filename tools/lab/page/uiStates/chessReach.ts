// Catch the camera cutting a cross-section through a sleeve as the pawn is carried.
import { G } from '../../../../src/state';
import { viewMode, viewSettled } from '../../../../src/core/renderer';
import { toView } from '../cursorWorld';
import { squareAt } from '../../../../src/chess/rules';
import { chessMatch } from '../../../../src/net/chessMatch';
import { BOARD, pieceOn, piecesMoving, squareWorld } from '../../../../src/world/chessTable';
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { closeChess, sitAtBoard } from './chess';
import { caught, type Steps } from '../uiKit';
import { screenShown, SCREEN_CANARY } from '../uiScreens';

const STATE: Steps = {
  order: 267,
  async open(lab) {
    await toView(lab, 'first');
    await sitAtBoard(lab);
    await lab.step(72);
    if (!document.querySelector('#chess [data-view="seat"].on') || G.player.eyes || !G.player.chessPose) {
      throw new Error('First person did not yield to the hands at the board');
    }
    const pawn = pieceOn(squareAt('d2'))!, start = pawn.position.clone();
    const canvas = document.querySelector<HTMLCanvasElement>('#rust-canvas')!;
    for (const [type, sq] of [['pointerdown', 'd2'], ['pointermove', 'd3'], ['pointerup', 'd4']] as const) {
      const p = squareWorld(squareAt(sq));
      if (type === 'pointerdown') p.y += 0.036;
      p.project(G.camera);
      canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', isPrimary: true,
        bubbles: true, clientX: (p.x + 1) * innerWidth / 2, clientY: (1 - p.y) * innerHeight / 2 }));
      if (type === 'pointermove') {
        await lab.step(2);
        const over = squareWorld(squareAt(sq));
        const marks = G.scene.children.filter(m => m.name.startsWith('chess mark '));
        const ring = marks.some(m => m.position.distanceTo(over) < 0.004 && m.scale.x > BOARD.sq * 0.5);
        if (!ring || chessMatch()?.game.last) throw new Error('Expected a landing ring before release, distances and sizes ' +
          JSON.stringify(marks.map(m => [m.position.distanceTo(over), m.scale.x])));
      }
    }
    if (chessMatch()?.game.last?.to !== squareAt('d4')) throw new Error('Could not drag the pawn to d4: ' +
      document.querySelector('#chess .ch-said')!.textContent + ' ' + JSON.stringify(chessMatch()?.game.last));
    await lab.until(() => pawn.position.y > start.y + 0.015, 150, 'Pawn never lifted');
    await lab.step(12);
    if (!pawn.userData.moving || !G.player.sitting.sat) throw new Error('Expected a seated reach');
  },
  async check(canary, lab) {
    const report = await screenShown('chess', {
      named: 'Placing a pawn', root: '#chess', box: '#chess .ch-box',
      controls: '#chess .ch-view, #chess .btn', least: 7,
    }, canary, lab);
    const j = G.player.model.joints!;
    const arm = [j.shoulderL, j.elbowL, j.handL].map(joint =>
      -joint.getWorldPosition(new Vec3()).applyMatrix4(G.camera.matrixWorldInverse).z);
    const clearance = Math.min(...arm) - G.camera.near;
    report.lines.push('Arm clearance from near plane ' + clearance.toFixed(3) + ' m');
    if (clearance < 0.08) report.problems.push('Camera slices through the reaching arm');
    for (const hand of [j.handL, j.handR]) {
      const p = hand.getWorldPosition(new Vec3()).project(G.camera);
      if (!G.player.obj.visible || Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z > 1) report.problems.push('Hand outside Seat view');
    }
    return report;
  },
  canary: caught(SCREEN_CANARY),
  async close(lab) {
    await lab.until(() => !piecesMoving(), 120, 'Pawn never landed');
    await lab.step(50);
    await closeChess(lab);
    if (viewMode() !== 'first') throw new Error('Did not return to first person');
    await lab.until(viewSettled, 120, 'First person never resumed');
    await toView(lab, 'top');
  },
};
export default STATE;
