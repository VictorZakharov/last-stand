import { KEEP_HANDS, KEEP_PLACES } from '../../src/data/castleKeep';
import { Mat4, Node, Quat, Raycaster, Vec3, type InstancedMesh, type Mesh } from '../../src/engine/api/index.ts';
import { fistAxisLocal } from '../../src/entities/models/hands';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { Company } from '../../src/world/castle/company';
import { OVEN_HEARTH } from '../../src/world/castle/hearths';
import { bakerBench } from '../../src/world/castle/keepRooms';
import { bakingThings, cauldron } from '../../src/world/castle/kitchenPieces';
import { castleMats } from '../../src/world/castle/mats';
import { breadWork } from './bread';
import { kitchenPassage } from './porterKitchen';
import { transitions } from './transitions';

/** The bowl stays level while the cook changes the shaft's pitch. At each new
 * angle, a real edge of the lip must still pass through the carved neck. */
export function ladleJoint(ladle: Node) {
  const shaft = ladle.getObjectByName('ladle shaft') as Mesh;
  const bowl = ladle.getObjectByName('ladle bowl') as Mesh;
  const broth = ladle.getObjectByName('ladle broth')!;
  const { position } = bowl.geometry.attributes;
  const index = bowl.geometry.index!.array;
  const lip = Array.from({ length: position.count }, (_, i) =>
    new Vec3(position.getX(i), position.getY(i), position.getZ(i)));
  const ray = new Raycaster(), point = new Vec3(), along = new Vec3();
  const last = new Quat(), pose = new Quat();
  let checked = 0, loose = 0, empty = 0;
  function sample() {
    shaft.getWorldQuaternion(pose);
    if (checked && pose.equals(last)) return;
    last.copy(pose);
    checked++;
    bowl.updateWorldMatrix(true, false);
    bowl.worldToLocal(broth.getWorldPosition(point));
    if (!broth.visible || !bowl.visible || !shaft.visible || Math.hypot(point.x, point.z) > 0.001
      || point.y < 0.025 || point.y > 0.041 || along.set(0, 1, 0).transformDirection(broth.matrixWorld).y < 0.999) {
      empty++;
    }
    for (let i = 0; i < index.length; i++) {
      const a = lip[index[i]], b = lip[index[i % 3 === 2 ? i - 2 : i + 1]];
      if (Math.max(a.y, b.y) < 0.04 || a.equals(b)) continue;
      point.copy(a).applyMatrix4(bowl.matrixWorld);
      along.copy(b).applyMatrix4(bowl.matrixWorld).sub(point);
      ray.far = along.length();
      ray.set(point, along.normalize());
      if (ray.intersectObject(shaft, false).length) return;
    }
    loose++;
  }
  function report(measured: string[], faults: string[]) {
    measured.push(`Ladle neck checked ${checked} times, separated ${loose}, empty ${empty}`);
    if (checked < 10 || loose) faults.push('Detached ladle bowl');
    if (empty) faults.push('Missing or tilted broth');
  }
  return { sample, report };
}

