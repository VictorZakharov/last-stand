// Measure the boots in the keep, independently of the gait and its foot targets.
// The floor grid is for navigation. It misses a whole rise at a projecting nose.
import { STAIR, SWEEP, UPPER } from '../../src/data/castleKeep';
import { type Node, type SkinnedMesh, Vec3 } from '../../src/engine/api/index.ts';
import type { Body } from '../../src/world/castle/folk';
import { CASTLE_BOOT } from '../../src/world/castle/limbwear';
import { FOOT, LANDING, LONG, RISE, TREAD, TURN } from '../../src/world/castle/sweepLine';
import { galleryHands } from './galleryHands';
import { stairHands } from './stairHands';

// The underside and the lip of the welt, as drawn by limbwear.ts.
const edge = CASTLE_BOOT.profile.flatMap(([z, w]) => [-1, 1].flatMap(side =>
  [0.97, 1].map(k => new Vec3(side * k * (w + 0.004), -CASTLE_BOOT.sole + (k === 1 ? 0.004 : 0),
    0.055 + (z - 0.055) * k))));

/** The marble, the carpet above it and the round brass rod just ahead
 * of the next rise (greatStair.ts). The first wedge starts flush. */
function surface(point: Vec3, out: { stone: number; carpet: number; rod: number }) {
  const { x, z } = point;
  const dx = -x - SWEEP.x, dz = SWEEP.z - z;
  const west = dx > -0.1;
  const radius = dz > 0 ? Math.hypot(dx, dz) : dx;
  const d = !west ? FOOT - z : dz > 0 ? SWEEP.r * Math.atan2(dx, dz) : TURN - dz;
  const start = west ? LANDING : 0;
  const run = west ? TREAD : STAIR.run;
  const steps = west ? SWEEP.steps : STAIR.steps;
  const covered = west ? Math.abs(radius - SWEEP.r) <= 0.75 : Math.abs(x) <= 0.9;
  const nosing = (off: number) => west && d < -off ? 0 :
    Math.min(steps, Math.max(0, Math.ceil((d + 0.03 + off) / run)));
  const slab = nosing(0), runner = nosing(covered ? 0.007 : 0);
  out.stone = start + slab * RISE + (!west && slab === steps && z >= STAIR.head - 0.03 ? 0.0018 : 0);
  out.carpet = out.stone;
  if (covered && runner && d <= (west ? LONG : STAIR.steps * run - 0.007)) {
    out.carpet = start + runner * RISE + 0.007;
  }
  if (!west && z > FOOT + 0.05 && covered) out.carpet = 0.012;
  if (west && d > LONG && covered) out.carpet = UPPER.top + 0.012;
  if (Math.abs(x) < 1.45 && Math.abs(z - STAIR.head + 0.86) < 0.81) out.carpet = LANDING + 0.012;
  out.rod = -Infinity;
  if (slab >= steps || !covered) return;
  const front = slab * run - (west && !slab ? 0 : 0.03);
  const along = west && front < TURN ? radius * Math.sin((d - front) / SWEEP.r) : d - front;
  const gap = along + (west ? 0.026 : 0.02);
  if (Math.abs(gap) < 0.0125) out.rod = start + slab * RISE + 0.024 + Math.sqrt(0.0125 ** 2 - gap ** 2);
}

function peak() {
  let value = 0, where = '';
  return {
    read(n: number, p: Vec3) {
      if (n <= value) return;
      value = Number.isFinite(n) ? n : Infinity;
      where = '@' + p.x.toFixed(2) + ',' + p.z.toFixed(2);
    },
    get value() { return value; },
    show(scale = 1000) { return (value * scale).toFixed(2) + where; },
  };
}

