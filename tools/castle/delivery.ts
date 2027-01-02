// Run the actual supply train, carriers, scale and gate in one room. Use
// world-space readings through attachment changes, including rejected jars.
import { COURT } from '../../src/data/castlePlan';
import { type InstancedMesh, Mat4, type Mesh, Node, Quat, Vec3, World } from '../../src/engine/api/index.ts';
import { preloadHands } from '../../src/entities/models/hands';
import { G } from '../../src/state';
import type { Obstacle } from '../../src/types';
import { GOODS, manifest, SENT } from '../../src/world/castle/dayBook';
import { provisioners } from '../../src/world/castle/delivery';
import { DELIVERY } from '../../src/world/castle/freightRoute';
import { castleMats } from '../../src/world/castle/mats';
import type { Contact } from '../../src/world/castle/porterGrip';
import { DESK } from '../../src/world/castle/receiving';
import { atTail, BAY, PIT, startOf, unloading } from '../../src/world/castle/unload';
import { wardRelief } from '../../src/world/castle/wardFloors';
import { setRelief } from '../../src/world/ground';
import { inspection } from './inspection';
import { leadClearance } from './leadClearance';
import { pausedGate } from './pausedGate';
import { bodyProbes } from './porterObstacles';
import { receivingClearance } from './receivingClearance';
import { receivingHoist } from './receivingHoist';

