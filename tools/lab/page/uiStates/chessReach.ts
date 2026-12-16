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

export function mouse(type: string, square?: string, height = type === 'pointerdown' ? 0.036 : 0): void {
  const p = square ? squareWorld(squareAt(square)) : new Vec3();
  p.y += height;
  p.project(G.camera);
  document.querySelector('#rust-canvas')!.dispatchEvent(new PointerEvent(type, {
    pointerId: 1, pointerType: 'mouse', isPrimary: true, bubbles: true,
    buttons: type === 'pointerdown' || type === 'pointermove' ? 1 : 0,
    clientX: square ? (p.x + 1) * innerWidth / 2 : 0, clientY: square ? (1 - p.y) * innerHeight / 2 : 0,
  }));
}

export function checkGrip(from: string, over: string): void {
  const pawn = pieceOn(squareAt(from))!;
  const at = pawn.getWorldPosition(new Vec3()), goal = squareWorld(squareAt(over));
  goal.y += 0.108;
  if (!pawn.userData.moving || !pawn.visible || at.distanceTo(goal) > 0.004) {
    throw new Error(`Pawn from ${from} is ${at.distanceTo(goal)} m away from its hover above ${over}`);
  }
  at.y += 0.036;
  const { L, R } = G.player.model.hands!;
  const gap = Math.min(...[L, R].map(h => Math.max(...[h.f[0], h.thumb].map(d =>
    d.j[2].localToWorld(new Vec3(0, -d.len[2] + d.r * 0.45, 0)).distanceTo(at)))));
  if (L.build.fist) {
    const near = [L, R].find(h => h.thumb.j[2].getWorldPosition(new Vec3()).distanceTo(at) < 0.055);
    if (!near) throw new Error('Warrior thumb missed the pawn');
    if (near.glove.visible) {
      const skin = near.skin.geometry, kept = new Set(skin.index!.array);
      const { skinIndex, skinWeight } = skin.attributes;
      const tip = near.skin.skeleton.bones.findIndex(b => b === near.thumb.j[2]);
      if (tip < 0) throw new Error('Missing thumb tip bone');
      for (let i = 0; i < skinIndex.count; i++) {
        if (kept.has(i)) continue;
        for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === tip && skinWeight.getComponent(i, k) > 0.9) {
          throw new Error('Glove cut through the thumb pad');
        }
      }
    }
    for (const d of [near.thumb, near.f[0]]) for (const joint of d.j.slice(1)) {
      if (Math.hypot(joint.quaternion.y, joint.quaternion.z) > 0.001 || joint.rotation.x < 0 ||
          joint.rotation.x > (d === near.thumb ? 1.05 : 1.66)) throw new Error('Warrior finger twisted at the hinge');
    }
  }
  if (!(gap < 0.033)) throw new Error(`Fingers missed the pawn over ${over} by ${gap} m`);
}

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
    mouse('pointerdown', 'd2');
    await lab.step(60);
    checkGrip('d2', 'd2');
    mouse('pointermove', 'e5');
    await lab.step(28);
    checkGrip('d2', 'e5');
    mouse('pointerup', 'e5');
    await lab.until(() => !piecesMoving(), 120, 'Illegal drop never returned');
    if (chessMatch()?.game.last || pawn.position.distanceTo(start) > 0.0001) throw new Error('Illegal drop changed the position');
    await lab.step(32);
    mouse('pointerdown', 'd2');
    mouse('pointermove', 'd3');
    await lab.step(55);
    checkGrip('d2', 'd3');
    mouse('pointermove', 'd4');
    await lab.step(25);
    checkGrip('d2', 'd4');
    const over = squareWorld(squareAt('d4'));
    const ring = G.scene.children.some(m => m.name.startsWith('chess mark ') &&
      m.position.distanceTo(over) < 0.004 && m.scale.x > BOARD.sq * 0.5);
    if (!ring || chessMatch()?.game.last || !G.player.sitting.sat) throw new Error('Expected the legal ring while holding d2 over d4');
  },
  async check(canary, lab) {
    const report = await screenShown('chess', {
      named: 'Placing a pawn', root: '#chess', box: '#chess .ch-box',
      controls: '#chess .ch-eye, #chess .ch-min, #chess .ch-x, #chess .ch-view, #chess .btn', least: 5,
    }, canary, lab);
    const j = G.player.model.joints!;
    const arm = [j.shoulderL, j.elbowL, j.handL].map(joint =>
      -joint.getWorldPosition(new Vec3()).applyMatrix4(G.camera.matrixWorldInverse).z);
    const clearance = Math.min(...arm) - G.camera.near;
    report.lines.push('Arm clearance from near plane ' + clearance.toFixed(3) + ' m');
    if (clearance < 0.08) report.problems.push('Camera slices through the reaching arm');
    for (const hand of [j.handL, j.handR]) {
      const p = hand.getWorldPosition(new Vec3()).project(G.camera);
      report.lines.push(`Wrist in Seat at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`);
      if (!G.player.obj.visible || Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z > 1) report.problems.push('Hand outside Seat view');
    }
    return report;
  },
  pictures: async lab => {
    const at = pieceOn(squareAt('d2'))!.getWorldPosition(new Vec3());
    at.y += 0.064;
    return [lab.picture('chess-grip', ['right', 'front', 'left', 'rightHigh'], ['Pawn held over d4'], { at, distance: 0.26 })];
  },
  canary: caught(SCREEN_CANARY),
  async close(lab) {
    const pawn = pieceOn(squareAt('d2'))!;
    mouse('pointerup', 'd4');
    await lab.until(() => !piecesMoving(), 120, 'Pawn never landed');
    if (chessMatch()?.game.last?.to !== squareAt('d4') || pieceOn(squareAt('d4')) !== pawn ||
      pawn.getWorldPosition(new Vec3()).distanceTo(squareWorld(squareAt('d4'))) > 0.001) throw new Error('Pawn missed d4');
    await lab.step(50);
    await closeChess(lab);
    if (viewMode() !== 'first') throw new Error('Did not return to first person');
    await lab.until(viewSettled, 120, 'First person never resumed');
    await toView(lab, 'top');
  },
};
export default STATE;
