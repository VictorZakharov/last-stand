// The quartermaster alone, including the walks between the bench, empty hooks and brazier.
import { KEEP_FOLK, KEEP_PLACES } from '../../src/data/castleKeep';
import { Node, Raycaster, Vec3, World } from '../../src/engine/api/index.ts';
import { preloadHands } from '../../src/entities/models/hands';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { Company } from '../../src/world/castle/company';
import { castleMats } from '../../src/world/castle/mats';
import { riderPeg, RIDERS } from '../../src/world/castle/ridersPlaces';
import { keepRelief } from '../../src/world/castle/storey';
import { castleTalk } from '../../src/world/castle/talking';
import { setRelief } from '../../src/world/ground';
import { transitions } from './transitions';

/** Track both grips and the cloth through a complete cleaning stroke. */
export function swordWork(bram: Node) {
  const sword = bram.getObjectByName('polished sword')!, pad = bram.getObjectByName('oiling cloth')!;
  const tip = new Vec3(), last = new Vec3(), at = new Vec3();
  const strokes = ['Oil the training sword', 'Buff the blade tip', 'Wipe the ricasso']
    .map(name => ({ name, count: 0, contact: 0, low: Infinity, high: -Infinity, gap: 0 }));
  let step = 0, where = '', hidden = 0, frames = 0, bottom = Infinity, lowFrame = 0;
  const jobs = new Set<string>();
  let bench = Infinity, closest = '', heat = Infinity;
  let drop = Infinity;
  const [bx, bz] = KEEP_PLACES.armourBench;
  const [cx, cz] = KEEP_PLACES.brazier;
  const knee = bram.getObjectByName('bearing knee')!, ankle = bram.getObjectByName('bearing ankle')!;
  const segments = [knee.parent!, knee].map((from, i) => ({
    from, to: i ? ankle : knee, origin: new Vec3(), span: new Vec3(), radius: i ? 0.084 : 0.102,
  }));
  let leg = Infinity, legAt = '';
  const hand = bram.getObjectByName('right wrist')!;
  const index = bram.getObjectByName('right index fingertip')!;
  const hooks = Array.from({ length: RIDERS }, (_, i) => riderPeg(i, new Vec3()));
  const seen = new Set<number>();
  let order = '';
  const finger = bram.getObjectByName('right middle fingertip')!;
  const point = new Vec3(), scale = new Vec3();
  const ray = new Raycaster(), down = new Vec3();
  let most = 0, least = Infinity;
  let loose = 0, away = '', pressed = 0, fingerGap = 0, unseated = '';
  const touches = ['Test the crossguard', 'Check the tang'].map(name => ({ name, count: 0, far: 0 }));
  function sample() {
    const { task, phase } = bram.userData;
    if (task) jobs.add(task);
    if (bram.userData.action === 'point') {
      index.getWorldPosition(point);
      down.set(0, -1, 0).transformDirection(index.matrixWorld);
      for (const [i, hook] of hooks.entries()) {
        const length = at.copy(hook).sub(point).dot(down);
        if (length > 0 && at.addScaledVector(down, -length).length() < 0.045 && !seen.has(i)) {
          seen.add(i);
          order += i;
        }
      }
    }
    if (!sword.visible) hidden++;
    for (const { from, to, origin, span } of segments) {
      from.getWorldPosition(origin);
      to.getWorldPosition(span).sub(origin);
    }
    // Follow both edges as he swings the point past the bench, and as he warms the other hand.
    for (let i = 0; i <= 24; i++) {
      const across = i === 24 ? 0 : 0.025;
      for (const sign of [-1, 1]) {
        sword.localToWorld(at.set(sign * across, 0.09 + 0.73 * i / 24, 0));
        const gap = Math.max(Math.abs(at.x - bx) - 1.2, Math.abs(at.z - bz) - 0.4, at.y - 0.92);
        if (gap < bench) {
          bench = gap;
          closest = task + ' ' + phase.toFixed(2);
        }
        heat = Math.min(heat, Math.max(Math.hypot(at.x - cx, at.z - cz) - 0.42, at.y - 0.87));
        for (const { origin, span, radius } of segments) {
          point.copy(at).sub(origin);
          const t = Math.min(1, Math.max(0, point.dot(span) / span.lengthSq()));
          const distance = point.addScaledVector(span, -t).length() - radius;
          if (distance < leg) {
            leg = distance;
            legAt = task + ' frame ' + frames;
          }
        }
      }
    }
    sword.localToWorld(tip.set(0, 0.82, 0));
    if (tip.y < bottom) {
      bottom = tip.y;
      lowFrame = frames;
    }
    bram.worldToLocal(tip);
    if (frames && last.distanceTo(tip) > step) {
      step = last.distanceTo(tip);
      where = task + ' ' + phase.toFixed(2);
    }
    last.copy(tip);
    frames++;
    const test = touches.find(t => t.name === task);
    if (test && phase > 0.32 && phase < 0.68) {
      sword.worldToLocal(finger.localToWorld(point.set(0, -finger.userData.length, 0)));
      const guard = test === touches[0];
      const gap = point.distanceTo(at.set(guard ? 0.054 : 0, guard ? 0.09 : -0.09, guard ? 0.024 : 0.033));
      test.count++;
      test.far = Math.max(test.far, gap);
    }
    const stroke = strokes.find(s => s.name === task);
    if (stroke && phase > 0.025 && phase < 0.975) {
      const off = pad.getWorldPosition(point).distanceTo(hand.getWorldPosition(scale));
      if (off > loose) {
        loose = off;
        away = task + ' ' + phase.toFixed(3);
      }
    }
    if (!stroke || phase < 0.14 || phase > 0.86) return;
    drop = Math.min(drop, sword.getWorldPosition(point).y - sword.localToWorld(at.set(0, 0.82, 0)).y);
    pad.worldToLocal(finger.localToWorld(point.set(0, -finger.userData.length, 0)));
    most = Math.max(most, Math.abs(point.y));
    least = Math.min(least, Math.abs(point.y));
    down.set(0, 0, -1).transformDirection(pad.matrixWorld);
    ray.set(pad.localToWorld(point).addScaledVector(down, -0.05), down);
    const distance = Math.abs((ray.intersectObject(pad)[0]?.distance ?? Infinity) - 0.05
      - finger.userData.radius * scale.setFromMatrixScale(finger.matrixWorld).x);
    if (distance > fingerGap) {
      fingerGap = distance;
      unseated = task + ' ' + phase.toFixed(2);
    }
    if (distance < 0.01) pressed++;
    sword.worldToLocal(pad.getWorldPosition(at));
    stroke.count++;
    stroke.low = Math.min(stroke.low, at.y);
    stroke.high = Math.max(stroke.high, at.y);
    const gap = Math.hypot(at.x, at.z - 0.018);
    stroke.gap = Math.max(stroke.gap, gap);
    if (pad.visible && gap < 0.008) stroke.contact++;
  }
  function report(measured: string[], faults: string[]) {
    measured.push(`Bram ${jobs.size} tasks, sword hidden ${hidden}/${frames}, floor ${bottom.toFixed(
      3)} at frame ${lowFrame}, step ${step.toFixed(3)} at ${where}`);
    if (jobs.size !== 10 || hidden || bottom < 0.08
      || step > 0.205) faults.push('Sword vanished, jumped or struck floor');
    measured.push(`Bram tip below hand by ${drop.toFixed(3)} m`);
    if (!isFinite(drop) || drop < 0.2) faults.push('Sword too level while oiling');
    measured.push(`Bram sword to bench ${bench.toFixed(3)} at ${closest}, to brazier ${heat.toFixed(3)}`);
    if (bench < 0.012 || heat < 0.012) faults.push('Sword through furniture');
    measured.push(`Bram sword to leg ${leg.toFixed(3)} at ${legAt}`);
    if (leg < 0.018) faults.push('Sword in boot or knee');
    measured.push(`Bram pointed at ${seen.size} empty pegs in order ${order}`);
    if (order !== '012345678') faults.push('Skipped a rider');
    measured.push(`Bram cloth to wrist ${loose.toFixed(3)} ${away}, pressed ${pressed}, gap ${fingerGap.toFixed(
      3)} at ${unseated}, along ${least.toFixed(3)} to ${most.toFixed(3)}`);
    if (loose > 0.14 || fingerGap > 0.01) faults.push('Cloth lost hand');
    for (const { name, count, far } of touches) {
      measured.push(`Bram ${name} ${count} samples, fingertip error ${far.toFixed(3)}`);
      if (count < 30 || far > 0.008) faults.push('Loose check ' + name);
    }
    for (const s of strokes) {
      measured.push(`Bram ${s.name} ${s.contact}/${s.count}, along ${s.low.toFixed(3)} to ${s.high.toFixed(
        3)}, gap ${s.gap.toFixed(3)}`);
      if (s.count < 70 || s.contact !== s.count || s.low < 0.155 || s.high > 0.79 || s.high
        - s.low < 0.075) faults.push('Missed cloth pass ' + s.name);
    }
    if (strokes[0].high - strokes[0].low < 0.36 || strokes[1].high < 0.713
      || strokes[2].high > 0.32) faults.push('Wrong part of blade');
  }
  return { sample, report };
}

