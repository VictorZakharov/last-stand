// Read the posed wrists and boot soles in motion, including the unlabelled walk
// between tasks. A middle-of-action pose alone missed a 62 cm step at the brush.
import { Quat, Raycaster, Vec3, type Node } from '../../src/engine/api/index.ts';
import type { Body } from '../../src/world/castle/folk';
import { grip } from '../../src/world/castle/fingertips';
import { aloftAt, groundHeight, onStorey } from '../../src/world/ground';
import { FRONT, FRONT_FOOT, groundAt } from '../../src/data/castlePlan';
import { PLACES } from '../../src/data/castle';
import { KEEP_PLACES } from '../../src/data/castleKeep';
import { DESK } from '../../src/world/castle/castellan';

const point = new Vec3(), turn = new Quat(), down = new Vec3(0, -1, 0);
const degrees = 180 / Math.PI;

class Peak {
  value = 0;
  when = '';
  add(value: number, task: string, time: number) {
    if (value <= this.value) return;
    this.value = value;
    this.when = task + '@' + time.toFixed(2);
  }
  get text() { return this.value.toFixed(1) + ' ' + this.when; }
}

// At rest, measure both metal contacts across the actual hole in the ring.
// The fingers used to return to exactly the right spot with no hook there.
function keySeat(ring: Node, hand: Body['hands']['R']) {
  const hook = ring.parent!.getObjectByName('key hook');
  if (!hook) throw Error('Missing key hook');
  const ray = new Raycaster(), origin = new Vec3(), axis = new Vec3(), at = new Vec3();
  let checked = 0, gap = 0, fingers = Infinity, seated = false;
  let nearest = '';
  return {
    sample(moved: number, task: string, time: number) {
      const resting = moved < 0.0001;
      if (resting && !seated) {
        ring.updateWorldMatrix(true, true);
        hook.updateWorldMatrix(true, true);
        ring.getWorldPosition(origin);
        for (const x of [-0.019, 0.019]) {
          axis.set(x, 0.0175, 0).transformDirection(ring.matrixWorld);
          ray.set(origin, axis);
          const inside = ray.intersectObject(ring)[0]?.distance ?? Infinity;
          ray.set(at.copy(origin).addScaledVector(axis, 0.05), axis.negate());
          const stud = ray.intersectObject(hook)[0]?.distance ?? Infinity;
          gap = Math.max(gap, Math.abs(0.05 - inside - stud));
        }
        checked++;
      }
      seated = resting;
      if (!ring.visible || !hook.visible) gap = Infinity;
      if (moved > 0.12) return;
      for (const finger of [hand.thumb, hand.f[0]]) {
        hook.worldToLocal(finger.j[2].localToWorld(at.set(0, -finger.len[2], 0)));
        const side = Math.abs(at.x) - 0.019, high = at.y - 0.0175;
        const depth = Math.max(0, at.z - 0.012, -0.041 - at.z);
        const space = Math.hypot(side, high, depth) - 0.0068 - finger.r * hand.vis.scale.x;
        if (space < fingers) {
          fingers = space;
          nearest = (finger === hand.thumb ? 'thumb ' : 'index ') + task + '@' + time.toFixed(3);
        }
      }
    },
    report(name: string, measured: string[], faults: string[]) {
      measured.push(`Key hook ${name} seated ${checked}, gap ${gap.toFixed(4)} m, pad clearance ${fingers.toFixed(
        4)} m ${nearest}`);
      if (!checked || !(gap < 0.001) || fingers < -0.001) faults.push('Key hook contact ' + name);
    },
  };
}