// Nell's hem, binding and low apron rows. Take only the drawn corners
// outside the boots and below the calf, before any stair lift is applied.
function skirt(body: Node) {
  const mesh = body.getObjectByName('castle cloth') as SkinnedMesh;
  const hands = galleryHands(body, mesh);
  const { position } = mesh.geometry.attributes;
  const vertices = [...new Set(mesh.geometry.index!.array)].filter(i =>
    position.getY(i) < 0.35 && Math.hypot(position.getX(i), position.getZ(i)) > 0.26);
  const point = new Vec3(), ground = { stone: 0, carpet: 0, rod: 0 };
  return {
    vertices: vertices.length,
    report: hands.report,
    sample(row: { gap: number; where: string }) {
      body.updateMatrixWorld(true);
      const pose = mesh.poser();
      hands.sample(pose);
      for (const i of vertices) {
        pose(i, point).applyMatrix4(mesh.matrixWorld);
        surface(point, ground);
        const gap = point.y - Math.max(ground.stone, ground.carpet, ground.rod);
        if (gap >= row.gap) continue;
        row.gap = gap;
        row.where = [body.position.x, body.position.z, position.getX(i), position.getY(i), position.getZ(i)]
          .map(n => n.toFixed(3)).join(',');
      }
    },
  };
}

/** Follow one household member up and down, with a visitor stopping them
 * on each journey. The same boots must settle before taking off again. */
