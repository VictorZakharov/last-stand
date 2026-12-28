// A small side shelf on the west newel keeps the water jug off the bridge and within the page's reach.
import { KEEP_PLACES, UPPER } from '../../data/castleKeep';
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { fistReach, hold, loosen, seatHeld } from '../../entities/models/hands';
import { clamp, smooth } from '../../util';
import { keepApart } from '../rooms';
import type { Body, Doing } from './folk';
import { board, fine } from './joinery';
import type { CastleMats } from './mats';
import type { Routine } from './routine';

export const INSET = 0.115;
export const SHELF = {
  x: -UPPER.edge - INSET - 0.248, y: UPPER.top + 0.96, z: UPPER.bridge[0] + INSET, width: 0.31, depth: 0.25,
};

export function pitcherShelf(rails: Node, mats: CastleMats): void {
  const { x, y, z, width, depth } = SHELF;
  board(rails, width, 0.038, depth, x, y - 0.038, z, mats.planks, { ease: 0.006 }).name = 'pitcher shelf';
  fine(board(rails, width - 0.014, 0.008, depth - 0.014, x, y - 0.046, z, mats.gold));
  for (const side of [-1, 1]) {
    const out = z + side * 0.066;
    board(rails, 0.26, 0.035, 0.033, x + 0.02, y - 0.08, out, mats.planks);
    board(rails, 0.035, 0.26, 0.033, x + 0.058, y - 0.295, out, mats.planks).rotation.z = Math.PI / 4;
  }
}

const up = new Vec3(0, 1, 0);
const ease = (t: number) => smooth(clamp(t, 0, 1));
const idle = new Vec3(0.245, 0.96, 0.13);

export class GalleryService {
  private readonly jug: Node;
  private readonly rest = new Vec3();
  private readonly wrist = new Vec3();
  private readonly offset = new Vec3();
  private readonly elbow = new Vec3();
  private readonly before = new Quat();
  private turn = 0;
  private open = 0;
  private readonly gaze = new Vec3();
  private readonly bridge = new Vec3(1.7, UPPER.top + 1.6, 4);
  occupied = false;

  constructor(body: Body, gallery: Node) {
    const jug = this.jug = body.root.getObjectByName('serving pitcher')!;
    jug.name = 'gallery pitcher';
    gallery.add(jug);
    keepApart(jug);
    const scale = body.root.scale.y;
    jug.scale.setScalar(scale);
    this.rest.set(SHELF.x - 0.026 - 0.1 * scale, SHELF.y + 0.12 * scale, SHELF.z);
    jug.position.copy(this.rest);
    jug.rotation.set(0, Math.PI / 2, 0);
  }

  reach(body: Body, { action, u }: Routine, doing: Doing): boolean {
    if (action === 'survey') {
      const { tableWest, tableEast } = KEEP_PLACES;
      const row = ease((u - 0.21) / 0.53);
      doing.look = this.gaze.set(tableWest[0] + row * (tableEast[0] - tableWest[0]), 0.9, tableWest[1]);
    }
    if (action !== 'toast') return false;
    const { wrist, rest, elbow, offset } = this;
    const phase = Math.min(u, 1 - u);
    const reach = ease(phase / 0.21);
    const lift = ease((phase - 0.235) / 0.2);
    const draw = ease((phase - 0.27) / 0.16);
    this.occupied = phase >= 0.215;
    this.turn = ease((phase - 0.025) / 0.118);
    this.open = 0.75 * ease((0.215 - phase) / 0.065);
    elbow.set(-1, 0, -0.24 - 0.18 * draw);
    fistReach(body.hands.L, up, elbow, 0.013, offset);
    wrist.copy(rest);
    wrist.y += 0.363 * lift;
    wrist.x += 0.067 * draw;
    wrist.z += 0.094 * draw;
    doing.look = this.gaze.copy(wrist).lerp(this.bridge, ease((phase - 0.29) / 0.13));
    doing.left = body.root.worldToLocal(wrist.sub(offset)).lerp(idle, 1 - reach);
    doing.left.y += 0.077 * Math.sin(Math.PI * reach);
    doing.right = null;
    doing.lean = reach * (0.126 - 0.116 * lift);
    doing.turn = 0.09 * reach;
    doing.gripped = true;
    return true;
  }

  hands(body: Body): void {
    const { jug } = this;
    const hand = body.hands.L;
    this.before.copy(hand.vis.quaternion);
    hold(hand, up, 0.013, this.elbow);
    if (!this.occupied) {
      hand.vis.quaternion.slerp(this.before, 1 - this.turn);
      loosen(hand, this.open);
      jug.position.copy(this.rest);
      return;
    }
    seatHeld(hand, jug, 0.013);
    jug.parent!.worldToLocal(body.j.handL.localToWorld(jug.position));
    // The arm can still be settling out of its swing as the hand closes.
    jug.position.y = Math.max(this.rest.y, jug.position.y);
  }
}
