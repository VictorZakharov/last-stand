// The castellan's desk, isolated for short rounds and sampled again with the whole ward.
import { CASTLE_FOLK } from '../../src/data/castle';
import { groundAt } from '../../src/data/castlePlan';
import { Node, Raycaster, Vec3, World } from '../../src/engine/api/index.ts';
import { preloadHands } from '../../src/entities/models/hands';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { castellansTable, DESK } from '../../src/world/castle/castellan';
import { Company } from '../../src/world/castle/company';
import { castleMats } from '../../src/world/castle/mats';
import { castleTalk } from '../../src/world/castle/talking';
import { wardRelief } from '../../src/world/castle/wardFloors';
import { setRelief } from '../../src/world/ground';

export function paperwork(room: Node) {
  const isolde = room.getObjectByName('castle castellan')!;
  const paper = room.getObjectByName('gate returns')!;
  const letter = room.getObjectByName('duty orders')!;
  const pen = room.getObjectByName('writing quill')!;
  const seal = room.getObjectByName('signet')!;
  const wax = room.getObjectByName('sealing wax')!;
  const star = room.getObjectByName('pressed star')!;
  const middle = isolde.getObjectByName('left middle fingertip')!;
  const size = new Vec3();
  let marked = 0, premature = false, hovering = 0;
  const ink = wax.getWorldPosition(new Vec3());
  ink.x += DESK.ink[0] - DESK.wax[0];
  ink.z += DESK.ink[1] - DESK.wax[1];
  ink.y += 0.048;
  const center = new Vec3(), here = new Vec3();
  const ray = new Raycaster(), point = new Vec3(), down = new Vec3(0, -1, 0);
  let strokes = 0, writing = 0, vertical = 0, lift = 0, first = Infinity, second = Infinity;
  let pressing = 0, stamped = 0, gap = Infinity;
  let miss = 0, depth = 0, jump = 0, when = '', parked = 0, visits = 0;
  const tools = [pen, seal].map(tool => ({ tool, previous: new Vec3(), tip: tool === pen ? 0.16 : 0.084 }));
  function above(sheet: Node): number {
    ray.set(point.addScaledVector(down, -0.12), down);
    return (ray.intersectObject(sheet)[0]?.distance ?? Infinity) - 0.12;
  }
  function sample() {
    const { action, phase } = isolde.userData;
    for (const { tool, previous, tip } of tools) {
      tool.localToWorld(here.set(0, tip, 0));
      if (previous.lengthSq() && previous.distanceTo(here) > jump) {
        jump = previous.distanceTo(here);
        when = tool.name + ' ' + action + '@' + phase.toFixed(3);
      }
      previous.copy(here);
    }
    if (action === 'inspect' || action === 'stamp' || action === 'turnPage') {
      visits++;
      if (pen.visible && pen.localToWorld(point.set(0, 0.16, 0)).distanceTo(ink) < 0.002) parked++;
    }
    if (action === 'write') {
      if (star.visible) premature = true;
      if (phase > 0.2) {
        middle.localToWorld(point.set(0, -middle.userData.length, 0));
        hovering = Math.max(hovering, Math.abs(above(paper) - middle.userData.radius * size.setFromMatrixScale(middle.matrixWorld).x));
      }
      pen.localToWorld(point.set(0, 0.16, 0));
      const z = point.z;
      const height = above(paper);
      if (phase > 0.45 && phase < 0.55) lift = Math.max(lift, height);
      if ((phase > 0.09 && phase < 0.42) || (phase > 0.58 && phase < 0.93)) {
        if (phase < 0.5) first = Math.min(first, z);
        else second = Math.min(second, z);
        vertical = Math.max(vertical, Math.abs(height));
        strokes++;
        if (pen.visible && Math.abs(height) < 0.003) writing++;
      }
    }
    if (action === 'stamp' && phase > 0.63 && star.visible) marked++;
    if (action === 'stamp' && phase > 0.43 && phase < 0.57) {
      if (star.visible) premature = true;
      seal.localToWorld(point.set(0, 0.084, 0));
      wax.localToWorld(center.set(0, 0.009, 0));
      miss = Math.max(miss, point.distanceTo(center));
      depth = Math.max(depth, Math.abs(above(wax)));
      seal.localToWorld(point.set(0, 0.084, 0));
      const height = above(letter);
      gap = Math.min(gap, height);
      pressing++;
      if (seal.visible && height >= 0.003 && height <= 0.012) stamped++;
    }
  }
  function report(measured: string[], faults: string[]) {
    measured.push(`Gate returns ${writing}/${strokes} nib gap ${vertical.toFixed(4)} m, lines ${(second - first).toFixed(3)} m, lift ${lift.toFixed(3)} m`);
    measured.push(`Seal on orders ${stamped}/${pressing}, above letter ${gap.toFixed(4)} m`);
    measured.push(`Seal off center ${miss.toFixed(4)} m, wax gap ${depth.toFixed(4)} m, max step ${jump.toFixed(3)} m ${when}`);
    measured.push(`Quill returned to the ink ${parked}/${visits}`);
    measured.push(`Printed star ${marked}, supporting finger gap ${hovering.toFixed(4)} m`);
    if (premature || marked < 25 || hovering > 0.008) faults.push('Seal impression or supporting hand');
    if (visits < 120 || parked !== visits) faults.push('Missing quill or quill in hand away from desk');
    if (miss > 0.003 || depth > 0.002 || jump > 0.07) faults.push('Loose tool or seal off wax');
    if (strokes < 80 || writing !== strokes || !(second - first > 0.018 && lift > 0.018 && lift < 0.06)) faults.push('Gate returns off paper');
    if (pressing < 14 || pressing !== stamped) faults.push('Seal missed orders');
  }
  return { sample, report };
}

export async function chancery() {
  G.scene = new World();
  G.player = { pos: { x: 0, z: 13 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: 'castle' } as unknown as typeof G.arena;
  holdHour(10);
  const floor = wardRelief();
  let step = floor.next();
  while (!step.done) step = floor.next();
  setRelief(step.value);
  await preloadHands();
  const group = new Node();
  const yard = { group, mats: castleMats(), obstacles: [], updaters: [], floorAt: groundAt };
  castellansTable(yard);
  const company = new Company(yard);
  for (const wait of company.seating([], CASTLE_FOLK.filter(person => person.id === 'castellan'))) await wait;
  const isolde = group.getObjectByName('castle castellan')!;
  const work = paperwork(group);
  const measured: string[] = [], faults: string[] = [];
  let last = '';
  const pauses = new Set(['write', 'stamp']);
  let elapsed = 0;
  function tick() {
    G.time = ++elapsed / 30;
    company.update(1 / 30, G.time);
    work.sample();
  }
  for (let frame = 1; frame <= 26 * 30; frame++) {
    tick();
    if (isolde.userData.task !== last) {
      last = isolde.userData.task;
      if (last) measured.push(`${G.time.toFixed(2)} s  ${last}`);
    }
    const { action, phase } = isolde.userData;
    if (phase < 0.36 || !pauses.delete(action)) continue;
    const previous = castleTalk.with;
    try {
      castleTalk.with = 'castellan';
      for (let i = 0; i < 24; i++) tick();
      if (isolde.userData.phase !== phase) faults.push('Lost place during ' + action);
    } finally {
      castleTalk.with = previous;
    }
  }
  if (pauses.size) faults.push('Skipped interruption');
  work.report(measured, faults);
  return { measured, faults };
}