/** Follow the food and both hands through a real round without building the whole keep. */
export async function kitchen(hz: number) {
  const group = new Node(), table = new Node(), hearth = new Node(), storey = new Node();
  const mats = castleMats();
  const [x, z] = KEEP_PLACES.kitchenTable;
  table.position.set(x, 0, z);
  hearth.position.set(OVEN_HEARTH[1], 0, OVEN_HEARTH[2]);
  hearth.rotation.y = OVEN_HEARTH[3];
  group.add(table, hearth, storey);
  bakingThings(table, mats, 0.92);
  const dough = bakerBench(table, mats);
  cauldron(hearth, mats, 0.95);
  const company = new Company({ group, storey, dough, mats, obstacles: [] });
  for (const wait of company.seating(KEEP_HANDS.filter(h => h.livery === 'cook'), [])) await wait;
  const baker = group.getObjectByName('castle cook')!;
  const bread = breadWork(baker, dough, table.getObjectByName('rolling pin')!);
  const movement = transitions(baker);
  const passage = await kitchenPassage(baker, mats, hz);
  const sieve = table.getObjectByName('sieved flour')!;
  const crock = table.getObjectByName('reserve crock')!.children[0];
  const pinch = baker.getObjectByName('pinched flour')!;
  const marks = baker.getObjectByName('floured cuff')! as InstancedMesh;
  const serving = ['cut roots', 'salt pork', 'new oil', 'reserve oil']
    .map(name => hearth.getObjectByName(name)! as InstancedMesh);
  const broth = group.getObjectByName('ladle broth')!;
  const ladle = group.getObjectByName('cook ladle')!, pot = hearth.getObjectByName('stew vegetables')!;
  const joint = ladleJoint(ladle);
  const right = baker.userData.bakerHands[1];
  const head = baker.getObjectByName('head pivot')!;
  const wrist = new Vec3(), previous = new Vec3();
  const across = new Vec3();
  let calling = 0, speed = 0, facing = 1, mouth = 0, inward = 1, beside = Infinity;
  const bowl = new Vec3(), grip = new Vec3(), handle = new Vec3(), last = new Vec3();
  const point = new Vec3(), matrix = new Mat4();
  let portions = 0, samples = 0, apart = 0, clearance = Infinity, outer = 0;
  let rim = Infinity, parked = 0, rest = 0, held = 0, error = 0, shaft = Infinity, when = '';
  const measured: string[] = [], faults: string[] = [];
  let top = 0, low = Infinity, carry = 0, marked = 0, dry = 0, refilled = 0, reserve = 0;
  for (let frame = 0; frame <= hz * 96; frame++) {
    G.time = frame / hz;
    // Batch eight has both a torn sack and rejected oil. Batch nine is sound.
    holdHour(frame < hz * 45 ? 10.2 : 10.7);
    company.update(1 / hz, G.time);
    joint.sample();
    bread.sample();
    movement.sample(G.time);
    passage.sample(G.time);
    const [roots, meat, oil, other] = serving;
    if (roots.count !== 20 || meat.count !== 10 || oil.count + other.count !== 5
      || other.visible !== (frame < hz * 45)) portions++;
    const { action, phase } = baker.userData;
    baker.worldToLocal(right.vis.parent!.getWorldPosition(wrist));
    if (action === 'call') {
      calling++;
      speed = Math.max(speed, wrist.distanceTo(previous) * hz);
      if (phase > 0.39 && phase < 0.61) {
        facing = Math.min(facing, Math.sin(baker.rotation.y));
        mouth = Math.max(mouth, wrist.y);
        across.set(1, 0, 0).transformDirection(head.matrixWorld);
        inward = Math.min(inward, point.set(0, 0, -1).transformDirection(right.vis.matrixWorld).dot(across));
        head.worldToLocal(right.vis.localToWorld(point.set(0, -0.085, 0)));
        beside = Math.min(beside, -point.x);
      }
    }
    previous.copy(wrist);
    const active = (action === 'sample' || action === 'stir') && phase > 0.14 && phase < 0.86;
    const sample = action === 'sample' && phase > 0.24 && phase < 0.76;
    if (sample) samples++;
    broth.parent!.getWorldPosition(bowl);
    ladle.getWorldPosition(grip);
    if (active || (frame > 0 && grip.distanceTo(last) > 1e-6)) {
      held++;
      right.vis.localToWorld(fistAxisLocal(right, 0.013 / baker.scale.x, point));
      error = Math.max(error, point.distanceTo(grip));
    }
    last.copy(grip);
    pot.worldToLocal(bowl);
    pot.worldToLocal(grip);
    handle.subVectors(grip, bowl).normalize();
    point.copy(bowl).addScaledVector(handle, (0.084 - bowl.y) / handle.y);
    const gap = 0.325 - Math.hypot(point.x, point.z) - 0.013 / handle.y;
    rim = Math.min(rim, gap);
    if (!active) {
      parked++;
      rest = Math.max(rest, gap);
    }
    for (const mesh of serving) for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      point.setFromMatrixPosition(matrix);
      outer = Math.max(outer, Math.hypot(point.x, point.z));
      point.sub(bowl);
      if (sample) {
        const distance = Math.hypot(point.x, point.z);
        if (mesh === roots && !i) apart = Math.max(apart, Math.max(0, distance - 0.018), Math.abs(point.y - 0.011));
        else clearance = Math.min(clearance, distance - 0.055 - 0.027);
      }
      // Allow a straight continuation past the start of the turned lip.
      point.addScaledVector(handle, -Math.max(0.035, point.dot(handle)));
      const away = point.length() - 0.013 - (mesh === meat ? 0.026 : 0.022);
      if (away < shaft) {
        shaft = away;
        when = mesh.name + ' at ' + G.time.toFixed(2);
      }
    }
    if (frame === hz * 40) reserve = crock.scale.y;
    if (frame === hz * 54) refilled = crock.scale.y;
    top = Math.max(top, sieve.scale.y);
    low = Math.min(low, sieve.scale.y);
    if (pinch.visible && baker.userData.phase > 0.28 && baker.userData.phase < 0.46) carry++;
    if (marks.visible) marked++;
    if (G.time < 4 && marks.visible) dry++;
  }
  bread.report(measured, faults);
  joint.report(measured, faults);
  movement.report(measured, faults);
  passage.report(measured, faults);
  const drop = (top - low) * 0.082;
  measured.push(`Flour carried ${carry}, cuff ${marked}, early ${dry}, sieve fell ${drop.toFixed(4)} m`);
  measured.push(`Flour in crock ${reserve.toFixed(3)}, after one delivery ${refilled.toFixed(3)}`);
  measured.push(`Call ${calling}, peak ${speed.toFixed(3)} m/s, wrist height ${mouth.toFixed(3)}, `
    + `palm inward ${inward.toFixed(3)}, beside face ${beside.toFixed(3)}`);
  if (!calling || speed > 2.25 || facing < 0.95 || mouth < 1.49 || inward < 0.75 || beside < 0.075) {
    faults.push('Baker call');
  }
  measured.push(`Meals incorrect ${portions}, sampled ${samples}, root error ${apart.toFixed(4)}, clearance `
    + clearance.toFixed(4) + ', outer radius ' + outer.toFixed(4));
  measured.push(`Ladle gripped ${held}, error ${error.toFixed(4)}, parked ${parked}, rim ${rim.toFixed(4)} to `
    + `${rest.toFixed(4)}, shaft clearance ${shaft.toFixed(4)} ${when}`);
  if (!held || !parked || error > 0.012 || rim < 0 || rest > 0.004 || shaft < 0) faults.push('Ladle contact');
  if (portions || !samples || apart > 0.002 || clearance < 0 || outer > 0.267) {
    faults.push('Stew missing or ladle collision');
  }
  if (!carry || !marked || dry || drop < 0.005) faults.push('Missing the flour');
  if (Math.abs(reserve - 0.08) > 0.001 || Math.abs(refilled - 0.16) > 0.001) faults.push('Flour reserve');
  closingFlour(company, baker, dough, hz, measured, faults);
  return { measured, faults };
}