/** Track tool contact, foot support and joint motion between actions. */
export function transitions(node: Node) {
  const { j, hands, gait } = node.userData.motionRig as Pick<Body, 'j' | 'hands' | 'gait'>;
  const name = node.name.slice(7) + (node.userData.post ?? '');
  const belt = ['warded keys', 'gate token'].flatMap((part, index) => {
    const item = j.hips.getObjectByName(part);
    if (!item) return [];
    const hand = item.position.x < 0 ? hands.R : hands.L;
    return [{ item, hand, edge: index ? 0.016 : 0.035, seat: index ? undefined : keySeat(item, hand),
      base: item.position.clone(),
      last: item.position.clone(), gap: 0, step: 0, checked: 0, lift: 0, away: 0, finger: 0, loose: 0, at: '' }];
  });
  const touch = new Vec3();
  const wrists = [hands.L, hands.R].map(hand => ({ hand, at: new Vec3(), q: new Quat() }));
  const boots = [j.ankleL, j.ankleR].map((ankle, index) => ({
    ankle, ...gait.legs.measureFeet()[index],
    last: new Vec3(), standing: false, knee: index ? j.kneeR : j.kneeL, bent: new Quat(),
  }));
  const reach = new Peak(), twist = new Peak(), bend = new Peak(), skid = new Peak(), pace = new Peak();
  const release = new Peak(), signal = new Peak();
  let afterPage = -1, exits = 0;
  // Include the wood trim at the front. A wrist above the top can still
  // drag the fingertips down through it on the first step away.
  const [dx, dz] = KEEP_PLACES.desk;
  const table = node.name === 'castle chronicler'
    ? { x: dx, z: dz, y: 0.89, half: 1, depth: 0.475 }
    : node.name !== 'castle castellan' ? undefined
    : { x: PLACES.table.x, z: PLACES.table.z + DESK.out, half: 1.25, depth: 0.525,
      y: groundAt(PLACES.table.x, PLACES.table.z) + DESK.top };
  let clearance = Infinity, fingerAt = '', tested = 0;
  const flex = new Peak(), rise = new Peak(), high = new Peak(), sink = new Peak();
  let lastY = 0, airborne = 0, walking = 0;
  const breaks = new Map<string, string>();
  const bends = new Map<string, Peak>();
  const previous = new Vec3();
  let last = '', frames = 0, steps = 0, distance = 0, planted = 0, slipping = 0;
  return {
    sample(t: number) {
      if (!node.visible) {
        last = '';
        return;
      }
      const task = node.userData.action || node.userData.task || 'walk';
      for (const key of belt) {
        const { hand, item, base } = key;
        const moved = item.position.distanceTo(base);
        key.seat?.sample(moved, task, t);
        key.step = Math.max(key.step, key.last.distanceTo(item.position));
        key.last.copy(item.position);
        if (task !== 'inspect') key.away = Math.max(key.away, moved);
        const { phase } = node.userData;
        if (Math.min(phase, 1 - phase) < 0.18) key.loose = Math.max(key.loose, moved);
        if (moved < 0.006) continue;
        key.lift = Math.max(key.lift, moved);
        hand.vis.localToWorld(touch.set(grip.x * hand.s, grip.y, grip.z));
        item.localToWorld(point.set(0, key.edge, 0));
        key.gap = Math.max(key.gap, point.distanceTo(touch));
        // Follow the actual pads. A perfectly centred grip can still drive a finger
        // through the brass as the face tilts up for inspection.
        const token = item.name === 'gate token';
        for (const finger of [hand.thumb, hand.f[0]]) {
          item.worldToLocal(finger.j[2].localToWorld(point.set(0, -finger.len[2], 0)));
          const radial = Math.hypot(point.x, point.y);
          const side = finger === hand.thumb ? -1 : 1;
          const distance = token ? side * point.z - 0.003 : Math.hypot(radial - 0.035, point.z) - 0.004;
          const error = Math.max(Math.abs(distance - finger.r * hand.vis.scale.x),
            token ? radial - 0.023 : -side * point.z);
          if (error > key.finger) {
            key.finger = error;
            key.at = (side > 0 ? 'index' : 'thumb') + '@' + phase.toFixed(3);
          }
        }
        key.checked++;
      }
      const change = last === task ? task : last + '→' + task;
      if (last === 'turnPage' && task !== last) {
        afterPage = t + 0.4;
        exits++;
      }
      if (last) distance += previous.distanceTo(node.position);
      previous.copy(node.position);
      for (const { hand, at, q } of wrists) {
        const joint = hand.vis.parent!;
        node.worldToLocal(joint.getWorldPosition(point));
        hand.vis.getWorldQuaternion(turn);
        if (last) {
          const travel = at.distanceTo(point) * 1000, rotation = turn.angleTo(q) * degrees;
          reach.add(travel, change, t);
          twist.add(rotation, change, t);
          if (task === 'wave' || last === 'wave' || task === 'point' || last === 'point')
            signal.add(travel, change, t);
          if (table && Math.abs(node.position.z - table.z) < 1.6) {
            const side = hand.s > 0 ? 'left ' : 'right ';
            if (t < afterPage || (task === 'turnPage' && node.userData.phase >= 0.88))
              release.add(rotation, side + change, t);
            for (const finger of [...hand.f, hand.thumb]) {
              finger.j[2].localToWorld(touch.set(0, -finger.len[2], 0));
              const gap = Math.max(Math.abs(touch.x - table.x) - table.half,
                Math.abs(touch.z - table.z) - table.depth, touch.y - table.y)
                - finger.r * hand.vis.scale.x * node.scale.x;
              tested++;
              if (gap < clearance) {
                clearance = gap;
                fingerAt = side + change + '@' + t.toFixed(3) + ' at ' + touch.toArray().map(n => n.toFixed(3));
              }
            }
          }
          if ((travel > 95 || rotation > 48) && !breaks.has(change))
            breaks.set(change, (hand === hands.L ? 'L' : 'R') + Math.round(travel) + 'mm/'
              + Math.round(rotation) + '°');
        }
        at.copy(point);
        q.copy(turn);
        const angle = point.copy(down).applyQuaternion(hand.vis.quaternion).applyQuaternion(
          joint.quaternion).angleTo(down);
        bend.add(angle * degrees, task, t);
        if (angle * degrees > 73) {
          const key = (hand === hands.L ? 'L ' : 'R ') + task;
          if (!bends.has(key)) bends.set(key, new Peak());
          bends.get(key)!.add(angle * degrees, key + ':' + (node.userData.phase ?? 0).toFixed(2), t);
        }
      }
      const height = j.hips.getWorldPosition(point).y - node.position.y;
      if (last) rise.add(Math.abs(height - lastY) * 1000, change, t);
      lastY = height;
      let lowest = Infinity;
      for (const boot of boots) {
        // The solver can already be planted while the rendered boot is coming
        // down. Follow the ball of the foot against the floor it actually sees.
        const clearance = (z: number) => {
          boot.ankle.localToWorld(point.set(0, -boot.sole, z));
          if (node.name === 'castle guard' && Math.abs(point.x) < FRONT.half && point.z >= FRONT.wall
            && point.z <= FRONT_FOOT + 0.5)
            return point.y - groundAt(point.x, point.z);
          return point.y - onStorey(aloftAt(node.position.y), () => groundHeight(point.x, point.z));
        };
        const heel = clearance(-boot.heel), toe = clearance(boot.toe), ball = clearance(0.115);
        lowest = Math.min(lowest, heel, toe, ball);
        const fixed = ball < 0.003;
        if (last) flex.add(boot.bent.angleTo(boot.knee.quaternion) * degrees, change, t);
        boot.bent.copy(boot.knee.quaternion);
        if (last && fixed && boot.standing) {
          const slip = Math.hypot(point.x - boot.last.x, point.z - boot.last.z);
          planted++;
          if (slip > 0.01) slipping++;
          if (slip * 1000 > skid.value) {
            const side = boot.ankle === j.ankleL ? 'L' : 'R';
            skid.add(slip * 1000, change + ' ' + side + ' z' + point.z.toFixed(3) + ' root '
              + node.position.z.toFixed(3), t);
          }
        }
        if (last && fixed && !boot.standing) steps++;
        if (last) pace.add(point.distanceTo(boot.last) * 1000, change, t);
        boot.last.copy(point);
        boot.standing = fixed;
      }
      if (gait.speed > 0.5) {
        walking++;
        if (lowest > 0.015) airborne++;
        if (lowest * 1000 > high.value) high.add(lowest * 1000, change + ' z' + node.position.z.toFixed(3), t);
        sink.add(-lowest * 1000, change, t);
      }
      last = task;
      frames++;
    },
    report(measured: string[], faults: string[], hz = 30) {
      measured.push(`Hands ${name} step ${reach.text}, turn ${twist.text}, bend ${bend.text}`);
      if (signal.value && ['castle gateSergeant', 'castle castellan', 'castle cook'].includes(node.name)) {
        measured.push(`Signal ${name} step ${signal.text}`);
        if (signal.value * hz > 2850 || twist.value > 45) faults.push('Abrupt signal or wrist turn ' + name);
      }
      if (exits) {
        measured.push(`Page release ${name} ${exits} turns, peak ${release.text}`);
        measured.push(`Desk edge ${tested} tips, nearest ${clearance.toFixed(4)} m ${fingerAt}`);
        if (!tested || !(clearance >= -0.001)) faults.push('Fingers through desk ' + name);
        if (release.value * hz > 750) faults.push('Abrupt hand after page turn ' + name);
      }
      for (const key of belt) {
        const { item, gap, lift, step, checked, away } = key;
        key.seat?.report(name, measured, faults);
        if (!checked && frames < 1500) continue;
        measured.push(`Belt ${name} ${item.name} ${checked} frames, gap ${gap.toFixed(4)} m, step ${step.toFixed(
          3)}, lift ${lift.toFixed(3)}, away ${away.toFixed(3)}`);
        measured.push(`Pads ${item.name} gap ${key.finger.toFixed(4)} m ${key.at}, unclasped ${
          key.loose.toFixed(4)} m`);
        if (checked < 12 || gap > 0.006 || step > 0.06 || lift < 0.23
          || away > 0.001 || key.finger > 0.002 || key.loose > 0.001)
          faults.push('Belt contact ' + name + ' ' + item.name);
      }
      if (breaks.size) measured.push('Changes ' + name + ' ' + [...breaks].map(([k, v]) => k + ' ' + v).join(', '));
      if (bends.size) measured.push('Bends ' + name + ' ' + [...bends.values()].map(b => b.text).join(', '));
      if (distance > 0.5) measured.push(`Boots ${name} ${distance.toFixed(1)} m, ${steps} steps, slip ${
        slipping}/${planted}, peak ${skid.text}, swing ${pace.text}`);
      if (walking) measured.push(`Stride ${name} air ${airborne}/${walking}, high ${high.text}, sink ${
        sink.text}, knee ${flex.text}, hips ${rise.text}`);
      if (!frames || !Number.isFinite(reach.value + bend.value + twist.value
        + skid.value)) faults.push('Missing motion for ' + name);
      if (['castle carrier', 'castle falconer', 'castle gardener', 'castle guard', 'castle page', 'castle smith',
        'castle stablehand'].includes(node.name) &&
          (reach.value * hz > 2850 || twist.value > 48
            || bend.value > 75)) faults.push('Abrupt reach or bent wrist for ' + name);
      if (['castle quartermaster', 'castle castellan', 'castle chronicler'].includes(node.name)
          && (reach.value > 110 || twist.value > 45 || bend.value > 76)) faults.push('Wrist jump or bend for ' + name);
      if (distance > 5 && (!planted || steps < 3)) faults.push('No steps for ' + name);
      if (distance > 5 && (slipping > planted * 0.01 || skid.value > 15)) faults.push('Sliding feet for ' + name);
      // Perrin's outside boot used to leave the floor for eleven frames
      // as he turned back from the bookcase at 60 Hz.
      const precise = node.name === 'castle guard' || node.name === 'castle chronicler';
      const support = precise && distance > 12 ? 15 : 35;
      // A swinging toe can move at 6 m/s. Keep planted feet measured in absolute millimetres.
      if (walking && (high.value > support || sink.value > 12 || flex.value * hz > 780 || pace.value * hz > 6000))
        faults.push('Lost support or abrupt stride for ' + name);
    },
  };
}
