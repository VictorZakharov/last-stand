// Follow Needle's feet in Wren's own frame, on the glove and from takeoff to landing.
import { CASTLE_FOLK, FALCON_AT } from '../../src/data/castle';
import { fromWalls, groundAt, KEEP, KEEP_ROOF, RING, TOWER, WALLS } from '../../src/data/castlePlan';
import { Node, Vec3, World, type Mesh } from '../../src/engine/api/index.ts';
import { preloadHands } from '../../src/entities/models/hands';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { needle } from '../../src/world/castle/birds';
import { Company } from '../../src/world/castle/company';
import { FIST } from '../../src/world/castle/fist';
import { castleMats } from '../../src/world/castle/mats';
import { wardRelief } from '../../src/world/castle/wardFloors';
import { setRelief } from '../../src/world/ground';

export const block = new Vec3(FALCON_AT.x, groundAt(FALCON_AT.x, FALCON_AT.z) + 1.105, FALCON_AT.z);

export function falconry(room: Node) {
  const wren = room.getObjectByName('castle falconer')!;
  const bird = room.getObjectByName('Needle')!;
  const head = wren.getObjectByName('head pivot')!;
  const face = new Vec3(), v = new Vec3();
  let nearest = Infinity, near = '', flyingFrames = 0;
  const parts: Mesh[] = [];
  bird.traverse(part => { if ((part as Mesh).isMesh) parts.push(part as Mesh); });
  const last = new Vec3();
  let frames = 0, worst = 0, when = '', flights = 0, air = false, jump = 0, height = 0;
  let missed = 0, meals = 0, lead = 0, turns = 0;
  let clear = Infinity, hazard = '';
  // Allow the full span even in a bank. Use the highest battlement and include the projecting roof.
  function check(name: string, distance: number) {
    if (distance >= clear) return;
    clear = distance;
    hazard = name + ' at ' + bird.position.toArray().map(v => v.toFixed(2)).join(',');
  }
  function sample() {
    const { action, phase } = wren.userData;
    const at = bird.position;
    const gap = at.distanceTo(FIST.at);
    const above = at.y - FIST.at.y;
    const x = Math.abs(at.x - KEEP.x), z = Math.abs(at.z - KEEP.z);
    check('keep', Math.max(x - KEEP.half - 0.85, z - KEEP.deep - 0.85, at.y - KEEP_ROOF - 1.8));
    check('turret', Math.max(Math.hypot(x - KEEP.turret.x, z - KEEP.turret.z) - KEEP.turret.r - 0.36, at.y - KEEP_ROOF - (at.z > KEEP.z ? 10.5 : 2.6)));
    check('curtain', Math.max(fromWalls(at.x, at.z), at.y - WALLS.top - 1));
    for (const [tx, tz] of RING) check('wall tower', Math.max(Math.hypot(at.x - tx, at.z - tz) - TOWER.r - TOWER.over, at.y - WALLS.top - 6));
    head.localToWorld(face.set(0, 0.095, 0.036));
    if (at.distanceTo(face) < 0.95 && gap > 0.002) {
      flyingFrames++;
      bird.updateWorldMatrix(true, true);
      for (const part of parts) {
        let parent: Node | null = part;
        while (parent && parent !== bird && parent.visible) parent = parent.parent;
        if (parent !== bird) continue;
        const p = part.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(part.matrixWorld);
          const clearance = face.distanceTo(v) - 0.135;
          if (clearance < nearest) {
            nearest = clearance;
            near = action + ' ' + phase.toFixed(3);
          }
        }
      }
    }
    if (frames++) jump = Math.max(jump, last.distanceTo(at));
    last.copy(at);
    height = Math.max(height, above);
    if (action === 'feed' || action === 'glove' || action === 'knot') {
      if (action === 'feed') meals++;
      if (gap > 0.002) missed++;
      if (!when || worst < gap) {
        worst = gap;
        when = action + ' ' + phase.toFixed(3);
      }
    }
    if (action === 'shade' && phase > 0.25 && phase < 0.75) {
      turns++;
      if (above < 2) lead++;
    }
    if (!air && above > 2) flights++;
    air = above > 2;
  }
  function report(measured: string[], faults: string[]) {
    measured.push(`Needle ${flights} flights, high ${height.toFixed(2)}, largest step ${jump.toFixed(3)} m, ${lead}/${turns} false climbs`);
    measured.push(`Needle ${meals} feeding frames, ${missed} off the cuff, max ${worst.toFixed(4)} m at ${when}`);
    measured.push(`Needle face clearance ${nearest.toFixed(4)} at ${near}, ${flyingFrames} frames`);
    measured.push(`Needle flight clearance ${clear.toFixed(3)} m from ${hazard}`);
    if (clear < 0.65) faults.push('Falcon flew too close to the masonry');
    if (flyingFrames < 10 || nearest < 0.025) faults.push('Falcon clipped Wren on landing or takeoff');
    if (flights < 2 || height < 20 || jump > 0.72 || lead || turns < 90) faults.push('Falcon flight or false climb');
    if (meals < 175 || missed) faults.push('Handled the falcon while away');
  }
  return { sample, report };
}