// Ring curfew first with the pinch in hand, then while grains are in flight.
function closingFlour(company: Company, baker: Node, dough: Node, hz: number, measured: string[], faults: string[]) {
  const pinch = baker.getObjectByName('pinched flour')!;
  const tips = ['left index', 'left thumb'].map(name => baker.getObjectByName(name + ' fingertip')!);
  const dust = dough.parent!.getObjectByName('flour dust')! as InstancedMesh;
  const matrix = new Mat4(), point = new Vec3(), centre = new Vec3();
  const arena = G.arena;
  G.arena = { place: 'studio', room: 'castleKeep', obstacles: [],
    wall: { most: 72, clearInterior() {}, standsIn: () => true } } as unknown as typeof G.arena;
  const tick = (dt: number) => company.update(dt, G.time += dt);
  const data = baker.userData;
  for (const start of [0.4, 0.55]) {
    holdHour(21.49);
    const limit = G.time + 65;
    while (G.time < limit && !(data.action === 'flour' && data.phase >= start && data.phase < start + 0.02)) {
      tick(data.action === 'flour' ? 1 / hz : 1 / 20);
    }
    if (G.time >= limit || !pinch.visible || dust.visible !== (start > 0.46)) {
      faults.push('Missed flour curfew at ' + start);
      continue;
    }
    const at = baker.position.clone();
    let dropped = false, left = false, emitted = 0, settled = 0, flying = 0, gap = 0;
    holdHour(21.5);
    for (let frame = 0; frame < hz * 4; frame++) {
      if (frame) tick(1 / hz);
      if (data.action === 'roll' || !baker.visible) dropped = true;
      if (settled < 72 && (data.action !== 'flour' || baker.position.distanceTo(at) > 0.001)) dropped = true;
      if (data.action === 'flour' && data.phase < 0.71 && !pinch.visible) dropped = true;
      if (pinch.visible && data.phase < 0.46) {
        pinch.getWorldPosition(centre);
        for (const tip of tips) {
          tip.localToWorld(point.set(0, -tip.userData.length, 0));
          gap = Math.max(gap, point.distanceTo(centre));
        }
      }
      if (dust.visible) {
        if (dust.count < emitted) dropped = true;
        emitted = dust.count;
        settled = 0;
        for (let i = 0; i < emitted; i++) {
          dust.getMatrixAt(i, matrix);
          dough.worldToLocal(dust.localToWorld(point.setFromMatrixPosition(matrix)));
          const height = Math.sqrt(Math.max(0, 0.17 ** 2 - point.x ** 2 - point.z ** 2));
          if (Math.abs(point.y - height) < 0.001) settled++;
        }
        flying = Math.max(flying, emitted - settled);
      } else if (emitted && settled < 72) dropped = true;
      if (baker.position.distanceTo(at) > 0.05) {
        left = true;
        break;
      }
    }
    const held = start < 0.46 ? `, fingers ${gap.toFixed(3)} m` : '';
    measured.push(`Flour curfew ${start}${held}, airborne ${flying}, landed ${settled}/${emitted}`);
    if (!left || dropped || gap > 0.025 || !flying || settled !== 72 || pinch.visible || dust.visible) {
      faults.push('Interrupted flour at ' + start);
    }
  }
  G.arena = arena;
  holdHour(10.7);
}
