// A single sheet clipped to the merchant's writing board. Use the same pen,
// letter strokes, three-finger pinch and desk return as the Marshal's orders.
import { COURT } from '../../data/castlePlan';
import { Node, Vec3 } from '../../engine/api/index.ts';
import { cylinder } from '../../engine/api/shapes/index.ts';
import { keepApart, mergeRoom } from '../rooms';
import { feather } from './clothing';
import { Laid } from './eased';
import type { Body, Doing } from './folk';
import { type Mark, row } from './ink';
import { RUNS } from './dayBook';
import { docket, SESSIONS, WRITING } from './inspection';
import { board, framed } from './joinery';
import { add, drum } from './kit';
import type { CastleMats } from './mats';
import { Quill } from './quill';
import { easeIn } from './unload';
import { vessel } from './wares';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const turn = -Math.PI / 2, up = V(0, 1, 0);
const writing = V(-0.35, -1, -0.39).normalize().applyAxisAngle(up, turn);
const parked = V(0.16, -1, 0.19).normalize().applyAxisAngle(up, turn);
const { x, z, top } = WRITING;
// Off centre by nine millimetres, the nib rests on the floor of the well
// while the shaft touches the near rim. Lift vertically before crossing it.
const well = V(x + 0.0249, COURT + top + 0.023, z + 0.2163);
export const PAPER = 0.019;
const line = (i: number) => -0.067 + 0.025 * i;

/** The beam carries its own graduated rule. The moving brass index on the
 * poise sits below the value, leaving the numerals visible above the hand. */
export function graduations(rod: Node, poise: Node, mats: CastleMats) {
  const rule = framed(rod, -0.086, 0.15, 0.018);
  board(rule, 0.493, 0.063, 0.018, -0.17, -0.03, 0.011, mats.timber);
  board(rule, 0.481, 0.054, 0.003, -0.17, -0.026, 0, mats.page);
  for (const x of [0.056, -0.39]) board(rule, 0.014, 0.128, 0.014, x, -0.135, 0.007, mats.iron);
  for (let i = 0; i <= 24; i++) {
    board(rule, 0.0024, i % 4 ? 0.008 : 0.016, 0.002, -i * 0.014, -0.025, -0.002, mats.iron);
    if (i % 4) continue;
    const text = i ? String(i) : 'kg  0';
    const laid = new Laid();
    const width = (i ? 0.021 * text.length : 0.063) / 0.52;
    row(text, width, 0.005, [], laid, true);
    const ink = add(rule, laid.geometry(), mats.dark, -i * 0.014 + width * 0.48 + (i ? 0 : 0.021), 0.002, -0.0024);
    ink.rotation.set(Math.PI / 2, Math.PI, 0, 'YXZ');
    ink.scale.y = ink.scale.z = 1.36;
    ink.castShadow = false;
  }
  const index = board(poise, 0.007, 0.091, 0.006, 0, 0.04, 0.008, mats.madder);
  index.name = 'scale index';
  keepApart(index);
}

function entry(tablet: Node, mats: CastleMats, text: string, i: number) {
  const path: Mark[] = [];
  const laid = new Laid();
  const width = Math.min(i ? 0.208 : 0.178, 0.0138 * text.length);
  row(text, width / 0.52, line(i), path, laid, true);
  const ink = add(tablet, laid.geometry().toNonIndexed(), i === 3 || i === 6 && text[0] === 'R' ? mats.madder : mats.dark);
  ink.name = 'receipt ' + text;
  ink.position.set(-0.106 - width * 0.22 / 0.52, PAPER + 0.00056, 0);
  ink.castShadow = ink.visible = false;
  keepApart(ink);
  return {
    text,
    show(share: number, point?: Vec3) {
      const { count, x, z, lift } = path[Math.round(share * (path.length - 1))];
      ink.visible = count > 0;
      ink.geometry.setDrawRange(0, count);
      if (point) point.set(x + ink.position.x, PAPER + lift, z);
    },
  };
}