export async function hawking() {
  G.scene = new World();
  G.player = { pos: { x: 0, z: 13 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: 'castle' } as unknown as typeof G.arena;
  const floor = wardRelief();
  let step = floor.next();
  while (!step.done) step = floor.next();
  setRelief(step.value);
  await preloadHands();
  const measured: string[] = [], faults: string[] = [];
  const mats = castleMats();
  for (const hour of [10, 1]) {
    holdHour(hour);
    const group = new Node(), falcon = needle(group);
    const company = new Company({ group, mats, obstacles: [], floorAt: groundAt });
    for (const wait of company.seating([], CASTLE_FOLK.filter(person => person.id === 'falconer'))) await wait;
    const wren = group.getObjectByName('castle falconer')!;
    const work = falconry(group);
    let last = '', gap = 0;
    for (let frame = 0; frame < (hour === 10 ? 90 : 42) * 30; frame++) {
      G.time = (frame + 1) / 30;
      company.update(1 / 30, G.time, falcon.at);
      falcon.update(G.time, 1 / 30);
      if (hour === 1) {
        gap = Math.max(gap, falcon.at.distanceTo(block));
        continue;
      }
      work.sample();
      if (wren.userData.task === last) continue;
      last = wren.userData.task;
      if (last && G.time < 45) measured.push(`${G.time.toFixed(2)} s  ${last}`);
    }
    if (hour === 10) {
      work.report(measured, faults);
      // Wren leaves just as Needle makes the last approach to the glove.
      let jumped = 0;
      const last = falcon.at.clone();
      for (let frame = 0; frame < 32 * 30; frame++) {
        if (frame === 26 * 30) {
          if (!(falcon.at.y > block.y + 1 && FIST.held)) faults.push('Missed the descent at supper');
          // The full ward checks the shift itself. Withdraw the glove at the difficult instant here.
          FIST.held = false;
        }
        G.time += 1 / 30;
        if (frame < 26 * 30) company.update(1 / 30, G.time, falcon.at);
        falcon.update(G.time, 1 / 30);
        jumped = Math.max(jumped, falcon.at.distanceTo(last));
        last.copy(falcon.at);
      }
      measured.push(`Needle supper step ${jumped.toFixed(3)} m, block gap ${falcon.at.distanceTo(block).toFixed(3)}`);
      if (FIST.held || jumped > 0.72 || falcon.at.distanceTo(block) > 0.002) faults.push('Lost the block at supper');
    }
    else {
      measured.push(`Needle off-duty distance to block ${gap.toFixed(4)} m`);
      if (gap > 0.002 || wren.visible) faults.push('Abandoned falcon at night');
    }
  }
  return { measured, faults };
}