export function galleryFlight(body: Node) {
  const { j } = body.userData.motionRig as Body;
  const boots = [j.ankleL, j.ankleR].map(ankle => ({
    ankle, toe: new Vec3(), heel: new Vec3(), planted: false, anchor: new Vec3(), rest: new Vec3(),
  }));
  const hem = body.name === 'castle housekeeper' ? skirt(body) : undefined;
  const rides = ['up', 'down'].map(dir => ({
    dir, arms: stairHands(body), treads: new Set<number>(), turns: 0, still: 0, fixed: 0, pause: 0,
    cloth: { gap: Infinity, where: '', standing: 0, walking: 0 },
  }));
  const stone = peak(), carpet = peak(), brass = peak(), air = peak(), slip = peak();
  const swing = peak(), rise = peak(), wait = peak(), drift = peak();
  const p = new Vec3(), at = new Vec3(), last = new Vec3(), hip = new Vec3();
  const supportAt = new Vec3();
  const ground = { stone: 0, carpet: 0, rod: 0 };
  let ride: typeof rides[number] | undefined;
  let stopped = 0, slow = 0, caught = false, highest = '';

  function sample(dt: number) {
    const { x, z } = body.position;
    if (!body.visible || x > 0.8 || x < -5.7 || z > (x < -3 ? UPPER.north : FOOT) + 0.8) {
      ride = undefined;
      return;
    }
    if (dt <= 0) return;
    body.getWorldPosition(at);
    const moving = !!ride;
    ride ??= rides[Number(at.y > LANDING)];
    const rounding = moving && z < STAIR.head - 0.23 && x > -1.5 && Math.abs(at.y - LANDING) < 0.02;
    slow = rounding && at.distanceTo(last) < 0.25 * dt ? slow + dt : 0;
    ride.pause = Math.max(ride.pause, slow);
    const flight = at.y > 0.18 && at.y < UPPER.top - 0.18 && Math.abs(at.y - LANDING) > 0.18;
    if (z < STAIR.head - 0.2 && x < -0.2 && x > -1.5) ride.turns++;
    const held = stopped > 0.42;
    stopped = moving && flight && at.distanceTo(last) < 0.001 * dt ? stopped + dt : 0;
    const resting = stopped > 0.42;
    if (resting) ride.still += dt;
    if (flight && !stopped) ride.arms.sample();
    if (hem) {
      hem.sample(ride.cloth);
      if (resting) ride.cloth.standing++;
      else if (flight && !stopped) ride.cloth.walking++;
    }
    last.copy(at);
    j.hips.getWorldPosition(p);
    if (moving) rise.read(Math.abs(p.y - hip.y) / dt, at);
    hip.copy(p);
    let support = Infinity;
    let left = false;
    for (const boot of boots) {
      const { ankle, heel, toe } = boot;
      ankle.updateWorldMatrix(true, false);
      let low = Infinity, high = -Infinity;
      for (const v of edge) {
        p.copy(v).applyMatrix4(ankle.matrixWorld);
        surface(p, ground);
        stone.read(ground.stone - p.y, p);
        carpet.read(ground.carpet - p.y, p);
        brass.read(ground.rod - p.y, p);
        if (v.y > -CASTLE_BOOT.sole) continue;
        const gap = p.y - ground.carpet;
        low = Math.min(low, gap);
        high = Math.max(high, gap);
        if (gap < support) {
          support = gap;
          supportAt.copy(p);
          left = ankle === j.ankleL;
        }
        if (Math.abs(gap) < 0.014) ride.treads.add(Math.round(ground.carpet / RISE));
        // Push a planted point into the runner's overhang on the next
        // stair. Reading the floor grid or the stone alone would pass it.
        if (!caught && Math.abs(gap) < 0.008 && ground.stone === RISE) {
          p.z = FOOT - STAIR.run + 0.034;
          surface(p, ground);
          caught = ground.stone === RISE && ground.carpet - p.y > 0.15;
        }
      }
      for (const end of [heel, toe]) {
        p.set(0, -CASTLE_BOOT.sole, end === heel ? -CASTLE_BOOT.heel : CASTLE_BOOT.toe).applyMatrix4(ankle.matrixWorld);
        if (moving) swing.read(end.distanceTo(p) / dt, at);
        end.copy(p);
      }
      // Count sustained flat contacts. A rolling heel is free to move
      // around a planted toe, but not a boot bearing weight on both ends.
      p.copy(heel).lerp(toe, 0.5);
      if (resting) {
        wait.read(low, at);
        if (!held) boot.rest.copy(p);
        drift.read(boot.rest.distanceTo(p), at);
      }
      const planted = flight && low > -0.01 && high < 0.003;
      if (planted && moving && boot.planted) {
        ride.fixed++;
        slip.read(Math.hypot(p.x - boot.anchor.x, p.z - boot.anchor.z), at);
      } else boot.anchor.copy(p);
      boot.planted = planted;
    }
    if (support > air.value) {
      highest = ride.dir + (left ? ' L ' : ' R ') + supportAt.toArray().map(v => v.toFixed(3)).join(',')
        + ' above ' + (supportAt.y - support).toFixed(4);
      air.read(support, at);
    }
  }

  function report(measured: string[], faults: string[]) {
    const label = 'Gallery ' + body.name;
    hem?.report(measured, faults);
    for (const { dir, arms, treads, turns, still, fixed, cloth, pause } of rides) {
      arms.report(label + ' ' + dir, measured, faults);
      measured.push(label + ' ' + dir + ' levels ' + treads.size + ', landing ' + turns + ', fixed ' + fixed
        + ', rest ' + still.toFixed(2) + ' s, turn below 0.25 m/s for ' + pause.toFixed(2) + ' s');
      if (pause > 0.08) faults.push(label + ' stalled on the turn ' + dir);
      if (treads.size < STAIR.steps + SWEEP.steps + 1 || turns < 5 || fixed < 30 || still < 0.1)
        faults.push(label + ' missed tread, landing or pause ' + dir);
      if (hem) {
        measured.push(label + ' hem ' + dir + ' ' + hem.vertices + ' vertices, walking ' + cloth.walking
          + ', standing ' + cloth.standing + ', gap ' + cloth.gap.toFixed(4) + 'm at root XZ, rest XYZ ' + cloth.where);
        if (!(hem.vertices >= 60 && cloth.walking >= 60 && cloth.standing >= 3
          && cloth.gap > 0 && Number.isFinite(cloth.gap))) faults.push(label + ' hem clearance ' + dir);
      }
    }
    measured.push(label + ' mm stone ' + stone.show() + ', runner ' + carpet.show() + ', rod ' + brass.show()
      + ', air ' + air.show() + ' ' + highest + ', slide ' + slip.show());
    measured.push(label + ' m/s boot ' + swing.show(1) + ', hip ' + rise.show(1)
      + ', resting mm air ' + wait.show() + ', creep ' + drift.show() + ', caught lip ' + caught);
    if (!(caught && stone.value < 0.008 && carpet.value < 0.016 && brass.value < 0.008 && air.value < 0.02))
      faults.push(label + ' stair contact');
    if (!(swing.value < 4.2 && rise.value < 1.65 && slip.value < 0.012 && wait.value < 0.01 && drift.value < 0.005))
      faults.push(label + ' stride or rest');
  }
  return { sample, report };
}
