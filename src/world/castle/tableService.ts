// The page keeps his left hand on the jug. His right hand works on the bare planks beside the runner.
import { Vec3, type Node } from '../../engine/api/index.ts';
import { clamp, smooth, TAU } from '../../util';
import { keepApart } from '../rooms';
import type { Body, Doing } from './folk';
import { board, framed } from './joinery';
import { kitchenHand } from './kitchenHand';
import type { CastleMats } from './mats';

const up = new Vec3(0, 1, 0);
const ease = (value: number) => smooth(clamp(value, 0, 1));
const folded = { x: 0.397, z: 3.084, high: 0.021 };
/** Keep the loose end back from the pitcher as it comes off his sleeve. */
export const DRAPE = 0.435;
/** Part of the wipe spent reaching to or returning from the table. */
export const CLOTH_DOWN = 0.245;
const boardAt = { x: 0.336, z: 3.045, turn: -0.41, high: 0.018 };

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
  private readonly table: Node;
  private readonly fold = new Vec3();
  private readonly jug = new Vec3();
  private readonly pickup = new Vec3();
  carrying = 0;
  flat = 0;
  readonly centre = new Vec3();
  private readonly plate: Node;
  private aligned = false;
  private checking = false;
  private readonly surface = { at: new Vec3(), normal: up };
  private readonly fingers = new Vec3();
  private readonly wrist = new Vec3();
  private press = 0;
  private readonly pressWith: ReturnType<typeof kitchenHand>;
  occupied = false;

  constructor(room: Node, body: Body) {
    this.pressWith = kitchenHand(body.hands.R);
    this.table = room.getObjectByName('west setting')!;
    this.plate = room.getObjectByName('east trencher')!;
  }

  reach(body: Body, u: number, doing: Doing, start: Vec3): void {
    const { wrist, surface, fingers } = this;
    const phase = Math.min(u, 1 - u);
    const reach = ease(phase / 0.18);
    this.press = ease((phase - 0.105) / 0.072);
    this.occupied = phase > 0.12;
    this.carrying = this.flat = 0;
    if (body.root.position.x < 0) return this.wipe(body, u, doing, start);
    this.straighten(u);
    const scale = body.root.scale.y * body.hands.R.vis.scale.x;
    wrist.copy(surface.at).addScaledVector(fingers, -0.164 * scale).y += 0.043 * scale;
    doing.right = body.root.worldToLocal(wrist).lerp(start, 1 - reach);
    doing.right.y += 0.085 * Math.sin(Math.PI * reach);
    doing.look = surface.at;
    doing.lean = 0.096 + 0.31 * reach;
    doing.turn = -0.12 * reach;
    doing.gripped = true;
  }

  private wipe(body: Body, u: number, doing: Doing, start: Vec3): void {
    const { table, surface, fingers, fold, wrist } = this;
    const phase = Math.min(u, 1 - u);
    const reach = ease(phase / 0.075);
    // Take the cloth just as the other arm finishes presenting it. Use
    // the whole approach to the first stroke, and reverse it on the way back.
    const transfer = ease((phase - 0.077) / (CLOTH_DOWN - 0.077));
    this.carrying = ease((phase - 0.067) / 0.022);
    this.flat = ease((phase - 0.109) / 0.102);
    this.press = ease((phase - 0.022) / 0.05);
    this.occupied = phase > 0.045;
    // Bring the pitcher arm in before taking the fold with the free hand.
    const present = reach * (1 - transfer);
    doing.left = this.jug.set(0.35 - 0.23 * present, 1.115 + 0.025 * present, 0.135 + 0.19 * present);
    body.j.elbowL.localToWorld(fold.set(0, -body.j.P.foreL * DRAPE, 0));
    fold.y += 0.066 * body.root.scale.y;
    // Two overlapping passes, with a shorter stroke back along the near edge of the table.
    const stroke = ease((u - CLOTH_DOWN) / (1 - 2 * CLOTH_DOWN)) * TAU;
    const x = folded.x - 0.127 * Math.sin(stroke) ** 2;
    const z = folded.z - 0.028 * Math.sin(stroke * 0.5) ** 2 + 0.009 * Math.sin(2 * stroke);
    table.localToWorld(surface.at.set(x, folded.high, z));
    surface.at.lerp(fold, 1 - transfer).y += 0.095 * Math.sin(Math.PI * transfer);
    this.pickup.set(-0.98, 0, -0.18);
    fingers.set(0.16, 0, -1).lerp(this.pickup, 1 - transfer).normalize();
    const scale = body.root.scale.x * body.hands.R.vis.scale.x;
    wrist.copy(surface.at).addScaledVector(fingers, -(0.135 + 0.029 * transfer) * scale).y += 0.043 * scale;
    doing.right = body.root.worldToLocal(wrist).lerp(start, 1 - reach);
    // Round the near side of the jug as the fingers come up to the linen.
    const arc = Math.sin(Math.PI * reach);
    wrist.y += 0.093 * arc;
    wrist.x -= 0.047 * arc;
    doing.lean = 0.48 * transfer;
    doing.turn = 0.27 * present - 0.12 * transfer;
    doing.look = surface.at;
    doing.gripped = true;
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
    this.pressWith(this.fingers, this.surface, this.press);
    if (this.carrying) body.hands.R.vis.localToWorld(this.centre.set(0, -0.135, -0.043));
  }
}