/** Run the armourer alone at his bench. */
export async function armour() {
  G.scene = new World();
  G.player = { pos: { x: 0, z: 0 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: 'castleKeep' } as unknown as typeof G.arena;
  holdHour(10);
  setRelief(keepRelief());
  await preloadHands();
  const group = new Node();
  const company = new Company({ group, storey: new Node(), mats: castleMats(true), obstacles: [] });
  for (const wait of company.seating([], KEEP_FOLK.filter(person => person.id === 'quartermaster'))) await wait;
  const bram = group.getObjectByName('castle quartermaster')!;
  const work = swordWork(bram);
  const movement = transitions(bram);
  const measured: string[] = [], faults: string[] = [];
  const paused = new Set<string>();
  const cloth = bram.getObjectByName('oiling cloth')!;
  const blade = bram.getObjectByName('polished sword')!;
  const here = new Vec3(), there = new Vec3(), point = new Vec3();
  let shift = 0, extra = 0;
  let last = '';
  for (let frame = 1; frame <= 66 * 30; frame++) {
    G.time = (frame + extra) / 30;
    company.update(1 / 30, G.time);
    if (bram.userData.task !== last) {
      last = bram.userData.task;
      if (last) measured.push(`${G.time.toFixed(2)} s  ${last}`);
    }
    work.sample();
    movement.sample(G.time);
    const { task, phase, action } = bram.userData;
    if (phase > 0.43 && (action === 'polish' || action === 'hone' || action === 'sight') && !paused.has(task)) {
      paused.add(task);
      const previous = castleTalk.with;
      cloth.getWorldPosition(here);
      blade.localToWorld(there.set(0, 0.82, 0));
      try {
        castleTalk.with = 'quartermaster';
        for (let tick = 0; tick < 18; tick++) {
          G.time = (frame + ++extra) / 30;
          company.update(1 / 30, G.time);
          shift = Math.max(shift, here.distanceTo(cloth.getWorldPosition(point)),
            there.distanceTo(blade.localToWorld(point.set(0, 0.82, 0))));
          if (bram.userData.task !== task || bram.userData.phase !== phase) {
            faults.push('Lost grip during ' + task);
            break;
          }
        }
      } finally {
        castleTalk.with = previous;
      }
    }
  }
  measured.push('Bram conversations ' + paused.size + ', cloth or point shift ' + shift.toFixed(3) + ' m');
  if (paused.size !== 5 || shift > 0.025) faults.push('Interrupted sword work moved or missed');
  work.report(measured, faults);
  movement.report(measured, faults);
  return { measured, faults };
}
