// Keep sight of each actual prop from the supper call through the first job back.
import { CASTLE_FOLK, CASTLE_HANDS } from '../../src/data/castle';
import { supperSpot } from '../../src/data/castleHours';
import { KEEP_FOLK } from '../../src/data/castleKeep';
import { groundAt } from '../../src/data/castlePlan';
import { Box3, type Mesh, Node, Vec3, World } from '../../src/engine/api/index.ts';
import { fistAxisLocal, preloadHands } from '../../src/entities/models/hands';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { Company } from '../../src/world/castle/company';
import type { Body } from '../../src/world/castle/folk';
import { castleMats } from '../../src/world/castle/mats';
import { keepRelief } from '../../src/world/castle/storey';
import { FORK, PAD, RACK } from '../../src/world/castle/toolStations';
import { wardRelief } from '../../src/world/castle/wardFloors';
import { setRelief } from '../../src/world/ground';
import { transitions } from './transitions';

const shifts = [
  ['gateSergeant', 19, 'inspect', ['warded keys', 'gate token', 'token keeper']],
  ['quartermaster', 18.5, 'warm', ['polished sword', 'oiling cloth']],
  ['carrier', 17.5, 'lift', ['yoke beam']],
] as const;

function visible(item: Node, root: Node): boolean {
  for (let part: Node | null = item; part?.visible; part = part.parent) if (part === root) return true;
  return false;
}

/** The camera looking across the bench foreshortens the free hand against
 * the nearer rest. Check the posed fingers against both pads and uprights. */
function padClearance(group: Node, actor: Node, { hands }: Body) {
  const stand = group.getObjectByName('blade rest')!;
  const boxes = stand.children.flatMap(part => {
    const mesh = part as Mesh;
    if (!mesh.isMesh) return [];
    mesh.updateWorldMatrix(true, false);
    return [new Box3().setFromBufferAttribute(mesh.geometry.attributes.position).applyMatrix4(mesh.matrixWorld)];
  });
  const surface = hands.R.bareSkin!;
  const p = new Vec3();
  let closest = Infinity, when = 0, samples = 0;
  return {
    sample() {
      if (actor.position.distanceTo(stand.position) > 1.5) return;
      hands.R.vis.updateWorldMatrix(true, true);
      const pose = surface.poser();
      for (let i = 0; i < surface.geometry.attributes.position.count; i++) {
        pose(i, p).applyMatrix4(surface.matrixWorld);
        for (const box of boxes) {
          const gap = box.distanceToPoint(p);
          if (gap < closest) {
            closest = gap;
            when = G.time;
          }
        }
      }
      samples++;
    },
    report(measured: string[], faults: string[]) {
      measured.push('Bram free hand to pads ' + closest.toFixed(4) + ' at ' + when.toFixed(2)
        + ' over ' + samples + ' poses');
      if (!samples || boxes.length !== 4 || closest < 0.01 || !isFinite(closest)) {
        faults.push('Free hand over blade rest');
      }
    },
  };
}

