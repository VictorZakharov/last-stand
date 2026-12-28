// The loaded run isolated on the real ward relief. Measure the two fists,
// the leather tug vertices against each shaft, and the mouth at the water.
import { fromFrame } from '../../src/data/castlePlan';
import { Node, Vec3, World, type Mesh } from '../../src/engine/api/index.ts';
import type { Donkey } from '../../src/entities/models/donkey';
import { TUGS } from '../../src/entities/models/donkeyTack';
import { fistOn, preloadHands } from '../../src/entities/models/hands';
import { G } from '../../src/state';
import type { Obstacle } from '../../src/types';
import type { Body } from '../../src/world/castle/folk';
import { freight, LIP, TUB } from '../../src/world/castle/freight';
import { CART } from '../../src/world/castle/freightCart';
import { SHED } from '../../src/world/castle/freightRoute';
import { castleMats } from '../../src/world/castle/mats';
import { wardRelief } from '../../src/world/castle/wardFloors';
import { groundHeight, setRelief } from '../../src/world/ground';
import { freightGait } from './freightGait';
import { harness } from './freightHarness';
import { rollerContact } from './freightRollers';
import { rutCheck } from './freightRuts';
import { endStops } from './freightStops';
import { crossing, interruption } from './freightTraffic';
import { shedYard } from './freightYard';

const mm = (v: number) => (v * 1000).toFixed(1) + ' mm';
const V = () => new Vec3();

/** A pair of opposite inner edges of the real leather loop. A test of the
 * saddle bone alone would fail to notice a misweighted strap. */
function loop(donkey: Donkey, bed: Node, side: number) {
  const mesh = donkey.root.getObjectByName('donkey leather') as Mesh;
  const shaft = bed.getObjectByName(side > 0 ? 'near shaft' : 'off shaft')!;
  const p = mesh.geometry.attributes.position;
  const indices = [-1, 1].flatMap(s => [-1, 1].map(z => {
    let found = -1, best = 0.001;
    for (let k = 0; k < p.count; k++) {
      const error = Math.hypot(p.getX(k) - TUGS.x * side,
        p.getY(k) - (TUGS.y + 0.027 * s), p.getZ(k) - (TUGS.z + 0.021 * z));
      if (error < best) {
        found = k;
        best = error;
      }
    }
    return found;
  }));
  if (indices.includes(-1)) throw Error('Missing inner edge of leather tug');
  const v = V(), centre = V();
  return () => {
    centre.set(0, 0, 0);
    for (const i of indices) centre.add(mesh.getVertexPosition(i, v));
    shaft.worldToLocal(mesh.localToWorld(centre.multiplyScalar(0.25)));
    return Math.hypot(centre.x, centre.z);
  };
}