function stationery(ward: Node, mats: CastleMats, tablet: Node, body: Body) {
  const desk = framed(ward, x, COURT, z);
  desk.name = 'receipt desk';
  board(desk, 0.46, 0.052, 0.7, 0, top - 0.052, 0, mats.planks);
  for (const s of [-1, 1]) {
    board(desk, 0.354, 0.08, 0.066, 0, 0.11, 0.27 * s, mats.timber);
    for (const end of [-1, 1]) board(desk, 0.068, top - 0.052, 0.069, end * 0.17, 0, 0.27 * s, mats.beams);
  }
  vessel(desk, [[0, 0], [0.044, 0], [0.047, 0.04], [0.031, 0.062], [0.021, 0.062], [0.031, 0.023], [0, 0.023]],
    0.018, top, 0.222, mats.iron, 16);
  drum(desk, 0.023, 0.03, 0.017, 0.018, top + 0.023, 0.222, mats.dark);
  mergeRoom(desk);

  const paper = framed(tablet, 0, 0, 0);
  board(paper, 0.278, 0.016, 0.222, 0, 0, 0, mats.timber, { ease: 0.003 });
  const parchment = mats.page.clone();
  parchment.color.multiplyScalar(0.58);
  board(paper, 0.251, 0.003, 0.204, 0, 0.016, 0, parchment);
  board(paper, 0.122, 0.004, 0.014, 0, PAPER, -0.098, mats.copper);
  drum(paper, 0.013, 0.014, 0.004, 0.099, PAPER, -0.081, mats.madder, 12);
  for (let i = 0; i < 7; i++) board(paper, 0.221, 0.00023, 0.0008, 0, PAPER, line(i) + 0.009, mats.leather);
  mergeRoom(paper);
  const pen = framed(ward, 0, 0, 0);
  pen.name = 'inspection quill';
  pen.scale.setScalar(body.root.scale.y);
  const plume = framed(pen, 0, 0, 0);
  plume.rotation.z = -Math.PI / 2;
  feather(plume, mats, [V(-0.02, 0, 0), V(0.09, 0.006, 0), V(0.18, 0.022, 0), V(0.27, 0.052, 0)], 0.017);
  add(pen, cylinder(0.002, 0.004, 0.2, 6), mats.iron, 0, 0.06);
  keepApart(pen);
  return pen;
}

/** Drawing and reaching use the same local stroke index, even on a cold seek. */
export function waybill(ward: Node, mats: CastleMats, tablet: Node, body: Body) {
  const pen = stationery(ward, mats, tablet, body);
  const quill = new Quill();
  const point = new Vec3(), scratch = new Vec3(), wrist = new Vec3(), axis = new Vec3();
  const samples = Array.from({ length: RUNS }, (_, i) => docket(i));
  const lines = samples[0].map((_, i) => [...new Set(samples.map(words => words[i]))]
    .filter(Boolean).map(text => entry(tablet, mats, text, i)));
  let index = -1;
  let words: string[] = [];
  let pinch = 0;
  let lift = 0;
  function park() {
    pen.position.copy(well).addScaledVector(parked, -0.16 * pen.scale.y);
    pen.quaternion.setFromUnitVectors(up, parked);
  }
  park();
  function reach(run: number, t: number, doing: Doing) {
    if (index !== run) words = docket(index = run);
    pinch = lift = 0;
    park();
    for (const session of SESSIONS) {
      const { first, start, end } = session;
      const last = words[session.last] ? session.last : first;
      const both = last > first;
      const active = t > start && t < end;
      const from = start + 1.82, to = end - 1.88;
      const split = from + (to - from) * (last === 6 ? 0.36 : 0.5);
      for (let i = first; i <= session.last; i++) {
        const lo = i > first ? split + 0.55 : from;
        const hi = i < last ? split - 0.55 : to;
        const share = Math.min(1, Math.max(0, (t - lo) / (hi - lo)));
        for (const line of lines[i]) {
          if (line.text === words[i]) line.show(share, active ? (i === first ? point : scratch) : undefined);
          else line.show(0);
        }
      }
      if (!active) continue;
      if (both) {
        const back = easeIn(t, split - 0.55, split + 0.55);
        point.lerp(scratch, back).y += 0.032 * Math.sin(Math.PI * back);
      }
      tablet.localToWorld(point);
      const near = Math.min(t - start, end - t);
      const across = easeIn(near, 1.09, 1.69);
      lift = easeIn(near, 0.87, 1.08);
      pinch = easeIn(near, 0.42, 0.82);
      axis.copy(parked).lerp(writing, across).normalize();
      point.lerp(well, 1 - across).y += lift * 0.078 *
        (1 - easeIn(near, 1.3, t - start < end - t ? 1.82 : 1.88));
      quill.reach(body, point, axis, wrist, 0.063, turn);
      wrist.y += 0.048 * (1 - pinch);
      wrist.x -= 0.12 * (1 - pinch);
      doing.look = point;
      doing.gripped = true;
      doing.right = body.root.worldToLocal(wrist);
      doing.lean = 0.41 * easeIn(near, 0, 0.62);
      doing.turn = -0.04 * pinch;
    }
  }
  function hands() {
    if (pinch) quill.pose(body, lift ? pen : undefined, axis, pinch, 0.063);
  }
  return { reach, hands };
}
