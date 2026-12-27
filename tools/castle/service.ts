// Follow both ends of the stream, using the actual drawn spout and the liquid in each cup.
import { KEEP_HANDS, KEEP_PLACES, SERVING_CUP } from '../../src/data/castleKeep';
import { Node, Vec3, World, type Mesh } from '../../src/engine/api/index.ts';
import { preloadHands } from '../../src/entities/models/hands';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { Company } from '../../src/world/castle/company';
import { hallTable } from '../../src/world/castle/hallPieces';
import { castleMats } from '../../src/world/castle/mats';
import { keepRelief } from '../../src/world/castle/storey';
import { setRelief } from '../../src/world/ground';

export function hallService(room: Node) {
  const page = room.children.find(n => n.name === 'castle page')!;
  const jug = page.getObjectByName('serving pitcher')!;
  const stream = page.getObjectByName('pouring water')!;
  const cups = ['west', 'east'].map(side => ({
    side, liquid: room.getObjectByName(side + ' cup')!, pulses: 0, frames: 0, low: Infinity, high: -Infinity,
    radius: 0, start: 0, end: 0, spill: 0,
  }));
  // The most drawn-out vertex is at the centre of the pitcher's pinched lip.
  const spout = new Vec3(), v = new Vec3(), center = new Vec3(), lip = new Vec3(), foot = new Vec3();
  const outline: Vec3[] = [];
  let clearance = Infinity, when = '';
  jug.traverse(node => {
    if (!(node as Mesh).isMesh) return;
    const p = (node as Mesh).geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      jug.worldToLocal(node.localToWorld(v.set(p.getX(i), p.getY(i), p.getZ(i))));
      if (v.z > 0.05) outline.push(v.clone());
      if (v.y > 0.12 && v.z > spout.z) spout.copy(v);
    }
  });
  if (spout.z < 0.17) throw Error('Missing pitcher lip');
  let pouring = false, leak = 0;
  function sample() {
    const cup = cups[Number(page.position.x > 0)];
    cup.liquid.getWorldPosition(center);
    cup.low = Math.min(cup.low, center.y);
    cup.high = Math.max(cup.high, center.y);
    if (page.userData.action === 'serve') {
      jug.updateWorldMatrix(true, false);
      for (const vertex of outline) {
        v.copy(vertex).applyMatrix4(jug.matrixWorld);
        const dr = Math.hypot(v.x - center.x, v.z - center.z) - SERVING_CUP.radius;
        const dy = v.y - SERVING_CUP.level - 0.004;
        const distance = Math.max(dr, dy);
        if (distance < clearance) {
          clearance = distance;
          when = cup.side + ' ' + page.userData.phase.toFixed(3);
        }
      }
    }
    if (stream.visible) {
      if (page.userData.action !== 'serve') leak++;
      if (!pouring) cup.pulses++;
      cup.frames++;
      jug.localToWorld(lip.copy(spout));
      if (jug.localToWorld(v.set(0, 0.13, 0.1)).y < lip.y + 0.04) leak++;
      cup.start = Math.max(cup.start, stream.localToWorld(v.set(0, 0.5, 0)).distanceTo(lip));
      stream.localToWorld(foot.set(0, -0.5, 0));
      cup.end = Math.max(cup.end, Math.abs(foot.y - center.y));
      cup.radius = Math.max(cup.radius, Math.hypot(foot.x - center.x, foot.z - center.z));
      // Check the stream where it passes the rim, including the width of the stream.
      const fraction = (SERVING_CUP.level + 0.004 - foot.y) / (lip.y - foot.y);
      v.copy(foot).lerp(lip, fraction);
      cup.spill = Math.max(cup.spill, Math.hypot(v.x - center.x, v.z - center.z) + 0.009 * stream.scale.x);
    }
    pouring = stream.visible;
  }
  function report(measured: string[], faults: string[]) {
    for (const c of cups) {
      measured.push(`Service ${c.side} ${c.pulses} pours, ${c.frames} frames, liquid ${c.low.toFixed(3)} to ${c.high.toFixed(3)}, gap ${c.start.toFixed(4)} / ${c.end.toFixed(4)}, rim ${c.spill.toFixed(3)}`);
      if (c.pulses !== 1 || c.frames < 15 || c.start > 0.002 || c.end > 0.002 || c.radius > 0.022 || c.spill > SERVING_CUP.radius - 0.006
        || c.high > SERVING_CUP.level + 0.001 || c.high - c.low < 0.032) faults.push('Spill or unfilled cup ' + c.side);
    }
    measured.push(`Service pitcher clearance ${clearance.toFixed(4)} ${when}`);
    if (clearance < 0.008 || !Number.isFinite(clearance)) faults.push('Pitcher through cup');
    if (leak) faults.push('Flow during walk or with the spout up');
  }
  return { sample, report };
}

export async function service() {
  G.scene = new World();
  G.player = { pos: { x: 0, z: 0 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: 'castleKeep' } as unknown as typeof G.arena;
  holdHour(10);
  setRelief(keepRelief());
  await preloadHands();
  const group = new Node(), mats = castleMats(true);
  for (const [i, [x, z]] of [KEEP_PLACES.tableWest, KEEP_PLACES.tableEast].entries()) {
    const node = new Node();
    group.add(node);
    node.position.set(x, 0, z);
    hallTable(node, mats, 6.4, i ? 9 : 5);
  }
  const company = new Company({ group, storey: new Node(), mats, obstacles: [] });
  for (const wait of company.seating(KEEP_HANDS.filter(person => person.livery === 'page' && !person.up), [])) await wait;
  const page = group.getObjectByName('castle page')!;
  const work = hallService(group);
  const measured: string[] = [], faults: string[] = [];
  let last = '';
  for (let frame = 1; frame <= 66 * 30; frame++) {
    G.time = frame / 30;
    company.update(1 / 30, G.time);
    if (page.userData.task !== last) {
      last = page.userData.task;
      if (last) measured.push(`${G.time.toFixed(2)} s  ${last}`);
    }
    work.sample();
  }
  work.report(measured, faults);
  return { measured, faults };
}