/** Film-rate contact through the approach, drink, two inspections and exit. */
export async function freightCheck(hz = 30) {
  G.scene = new World();
  const floor = wardRelief();
  let at = floor.next();
  while (!at.done) at = floor.next();
  setRelief(at.value);
  await preloadHands();
  const yard = new Node();
  const mats = castleMats(), obstacles: Obstacle[] = [];
  const build = freight(yard, mats, obstacles);
  let step = build.next();
  while (!step.done) {
    await step.value;
    step = build.next();
  }
  const team = step.value;
  const traffic = await crossing(mats, obstacles);
  const { root, bed } = team;
  const rollers = rollerContact(bed);
  const stops = endStops(bed, mats);
  const { donkey, driver } = root.userData.draft as { donkey: Donkey; driver: Body };
  const realYard = shedYard(mats, obstacles, driver, hz);
  const gait = freightGait(driver, donkey, hz);
  const tack = harness(root, bed, donkey, driver);
  const { hands, j } = driver;
  const knot = root.getObjectByName('halter knot')!;
  const grip = root.getObjectByName('drover grip')!;
  const keeper = root.getObjectByName('rolled keeper')!;
  const tub = yard.getObjectByName('donkey tub')!;
  const door = yard.getObjectByName('shed bottom rail')!;
  const head = donkey.bone('head');
  const tracked = [head, grip, j.ankleL, j.ankleR, bed, keeper];
  const reference = tracked.map(() => V());
  let replay = 0, shots = 0;
  const tugs = [-1, 1].map(s => loop(donkey, bed, s));
  const wheels = ['near wheel', 'off wheel'].map(name => root.getObjectByName(name)!);
  const ruts = rutCheck(hz, wheels);
  const v = V(), w = V(), dir = V(), last = V();
  const measured: string[] = [], faults: string[] = [];
  let screened = 0, traversed = 0, cover = Infinity, headroom = Infinity;
  let frames = 0, drinks = 0, checked = 0;
  let missed = 0, loose = 0, strap = 0, gap = 0, wet = 0, drift = 0, high = 0;
  let bent = 0, fastest = 0, when = 0, worst = 0, minCurl = Infinity;
  let air = 0, wheelAt = 0, shaft = 0, shaftAt = 0;
  const limits = [[0, 72], [117, 126], [155, 168], [317, 402]] as const;
  for (const [from, end] of limits) {
    for (let i = from * hz; i < end * hz; i++) {
      const t = i / hz;
      team.update(1 / hz, t);
      if (i % 10 === 0) {
        tracked.forEach((node, k) => node.getWorldPosition(reference[k]));
        team.update(0, t);
        for (const [k, node] of tracked.entries()) {
          replay = Math.max(replay, node.getWorldPosition(v).distanceTo(reference[k]));
          shots++;
        }
      }
      root.updateMatrixWorld(true);
      traffic.step(t, 1 / hz);
      realYard.step(t);
      gait.step(t, i === from * hz);
      tack.step(t);
      rollers.step(t);
      stops.step(t);
      ruts.step(i);
      if (t < 10 || t > 392) {
        const closed = t < 0.1 || t > 401.9;
        for (const part of obstacles) {
          if (!part.moves) continue;
          const [x, z] = fromFrame(SHED, part.x, part.z);
          if (closed) {
            screened++;
            cover = Math.min(cover, Math.min(-z, z + SHED.depth, SHED.half - Math.abs(x)) - part.r);
          }
          if (Math.abs(z) < part.r + 0.115) {
            traversed++;
            headroom = Math.min(headroom, door.position.y - part.h - 0.04);
          }
        }
      }
      frames++;
      head.localToWorld(v.copy(donkey.lead));
      loose = Math.max(loose, v.distanceTo(knot.getWorldPosition(w)));
      if (i > from * hz) {
        const speed = v.distanceTo(last) * hz;
        if (speed > fastest) {
          fastest = speed;
          when = t;
        }
      }
      last.copy(v);
      const one = fistOn(hands.L, grip, 0.011 / driver.root.scale.x);
      gap = Math.max(gap, Math.hypot(one.off, one.along));
      minCurl = Math.min(minCurl, one.curl);
      const phase = t - (t < 200 ? 64 : 319);
      if (phase >= 1.26 && phase <= 3.54) {
        checked++;
        const two = fistOn(hands.R, keeper, 0.013 / driver.root.scale.x);
        strap = Math.max(strap, Math.hypot(two.off, two.along));
        minCurl = Math.min(minCurl, two.curl);
      }
      for (const [hand, elbow] of [[hands.L, j.elbowL], [hands.R, j.elbowR]] as const) {
        hand.vis.parent!.getWorldPosition(v).sub(elbow.getWorldPosition(w));
        const angle = v.angleTo(dir.set(0, -1, 0).transformDirection(hand.vis.matrixWorld));
        if (angle > bent) {
          bent = angle;
          worst = t;
        }
      }
      for (const tug of tugs) {
        const miss = tug();
        if (miss > shaft) {
          shaft = miss;
          shaftAt = t;
        }
      }
      for (const wheel of wheels) {
        wheel.getWorldPosition(v);
        const error = Math.abs(v.y - CART.wheel - groundHeight(v.x, v.z));
        if (error > air) {
          air = error;
          wheelAt = t;
        }
      }
      if (t > 55.5 && t < 59 || t > 160.5 && t < 164) {
        drinks++;
        tub.worldToLocal(head.localToWorld(v.copy(LIP)));
        const depth = TUB.water - v.y;
        high = Math.max(high, -depth);
        wet = Math.max(wet, depth);
        drift = Math.max(drift, Math.hypot(v.x, v.z));
        if (depth <= 0 || depth > 0.023 || Math.hypot(v.x, v.z) > 0.11) missed++;
      }
    }
  }
  measured.push(`Lead ${frames} frames, knot ${mm(loose)}, fist ${mm(gap)}, keeper ${checked} frames ${mm(strap)}`);
  measured.push(`Wrist ${(bent * 180 / Math.PI).toFixed(1)}° at ${worst.toFixed(2)}, curl ${minCurl.toFixed(2)}`);
  measured.push(`Lip ${drinks} frames, ${missed} misses, air ${mm(high)}, depth ${mm(wet)}, offset ${mm(drift)}`);
  measured.push(`Tug offset ${mm(shaft)} at ${shaftAt.toFixed(2)}, tyre ${mm(air)} at ${wheelAt.toFixed(2)}`);
  measured.push(`Halter speed ${fastest.toFixed(2)} m/s at ${when.toFixed(2)}`);
  measured.push(`Camera redraw ${shots} samples, drift ${mm(replay)}`);
  if (!shots || replay > 1e-5) faults.push('Repeat draw shifted the supply train');
  if (!(frames >= 160 * hz && checked >= 4 * hz && drinks >= 6 * hz)) faults.push('Short supply run');
  if (!(gap < 0.002 && loose < 0.002 && strap < 0.004 && minCurl > 0.5)) faults.push('Missed harness grip');
  if (!(bent < 0.75 && fastest < 2.7)) faults.push('Abrupt movement of drover or halter');
  if (!(shaft < 0.009 && air < 0.025)) faults.push('Dragged wheel or detached shaft');
  if (missed || !Number.isFinite(wet + drift)) faults.push('Muzzle missed water');
  measured.push(`Shed ${screened} concealed, ${traversed} crossings, cover ${mm(cover)}, clearance ${mm(headroom)}`);
  if (!(cover > 0.05 && headroom > 0.1 && screened > 25 && traversed > 8 * hz)) faults.push('Shed passage');
  traffic.report(measured, faults);
  realYard.report(measured, faults);
  gait.report(measured, faults);
  tack.report(measured, faults);
  rollers.report(measured, faults);
  stops.report(measured, faults);
  ruts.report(measured, faults);
  await interruption(mats, obstacles, team, hz, measured, faults);
  team.update(1 / hz, 402);
  if (obstacles.some(o => o.moves)) faults.push('Invisible train remains solid');
  if (root.visible) faults.push('Cart left on the ramp');
  team.update(1 / hz, 57);
  if (!root.visible) faults.push('Cart missing after clock reset');
  return { measured, faults };
}