/** Follow the tools from the last stroke before supper to the first one on return. */
export async function shiftGear(hz: number) {
  G.scene = new World();
  G.player = { pos: { x: 0, z: 13 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  await preloadHands();
  const measured: string[] = [], faults: string[] = [];
  for (const [id, hour, action, names] of shifts) {
    const inside = id === 'quartermaster', carrier = id === 'carrier';
    G.arena = { place: 'studio', room: inside ? 'castleKeep' : 'castle',
      obstacles: [], wall: { most: 72, clearInterior() {}, standsIn: () => true } } as unknown as typeof G.arena;
    holdHour(hour - 0.01);
    const group = new Node();
    if (inside) setRelief(keepRelief());
    else if (!carrier) setRelief(null); // No stair route in the isolated gate rehearsal.
    else {
      const floor = wardRelief();
      let step = floor.next();
      while (!step.done) step = floor.next();
      setRelief(step.value);
    }
    const company = new Company({ group, mats: castleMats(inside), storey: inside ? new Node() : undefined,
      obstacles: [], floorAt: carrier ? groundAt : undefined });
    for (const wait of company.seating(CASTLE_HANDS.filter(h => h.livery === id),
      (inside ? KEEP_FOLK : CASTLE_FOLK).filter(f => f.id === id))) await wait;
    const actor = group.getObjectByName('castle ' + id)!;
    const props = names.map(name => actor.getObjectByName(name)!);
    const [tool] = props;
    const mount = tool.parent;
    const body = actor.userData.motionRig as Body;
    const { hands, j } = body;
    const free = inside ? padClearance(group, actor, body) : undefined;
    const movement = transitions(actor);
    const elbows = [j.elbowL, j.elbowR].map(part => ({ part, at: new Vec3() }));
    const [x, z] = supperSpot(id)!;
    const last = new Vec3(), point = new Vec3(), grip = new Vec3(), prev = actor.position.clone();
    const grips: Node[] = [];
    if (carrier) tool.traverse(part => { if (part.name === 'sliding grip') grips.push(part); });
    if (carrier && grips.length !== 2) throw Error('Missing yoke grips');
    let called = 0, arrived = 0, returned = false, hidden = 0, first = '', moving = 0;
    let releases = 0, pickups = 0, contact = 0, jump = 0, held = true, pours = 0, lastPour = '', when = '';
    let parked = 0, elbow = 0, peak = '', release = 0, pickup = 0, drift = 0;
    const rest = carrier ? new Vec3(RACK.at[0] + FORK.back, FORK.y + groundAt(...RACK.at), RACK.at[1])
      : actor.localToWorld(new Vec3(PAD.x, PAD.y, PAD.z));
    for (let frame = 1; frame <= 170 * hz; frame++) {
      G.time = frame / hz;
      company.update(1 / hz, G.time);
      free?.sample();
      const data = actor.userData;
      if (!called && data.action === action && data.phase >= 0.5) {
        called = frame;
        prev.copy(actor.position);
        holdHour(hour);
      }
      if (!called) continue;
      if (carrier || inside) movement.sample(G.time);
      for (const item of elbows) {
        actor.worldToLocal(item.part.getWorldPosition(point));
        const travel = item.at.distanceTo(point);
        if (frame > called && travel > elbow) {
          elbow = travel;
          peak = G.time.toFixed(2);
        }
        item.at.copy(point);
      }
      if (data.action === 'tip' && data.task !== lastPour && data.phase > 0.8) {
        lastPour = data.task;
        pours++;
      }
      // The isolated workshop omits the walls and stair route between the courts.
      moving = Math.max(moving, Math.hypot(prev.x - actor.position.x, prev.z - actor.position.z));
      prev.copy(actor.position);
      const missed = props.filter(part => !visible(part, group));
      if (missed.length) {
        hidden++;
        if (!first) first = missed.map(p => p.name).join(', ') + ' at ' + G.time.toFixed(2);
      }
      const inHand = tool.parent === mount;
      if (!inHand) {
        drift = Math.max(drift, tool.getWorldPosition(point).distanceTo(rest));
        parked++;
      }
      tool.localToWorld(point.set(carrier ? 0.59 : 0, inside ? 0.82 : 0, 0));
      if (inHand !== held) {
        if (held) {
          releases++;
          release = G.time;
        } else {
          pickups++;
          pickup = G.time;
        }
        jump = Math.max(jump, point.distanceTo(last));
      }
      if ((carrier || inside) && (held || inHand)) {
        for (const hand of carrier ? [hands.L, hands.R] : [hands.L]) {
          hand.vis.localToWorld(fistAxisLocal(hand, carrier ? 0.028 : 0.014, grip));
          const target = carrier ? grips.find(g => g.position.x * hand.s > 0)! : tool;
          const gap = grip.distanceTo(target.getWorldPosition(last));
          if (gap > contact) {
            contact = gap;
            when = G.time.toFixed(2);
          }
        }
      }
      held = inHand;
      last.copy(point);
      if (!arrived && Math.hypot(actor.position.x - x, actor.position.z - z) < 0.005) arrived = frame;
      if (arrived && frame === arrived + hz) holdHour(hour + 0.5);
      if (arrived && frame > arrived + hz && data.action && held) {
        returned = true;
        break;
      }
    }
    measured.push(id + ' called ' + called + ', supper ' + arrived + ', resumed ' + returned + ', hidden ' + hidden
      + ' ' + first + ', parked/picked ' + releases + '/' + pickups + ', grip ' + contact.toFixed(4)
      + ' at ' + when + ', switch ' + jump.toFixed(4) + ', pours ' + pours + ', body step ' + moving.toFixed(4)
      + ', elbow ' + elbow.toFixed(4) + ' at ' + peak
      + ', transfers ' + release.toFixed(2) + ' / ' + pickup.toFixed(2));
    if (carrier || inside) movement.report(measured, faults, hz);
    free?.report(measured, faults);
    if (!called || !arrived || !returned || hidden || moving > 1.05 / hz) faults.push(id + ' lost gear or shift');
    if ((inside || carrier) && (releases !== 1 || pickups !== 1 || jump > 0.018 || contact > 0.009 || parked < hz
      || drift > 0.001)) faults.push(id + ' missed set-down or pickup, support drift ' + drift.toFixed(4));
    if (elbow > 0.09) faults.push(id + ' elbow abrupt at ' + peak);
    if (carrier && pours !== 2) faults.push('Left full buckets');
  }
  return { measured, faults };
}
