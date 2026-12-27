// The page keeps his left hand on the jug. His right hand works on the bare planks beside the runner.
import { Vec3, type Node } from '../../engine/api/index.ts';
import { clamp, smooth, TAU } from '../../util';
import { keepApart } from '../rooms';
import type { Body, Doing } from './folk';
import { restOn } from './handwork';
import { board, fine, framed } from './joinery';
import type { CastleMats } from './mats';

const up = new Vec3(0, 1, 0);
const ease = (value: number) => smooth(clamp(value, 0, 1));
const folded = { x: 0.397, z: 3.084, high: 0.021 };
const boardAt = { x: 0.336, z: 3.045, turn: -0.41, high: 0.018 };

export function wipingCloth(table: Node, mats: CastleMats, top: number): void {
  const cloth = framed(table, folded.x, top, folded.z);
  cloth.name = 'folded wiper';
  keepApart(cloth);
  board(cloth, 0.132, 0.012, 0.166, 0, 0, 0, mats.canvas, { ease: 0.005 });
  board(cloth, 0.127, folded.high - 0.01, 0.157, -0.002, 0.01, 0.003, mats.canvas, { ease: 0.005 });
  for (const z of [-0.063, -0.052]) fine(board(cloth, 0.122, 0.002, 0.005, -0.002, folded.high - 0.001, z, mats.blue, { ease: 0 }));
}

/** A shallow wooden trencher with a dark raised rim. */
export function trencher(table: Node, mats: CastleMats, top: number): void {
  const plate = framed(table, boardAt.x, top, boardAt.z, boardAt.turn);
  plate.name = 'east trencher';
  keepApart(plate);
  board(plate, 0.246, boardAt.high, 0.176, 0, 0, 0, mats.planks, { ease: 0.007 });
  for (const side of [-1, 1]) {
    board(plate, 0.24, 0.009, 0.012, 0, 0.015, 0.078 * side, mats.timber, { ease: 0.004 });
    board(plate, 0.012, 0.009, 0.146, 0.114 * side, 0.015, 0, mats.timber, { ease: 0.004 });
  }
}

export class TableService {
  private readonly cloth: Node;
  private readonly plate: Node;
  private aligned = false;
  private checking = false;
  private readonly surface = { at: new Vec3(), normal: up };
  private readonly fingers = new Vec3();
  private readonly wrist = new Vec3();
  private press = 0;
  occupied = false;

  constructor(room: Node) {
    this.cloth = room.getObjectByName('folded wiper')!;
    this.plate = room.getObjectByName('east trencher')!;
  }

  reach(body: Body, u: number, doing: Doing, start: Vec3): void {
    const { wrist, surface, fingers } = this;
    const phase = Math.min(u, 1 - u);
    const reach = ease(phase / 0.18);
    this.press = ease((phase - 0.105) / 0.072);
    this.occupied = phase > 0.12;
    if (body.root.position.x < 0) this.wipe(u);
    else this.straighten(u);
    const scale = body.root.scale.y * body.hands.R.vis.scale.x;
    wrist.copy(surface.at).addScaledVector(fingers, -0.164 * scale).y += 0.043 * scale;
    doing.right = body.root.worldToLocal(wrist).lerp(start, 1 - reach);
    doing.right.y += 0.085 * Math.sin(Math.PI * reach);
    doing.look = surface.at;
    doing.lean = 0.096 + 0.31 * reach;
    doing.turn = -0.12 * reach;
    doing.gripped = true;
  }

  private wipe(u: number): void {
    const { cloth, surface, fingers } = this;
    // Two overlapping passes, with a shorter stroke back along the near edge of the table.
    const stroke = ease((u - 0.2) / 0.6) * TAU;
    cloth.position.x = folded.x - 0.127 * Math.sin(stroke) ** 2;
    cloth.position.z = folded.z - 0.028 * Math.sin(stroke * 0.5) ** 2 + 0.009 * Math.sin(2 * stroke);
    cloth.rotation.y = 0.065 * Math.sin(2 * stroke);
    cloth.localToWorld(surface.at.set(0, folded.high, 0.004));
    fingers.set(0.16, 0, -1).transformDirection(cloth.matrixWorld);
  }

  private straighten(u: number): void {
    const { plate, surface, fingers } = this;
    if (u < 0.2) this.checking = this.aligned;
    // On later rounds he checks the near edge. Leave the dish where he put it.
    const slide = ease((u - 0.26) / 0.45);
    if (!this.checking) {
      plate.rotation.y = boardAt.turn * (1 - slide);
      if (slide === 1) this.aligned = true;
    }
    const x = this.checking ? -0.044 + 0.088 * slide : 0.018;
    plate.localToWorld(surface.at.set(x, boardAt.high, 0.035));
    fingers.set(0.27, 0, -1).transformDirection(plate.matrixWorld);
  }

  hands(body: Body): void {
    if (this.press) restOn(body.hands.R, this.fingers, this.surface, this.press);
  }
}
