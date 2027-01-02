// A line per freight round on the west end of Bram's workbench. The yard and
// the order use the same manifest. Leave the blade on the two leather saddles.
import { KEEP_PLACES } from '../../data/castleKeep';
import { Node, Vec3 } from '../../engine/api/index.ts';
import { keepApart, mergeRoom } from '../rooms';
import { ISSUE_RACK } from './armouryRack';
import { supplyRound } from './bayQueue';
import { armouryLoad, RECEIPT, RUNS } from './dayBook';
import { Laid } from './eased';
import type { Body, Doing } from './folk';
import { row, type Mark } from './ink';
import { board, framed } from './joinery';
import { add, drum } from './kit';
import type { CastleMats } from './mats';
import { quartermaster } from './quartermaster';
import { Quill } from './quill';
import type { Routine } from './routine';
import { easeIn } from './unload';
import { vessel } from './wares';
import { deskQuill } from './waybill';

const [bx, bz] = KEEP_PLACES.armourBench;
const up = new Vec3(0, 1, 0);
const writing = new Vec3(0.35, -1, 0.39).normalize();
const parked = new Vec3(-0.16, -1, -0.19).normalize();
const rest = new Vec3(-0.21, 1.04, 0.18);
const scale = 0.64, page = 0.014, columns = 2;
const baseline = (i: number) => -0.079 + (i % (RUNS / columns)) * 0.0144;

/** The next wagon's provision order, or the armoury request in place of roots. */
function request(i: number) {
  const { stock, orders } = quartermaster(i, RECEIPT.basket.weigh);
  return armouryLoad(orders[0].round) ?? 'Flour ' + stock[1].ordered + '  Oil ' + stock[3].ordered;
}

function lines(book: Node, mats: CastleMats) {
  const ink = new Laid(), path: Mark[] = [], starts: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    const text = request(i);
    const start = path.length;
    starts.push(start);
    const width = Math.min(0.147, text.length * 0.011) / (scale * 0.52);
    row(text, width, baseline(i) / scale, path, ink, true, (i < RUNS / columns ? -0.158 : 0.009) / scale);
  }
  const letters = add(book, ink.geometry().toNonIndexed(), mats.dark);
  letters.scale.setScalar(scale);
  letters.position.y = page + 0.0005;
  letters.name = 'stores ink';
  letters.castShadow = false;
  keepApart(letters);
  return (i: number, f: number, tip: Vec3) => {
    const last = (starts[i + 1] ?? path.length) - 1;
    const { count, x, z, lift } = path[starts[i] + Math.round(f * (last - starts[i]))];
    letters.visible = count > 0;
    letters.geometry.setDrawRange(0, count);
    book.localToWorld(tip.set(scale * x, page + lift, scale * z));
  };
}

export class StoresBook {
  private readonly pen: Node;
  private readonly quill = new Quill();
  private readonly write: ReturnType<typeof lines>;
  private readonly well = new Vec3();
  private readonly axis = new Vec3();
  private readonly wrist = new Vec3();
  private readonly nib = new Vec3();
  private pinch = 0;
  private lifted = false;
  private round = -1;
  private signed = -1;
  private kit?: ReturnType<typeof armouryLoad>;
  private signing = false;
  occupied = false;

  constructor(private body: Body, group: Node, mats: CastleMats) {
    const y = body.root.position.y + 0.92;
    const book = framed(group, bx - 0.79, y, bz - 0.278, Math.PI);
    book.name = 'stores book';
    const binding = framed(book, 0, 0, 0);
    board(binding, 0.36, 0.01, 0.225, 0, 0, 0, mats.leather);
    board(binding, 0.34, 0.004, 0.208, 0, page - 0.004, 0, mats.page);
    board(binding, 0.002, 0.0003, 0.2, 0, page, 0, mats.madder);
    for (let i = 0; i < RUNS / columns; i++)
      board(binding, 0.33, 0.00022, 0.00056, 0, page, baseline(i) + 0.004, mats.leather);
    // On the near side of the book, in reach before the shoulder rolls
    // forward to write. The parked nib and the vessel share this offset.
    const pot = 0.235, near = 0.062;
    vessel(binding, [[0, 0], [0.044, 0], [0.047, 0.04], [0.031, 0.062], [0.021, 0.062],
      [0.031, 0.023], [0, 0.023]], pot, 0, near, mats.iron, 16);
    drum(binding, 0.023, 0.03, 0.017, pot, 0.023, near, mats.dark);
    mergeRoom(binding);
    keepApart(book);
    book.localToWorld(this.well.set(pot - 0.0057, 0.023, near - 0.0069));
    this.pen = deskQuill(group, mats, body, 'stores quill');
    this.write = lines(book, mats);
    this.park();
  }

