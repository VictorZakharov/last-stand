// The board opened by a hero sat beside it, and by one sat at it: his body shows whenever the camera is outside his
// head. From play: "mage sitting at table with only hands, no body": sat on the stool at the board's side, the Seat
// view looks from white's chair, and hid his body as if from his own eyes, his staff left in the air behind him.
import { Mesh, Node, Vec3 } from '../../../../src/engine/api/index.ts';
import { HIDDEN_LAYER } from '../../../../src/core/layers';
import { putByOf } from '../../../../src/entities/viewModel';
import { G } from '../../../../src/state';
import { chessTable, seatSpot } from '../../../../src/world/chessTable';
import { chessOpen } from '../../../../src/ui/screens/chess/chess';
import { pointsOver } from '../../../pose/touch';
import { goInto, standAt } from '../decorStand';
import { caught, type Steps } from '../uiKit';
import type { Lab, Pictured } from '../lab';
import { closeChess, sitFromDoor } from './chess';

/** as far as this from his neck the camera is outside his head and shoulders, and sees him whole (m) */
const OUTSIDE = 0.4;
/** frames a view takes to settle, and the most he may take to be sat */
const VIEW_FRAMES = 100;
const SAT_FRAMES = 1200;

const bodiless = { name: 'without a body', what: 'read him as if his body were hidden in every view' };
const pictures: Pictured[] = [];
let lines: string[] = [];
let problems: string[] = [];
let seen: { where: string; away: number; hidden: boolean }[] = [];

/** Whether every mesh of `part` is on the layer no camera draws. */
function unseen(part: { traverse(visit: (node: object) => void): void }): boolean {
  let all = true;
  part.traverse((node) => {
    if ((node as Mesh).isMesh && !(node as Mesh).layers.isEnabled(HIDDEN_LAYER)) all = false;
  });
  return all;
}

/** The middle of `points`, `node`'s own, in the world. */
const middleOf = (points: Vec3[], node: Node): Vec3 => points
  .reduce((sum, point) => sum.add(point), new Vec3())
  .multiplyScalar(1 / points.length)
  .applyMatrix4(node.matrixWorld);

/** How far behind his chest the middle of each piece he has put by is (m: ahead of it, less than none), by its name. */
function behindHim(): { name: string; behind: number }[] {
  const { model } = G.player;
  const chest = model.joints!.spine;
  model.root.updateMatrixWorld(true);
  const held = (model.stows?.() ?? []).map(({ node }) => node);
  return [...held, ...putByOf(model)].map((node) => {
    const middle = model.root.worldToLocal(middleOf(pointsOver(node), node));
    const back = model.root.worldToLocal(chest.getWorldPosition(new Vec3()));
    return { name: node.name || 'weapon', behind: back.z - middle.z };
  });
}

/** This view read: how far the camera is from his neck, whether his body shows, and what he has put by with it. */
async function readView(lab: Lab, where: string): Promise<void> {
  const { model } = G.player;
  const away = model.joints!.neck.getWorldPosition(new Vec3()).distanceTo(G.camera.position);
  const hidden = unseen(model.joints!.neck);
  seen.push({ where, away, hidden });
  const { sat, pose } = G.player.sitting;
  const gear = behindHim();
  if (!gear.length) problems.push(`${where}: he carries nothing, so nothing was read of it`);
  for (const { name, behind } of gear) {
    const said =
      `${where}: his ${name} ${(behind * 100).toFixed(0)} cm behind his chest (${sat ? 'sat' : 'not sat'}, ` +
      `${pose?.motion ?? 'no motion'} ` +
      `at ${pose?.at?.toFixed(2) ?? '-'} s)`;
    lines.push(said);
    if (behind < 0) problems.push(said);
  }
  lines.push(`${where}: the camera ${away.toFixed(2)} m from his neck, his body ${hidden ? 'hidden' : 'shown'}`);
  const loose = hidden ? putByOf(model).filter((node) => !unseen(node)) : [];
  if (loose.length) problems.push(`${where}: what he has put by shows without him`);
  pictures.push(await lab.screen(where.replaceAll(' ', '-')));
}

/** He sits down on the stool at the board's side, which opens it. */
async function sitBeside(lab: Lab): Promise<void> {
  const { player } = G;
  const stool = chessTable()?.wings?.[0];
  const spot = stool && seatSpot(stool);
  if (!spot) throw new Error('no way to sit on the stool beside the board');
  await standAt(lab, spot.fx, spot.fz, spot.yaw);
  player.sitting.takeSeat(player, spot);
  await lab.until(() => player.sitting.sat && chessOpen(), SAT_FRAMES, 'He never sat beside the board');
}

/** Each of these views from where he sits, read. */
async function readViews(lab: Lab, where: string): Promise<void> {
  for (const view of ['side', 'opponent', 'seat']) {
    document.querySelector<HTMLElement>(`#chess [data-view="${view}"]`)!.click();
    await lab.step(VIEW_FRAMES);
    await readView(lab, `${where}, ${view}`);
  }
}

const STATE: Steps = {
  order: 76,
  async open(lab) {
    pictures.length = 0;
    lines = [];
    problems = [];
    seen = [];
    await goInto(lab, 'tavern');
    await sitBeside(lab);
    await readViews(lab, 'beside the board');
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.until(() => !chessOpen() && !G.player.sitting.seat, SAT_FRAMES, 'He never got up from beside the board');
    await sitFromDoor(lab);
    await readViews(lab, 'at the board');
  },
  pictures: async () => pictures,
  async check(canary) {
    const wrong = seen.filter(({ away, hidden }) => (hidden || canary) && away > OUTSIDE);
    const bodies = wrong.map(({ where, away }) => (
      `${where}: hands without a body, the camera ${away.toFixed(2)} m from his neck`));
    return { lines, problems: [...problems, ...bodies] };
  },
  close: closeChess,
  canary: caught(bodiless),
};
export default STATE;