/** Take a short delivery and a sound one past the same clerk and scales. */
export async function deliveryCheck(hz: number, leadOnly = false) {
  G.scene = new World();
  const floor = wardRelief();
  let at = floor.next();
  while (!at.done) at = floor.next();
  setRelief(at.value);
  await preloadHands();
  const group = new Node(), obstacles: Obstacle[] = [];
  const building = provisioners({ group, mats: castleMats(), obstacles });
  let built = building.next();
  while (!built.done) {
    await built.value;
    built = building.next();
  }
  const { step, train, bearers, hoist, clerk } = built.value;
  const faults: string[] = [], measured: string[] = [];
  if (leadOnly) {
    const test = leadClearance(group);
    for (const [start, end] of [[DELIVERY.begins, 62], [305, DELIVERY.gone]]) {
      for (let i = start * hz; i < end * hz; i++) {
        const t = i / hz;
        G.time = t;
        step(1 / hz, 8, t);
        test.sample(t);
      }
    }
    test.report(measured, faults);
    return { measured, faults };
  }
  const base = obstacles.length;
  const blocked = (x: number, z: number) => obstacles.some(body =>
    body.moves && Math.hypot(body.x - x, body.z - z) < body.r + 0.075);
  let raised = 0, shut = 0, collisions = 0;
  const poise = group.getObjectByName('scale poise')!;
  const pin = group.getObjectByName('scale pin')!;
  const selector = group.getObjectByName('counter pin')!;
  const counters = GOODS.map(load => group.getObjectByName('counter ' + load)!);
  const tip = new Vec3();
  let advances = 0, detached = 0, records = 0, wrong = 0, raisedPin = false;
  const cracked = bearers.cargo.basket.getObjectByName('broken wax seal')!;
  const intact = bearers.cargo.basket.getObjectByName('wax seal')!;
  const dish = hoist.platform.getObjectByName('spill bowl')!;
  const grain = dish.getObjectByName('caught grain') as Mesh;
  const pile = grain.geometry.attributes.position;
  const seam = bearers.cargo.sack.getObjectByName('split grain seam')!;
  let edges = 0, outside = 0, torn = 0;
  const stream = bearers.cargo.sack.getObjectByName('spilling grain') as InstancedMesh;
  const people = bearers.crew.map(bodyProbes);
  const gateRoom = receivingClearance(group, bearers.crew);
  const cage = receivingHoist(hoist);
  let stand = Infinity, closest = '';
  const drop = new Mat4();
  let spills = 0, spilled = 0, changed = 0, error = 0;
  let fullWeight = 0;
  let clamped = 0, motion = 0, missed = 0, panGap = 0, panWrist = 0, panElbow = 0, slipped = false;
  let panel = Infinity, where = '';
  const p = new Vec3(), grips: Contact[] = [];
  let drift = 0, twist = 0, hand = 0, count = 0, seated = 0, deck = 0, fastest = 0;
  let canary = false, when = '', lost = 0, reason = '';
  let bent = 0, angled = 0, skew = 0, curl = Infinity;
  const dt = 1 / hz;
  const bill = inspection(group, hz);
  for (let i = 51 * hz; i < 56 * hz; i++) {
    step(dt, 8, i / hz);
    bill.sample(i / hz);
  }
  for (const index of [8, 9, 3, 7, 11]) {
    for (const load of GOODS) {
      if (index === 9 && load !== 'basket') continue;
      if (index % 4 === 3 && load !== 'chest') continue;
      const start = startOf(load);
      const last = new Vec3(), lastQ = new Quat();
      const node = bearers.cargo[load];
      const scan = index === 8 && load === 'basket' ? 60 : 59;
      const selected = counters[GOODS.indexOf(load)];
      function engaged() {
        selected.worldToLocal(selector.localToWorld(tip.set(0, -0.0115, 0)));
        return Math.abs(tip.x) < 0.004 && Math.abs(tip.z) < 0.0005 && tip.y > 0.005 && tip.y < 0.012;
      }
      for (let i = -hz; i < scan * hz; i++) {
        const u = i / hz, t = start + u;
        G.time = t;
        const before = dish.visible;
        const priorX = dish.position.x;
        const previous = selected.position.z;
        step(dt, index, t);
        if (load === 'chest' && i % hz === 0 && u < 42) {
          const expected = manifest(index, load).kit;
          const fitted = node.children.filter(c => c.visible && c.name.startsWith('Ironbridge '));
          if (fitted.length !== Number(!!expected) || (expected && fitted[0].name !== 'Ironbridge ' + expected)) {
            faults.push('Chest disagrees with docket at ' + t);
          }
        }
        if (index === 8) bill.sample(t);
        if (u > 20 && u < 30 && Math.abs(selected.position.z - previous) > 1e-8) {
          advances++;
          if (!engaged()) detached++;
          if (!raisedPin) {
            selector.position.y += 0.02;
            raisedPin = !engaged();
            selector.position.y -= 0.02;
          }
        }
        if (u > 29.6 && u < 30.6) {
          for (const [i, row] of counters.entries()) {
            const item = GOODS[i], { received, rejected, kit } = manifest(index, item);
            const stroke = rejected ? -0.042 : 0.132 * (kit ? 1 : received / SENT[item]);
            const expected = i > GOODS.indexOf(load) ? 0 : stroke;
            if (Math.abs(row.position.z + 0.101 - expected) > 1e-5) wrong++;
            records++;
          }
        }
        if (u > 10 && u < 43) gateRoom.sample(t);
        if (index === 8 && before !== dish.visible) {
          if (hoist.sled.position.x < PIT.tunnel || hoist.platform.position.y > -2)
            faults.push('Bowl appeared on an exposed lift');
          changed++;
        }
        if (dish.visible && grain.visible && hoist.platform.visible) {
          for (let k = 0; k < pile.count; k++) {
            const y = pile.getY(k) * grain.scale.y + grain.position.y;
            const radius = Math.hypot(pile.getX(k) * grain.scale.x, pile.getZ(k) * grain.scale.z);
            const inside = 0.057 + 0.03 * (y - 0.014) / 0.064;
            outside = Math.max(outside, radius - inside, 0.014 - y, y - 0.078);
            edges++;
          }
        }
        if (load === 'sack' && u > 29.6 && u < 34 && seam.visible && seam.scale.x > 0.25) torn++;
        if (stream.visible) {
          if (!dish.visible || !hoist.platform.visible) lost++;
          const level = grain.position.y + 0.023 * grain.scale.y;
          for (let k = 0; k < stream.count; k++) {
            stream.getMatrixAt(k, drop);
            if (drop.elements[0] < 0.0005) continue;
            dish.worldToLocal(stream.localToWorld(p.setFromMatrixPosition(drop)));
            if (p.y > 0.078) continue;
            if (Math.hypot(p.x, p.z) > 0.087 || p.y < level - 0.0001) spilled++;
            if (p.y < level + 0.004) {
              error = Math.max(error, Math.abs(p.y - level - 0.003));
              spills++;
            }
          }
        }
        if (cracked.visible !== (index === 8) || cracked.visible === intact.visible) lost++;
        const { action, rejected, phase, gate, catchGrip } = unloading(index, t);
        if (u === (rejected ? 28 : 34)) cage.sample(node, load, rejected);
        if (u >= 34 && u <= 58 && i % 6 === 0) cage.travel(node, u, rejected);
        if (load === 'sack' && u > 21 && u < 36) {
          const moved = Math.abs(dish.position.x - priorX);
          motion += moved;
          if (moved || stream.visible || catchGrip === 1) {
            const contact = bearers.contacts().at(-1);
            if (catchGrip !== 1 || !contact || contact.curl <= 0.55 || contact.across > 0.01) missed++;
            else {
              clamped++;
              panGap = Math.max(panGap, Math.hypot(contact.off, contact.along));
              panWrist = Math.max(panWrist, contact.wrist * 180 / Math.PI);
              panElbow = Math.max(panElbow, contact.bend * 180 / Math.PI);
              if (!slipped && moved) {
                hoist.handle.position.y += 0.09;
                const check = bearers.contacts().at(-1)!;
                slipped = Math.hypot(check.off, check.along) > 0.075;
                hoist.handle.position.y -= 0.09;
              }
            }
          }
          for (const probe of people[1]) {
            hoist.shutter.worldToLocal(probe.joint.localToWorld(p.copy(probe.local)));
            const gap = Math.hypot(Math.max(0, Math.abs(p.x - 0.56) - 0.028),
              Math.max(0, Math.abs(p.z - 0.034) - 0.525), Math.max(0, -p.y, p.y - 1.55)) - probe.radius;
            if (gap < panel) {
              panel = gap;
              where = probe.name + '@' + t.toFixed(3);
            }
          }
        }
        if (action.z < BAY.bar) for (const probes of people) {
          for (const { joint, local, pos, radius, name } of probes) {
            joint.localToWorld(pos.copy(local));
            const margin = Math.hypot(Math.max(0, Math.abs(pos.x - DESK.x - 0.03) - DESK.deep / 2),
              Math.max(0, Math.abs(pos.z - DESK.z) - DESK.wide / 2),
              Math.max(0, COURT + 0.81 - pos.y, pos.y - COURT - 0.885)) - radius;
            if (margin < stand) {
              stand = margin;
              closest = name + '@' + t.toFixed(2);
            }
          }
        }
        if (gate === 0) {
          shut++;
          if (!blocked(BAY.x, BAY.bar)) collisions++;
        }
        if (gate === 1 && Math.abs(action.z - BAY.bar) > 1.1 && u < 18.45) {
          raised++;
          if (blocked(BAY.x, BAY.bar)) collisions++;
        }
        if (action.lift > 0 && !blocked(action.x, action.z)) collisions++;
        if (u < 0 || rejected && u > 55.35) {
          train.bed.worldToLocal(node.getWorldPosition(p));
          const here = atTail(load, t);
          deck = Math.max(deck, Math.hypot(p.x + here.x, p.y - here.y, p.z + here.z));
        }
        if (node.visible && i > -hz) {
          const speed = node.position.distanceTo(last) / dt;
          if (speed > fastest) {
            fastest = speed;
            reason = load + '@' + t;
          }
          twist = Math.max(twist, node.quaternion.angleTo(lastQ) / dt);
        }
        last.copy(node.position);
        lastQ.copy(node.quaternion);
        if (node.visible !== (u < 43 || rejected)) lost++;
        // Negative lead-in frames still describe the preceding load's return.
        if (u >= 0 && phase >= 24.2 && (rejected || u < 43)) {
          seated++;
          const y = COURT + hoist.platform.position.y;
          drift = Math.max(drift, Math.abs(node.position.y - y));
          if (!rejected) drift = Math.max(drift, Math.abs(node.position.x - BAY.x - hoist.sled.position.x));
        }
        if (u > 25.33 && u < 32.06) {
          grips.length = 0;
          clerk.contacts(grips);
          if (grips.length !== 2) lost++;
          for (const contact of grips) {
            bent = Math.max(bent, contact.bend * 180 / Math.PI);
            angled = Math.max(angled, contact.wrist * 180 / Math.PI);
            skew = Math.max(skew, contact.across);
            curl = Math.min(curl, contact.curl);
            const err = Math.hypot(contact.off, contact.along);
            if (err > hand) {
              hand = err;
              when = load + '@' + t.toFixed(3);
            }
            count++;
          }
          if (!canary && u > 27.8) {
            pin.position.y += 0.095;
            grips.length = 0;
            clerk.contacts(grips);
            canary = grips.some(g => Math.hypot(g.off, g.along) > 0.075);
            pin.position.y -= 0.095;
          }
          if (u > 27.9 && u < 29.5 && poise.position.x >= -0.16) lost++;
          if (load === 'sack' && u >= 27.6 && u <= 30.3 && Math.abs(poise.position.x + 0.268) < 1e-6)
            fullWeight++;
        }
        if (action.lift > 0 && i % 4 === 0) {
          const contacts = bearers.contacts();
          // The second man can already be reaching for the pan as the
          // first man lowers his sack. Only the first two hands carry it.
          const required = load === 'chest' ? 4 : 2;
          if (contacts.length !== required + Number(catchGrip > 0)) lost++;
          for (const c of contacts.slice(0, required)) if (Math.hypot(c.off, c.along) > 0.004) lost++;
        }
      }
    }
  }
  for (let i = 297 * hz; i < 316 * hz; i++) {
    step(dt, 8, i / hz);
    bill.sample(i / hz);
  }
  bill.report(measured, faults);
  pausedGate(group, bearers, step, hz, measured, faults);
  step(dt, 10, DELIVERY.gone);
  gateRoom.report(measured, faults);
  cage.report(measured, faults);
  measured.push(`Scale desk clearance ${stand.toFixed(4)} m ${closest}`);
  if (!(stand >= 0 && Number.isFinite(stand))) faults.push('Bearer clipped the scale desk');
  measured.push(`Receiving bar ${raised} clear, ${shut} closed, ${collisions} mismatches`);
  if (!raised || !shut || collisions || bearers.crew.some(n => !n.visible)) faults.push('Receiving lane collision');
  measured.push(`Spill bowl ${spills} landings, ${spilled} missed, surface gap ${error.toFixed(5)} m`);
  if (spills < hz * 3 || spilled || changed !== 2 || error > 0.0011) faults.push('Grain missed the catch bowl');
  measured.push(`Grain ${edges} edges, outside ${outside.toFixed(5)} m, split ${torn} frames`);
  if (edges < 100 || outside > 0.0001) faults.push('Pile crossed the inside of the bowl');
  if (torn < hz * 4) faults.push('Tear vanished above the lift');
  if (fullWeight < 2.6 * hz) faults.push('Grain in the bowl left the scale reading');
  measured.push(`Counter pin ${advances} advances, detached ${detached}, ${records} readings, wrong ${wrong}`);
  if (advances < 8 * hz || detached || !raisedPin || records < 19 * hz || wrong) faults.push('Receipt counter');
  measured.push(`Pan ${clamped} held, missed ${missed}, travel ${motion.toFixed(4)}, gap ${panGap.toFixed(5)} m, `
    + `wrist ${panWrist.toFixed(1)}°, elbow ${panElbow.toFixed(1)}°, canary ${slipped}`);
  measured.push(`Pan worker to shutter ${panel.toFixed(4)} m ${where}`);
  if (!(panel > 0 && Number.isFinite(panel))) faults.push('Pan worker through shutter');
  if (!slipped || missed || clamped < 5 * hz || Math.abs(motion - 0.105) > 1e-4 ||
      !(panGap < 0.003 && panWrist < 45 && panElbow < 142)) faults.push('Pan moved outside the grip');
  measured.push(`Bearing ${seated} samples, platform ${drift.toFixed(5)}, deck ${deck.toFixed(5)} m`);
  measured.push(`Clerk ${count} contacts, gap ${hand.toFixed(5)} m ${when}, canary ${canary}`);
  measured.push(`Vessels ${fastest.toFixed(3)} m/s ${reason}, turn ${twist.toFixed(2)} rad/s, lost ${lost}`);
  if (seated < hz * 12 || drift > 0.0005 || deck > 0.0005) faults.push('Unsupported cargo');
  measured.push(`Clerk elbow ${bent.toFixed(1)}°, wrist ${angled.toFixed(1)}°, `
    + `skew ${skew.toFixed(4)}, curl ${curl.toFixed(2)}`);
  if (!(bent < 142 && angled < 45 && skew < 0.01 && curl > 0.55)) faults.push('Scale grip or wrist');
  if (hand > 0.003 || !canary || count < 60 * hz) faults.push('Scale hand missed the slide');
  if (lost || fastest > 1.3 || twist > 2.5) faults.push('Cargo discontinuity');
  if (obstacles.length !== base || train.root.visible) faults.push('Team failed to clear the yard');
  return { measured, faults };
}