  private park() {
    this.pen.position.copy(this.well).addScaledVector(parked, -0.16 * this.pen.scale.y);
    this.pen.quaternion.setFromUnitVectors(up, parked);
  }

  private ready({ index, time, open }: ReturnType<typeof supplyRound>) {
    return open && time >= RECEIPT.basket.weigh && this.signed !== index;
  }

  due(hour: number) {
    return this.ready(supplyRound(hour));
  }

  inspection(hour: number) {
    const { index, open, time } = supplyRound(hour);
    this.kit = open && time >= RECEIPT.chest.store ? armouryLoad(index) : undefined;
    return this.kit;
  }

  // Inspect in place. The serviceable hooks and the repair hooks belong to
  // the guard, so Bram looks along the delivered row with both hands free.
  checkRack(doing: Doing, t: number) {
    const height = this.kit === 'Shield' ? 1.97 : this.kit === 'Bracers' ? 1.63 : 1.1;
    const scan = easeIn(t, 0.65, 3.4) - 0.55 * easeIn(t, 3.7, 5.2);
    const lean = easeIn(t, 0.4, 1.3) * easeIn(5.6 - t, 0.4, 1.4);
    this.body.root.userData.task = 'Inspect Ironbridge ' + (this.kit ?? 'gear').toLowerCase();
    this.body.root.userData.phase = t / 5.6;
    doing.look = this.axis.set(ISSUE_RACK.x - 0.85 + scan * (height < 1.5 ? 1.16 : 1.46),
      height, ISSUE_RACK.z + ISSUE_RACK.reach);
    doing.lean = (height < 1.5 ? 0.16 : 0.05) * lean;
    doing.turn = (0.11 - scan * 0.21) * lean;
    doing.nod = 0.108 * Math.sin(Math.PI * easeIn(t, 4.15, 4.89));
    doing.left = doing.right = null;
  }

  reach(routine: Routine, doing: Doing, hour: number) {
    const working = routine.action === 'write';
    if (!this.occupied) {
      const delivery = supplyRound(hour);
      const { index, open } = delivery;
      const round = open ? index : RUNS - 1;
      // The escorted cart can take over the same morning slot. A signed
      // line for the earlier load must not predate this cart at the scales.
      const early = open && delivery.time < RECEIPT.basket.weigh && this.signed === round;
      if (this.round !== round || early || (!open && this.signed !== round)) {
        this.round = round;
        this.signed = open ? round - 1 : round;
        this.write(round, open ? 0 : 1, this.nib);
      }
      // The next bell can sound during the walk from the hooks. Read
      // back the last entry until this load has actually been weighed.
      this.signing = working && this.ready(delivery);
    }
    this.occupied = working;
    this.pinch = 0;
    if (!working) return;
    const { elapsed: t, duration } = routine;
    const near = Math.min(t, duration - t);
    const engage = easeIn(near, 0.12, 0.91);
    const { body, nib, axis, wrist } = this;
    doing.roll = doing.turn = doing.glance = doing.nod = 0;
    doing.right = rest;
    doing.left = null;
    doing.lean = 0.17 * engage;
    doing.look = nib;
    if (!this.signing) {
      if (this.signed >= 0) this.write(this.signed, 1, nib);
      body.root.userData.task = this.signed >= 0 ? 'Read back the stores order' : 'Check the empty stores book';
      return;
    }
    this.write(this.round, easeIn(t, 2.4, duration - 2.4), nib);
    this.park();
    const across = easeIn(near, 1.58, 2.35);
    const lift = easeIn(near, 1.24, 1.57);
    this.lifted = lift > 0;
    this.pinch = easeIn(near, 0.94, 1.21);
    axis.copy(parked).lerp(writing, across).normalize();
    nib.lerp(this.well, 1 - across).y += 0.082 * lift * (1 - easeIn(near, 1.89, 2.4));
    this.quill.reach(body, nib, axis, wrist, 0.063, -Math.PI);
    body.root.worldToLocal(wrist).lerp(rest, 1 - engage);
    wrist.y += 0.099 * Math.sin(Math.PI * engage);
    doing.right = wrist;
    // Reach the far edge of either page from the shoulder, before the
    // nib touches down. Keep the nearer lines and the inkwell relaxed.
    const far = 1 - easeIn(baseline(this.round), -0.079, 0.03);
    const stretch = far * easeIn(near, 1.24, 2);
    doing.lean = 0.37 * engage + 0.14 * stretch;
    doing.turn = (this.round < RUNS / columns ? 0.04 : 0.15) * stretch;
    doing.gripped = engage > 0;
    if (t >= duration - 1.2) this.signed = this.round;
  }

  hands() {
    if (this.pinch) this.quill.pose(this.body, this.lifted ? this.pen : undefined, this.axis, this.pinch, 0.063);
  }
}
