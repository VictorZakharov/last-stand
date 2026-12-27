// Read the posed wrists and boot soles in motion, including the unlabelled walk
// between tasks. A middle-of-action pose alone missed a 62 cm step at the brush.
import { Quat, Vec3, type Node } from '../../src/engine/api/index.ts';
import type { Body } from '../../src/world/castle/folk';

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

export function transitions(node: Node) {
  const { j, hands, gait } = node.userData.motionRig as Pick<Body, 'j' | 'hands' | 'gait'>;
  const name = node.name.slice(7) + (node.userData.post ?? '');
  const wrists = [hands.L, hands.R].map(hand => ({ hand, at: new Vec3(), q: new Quat() }));
  const boots = [j.ankleL, j.ankleR].map((ankle, index) => ({
    ankle, foot: gait.legs.feet[index], sole: gait.legs.measureFeet()[index].sole,
    last: new Vec3(), standing: false,
  }));
  const reach = new Peak(), twist = new Peak(), bend = new Peak(), skid = new Peak(), pace = new Peak();
  const breaks = new Map<string, string>();
  const bends = new Map<string, Peak>();
  const previous = new Vec3();
  let last = '', frames = 0, steps = 0, distance = 0, planted = 0, slipping = 0;
  return {
    sample(t: number) {
      if (!node.visible) { last = ''; return; }
      const task = node.userData.action || node.userData.task || 'walk';
      const change = last === task ? task : last + '→' + task;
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
          if ((travel > 95 || rotation > 48) && !breaks.has(change))
            breaks.set(change, (hand === hands.L ? 'L' : 'R') + Math.round(travel) + 'mm/' + Math.round(rotation) + '°');
        }
        at.copy(point);
        q.copy(turn);
        const angle = point.copy(down).applyQuaternion(hand.vis.quaternion).applyQuaternion(joint.quaternion).angleTo(down);
        bend.add(angle * degrees, task, t);
        if (angle * degrees > 73) {
          const key = (hand === hands.L ? 'L ' : 'R ') + task;
          if (!bends.has(key)) bends.set(key, new Peak());
          bends.get(key)!.add(angle * degrees, key, t);
        }
      }
      for (const boot of boots) {
        boot.ankle.localToWorld(point.set(0, -boot.sole, 0.115));
        // The recruits plant each foot from their paired lunge instead of the walking cycle.
        const fixed = node.name === 'castle recruit' ? point.y < 0.001 : boot.foot.state === 'plant';
        if (last && fixed && boot.standing) {
          const slip = Math.hypot(point.x - boot.last.x, point.z - boot.last.z);
          planted++;
          if (slip > 0.01) slipping++;
          skid.add(slip * 1000, change, t);
        }
        if (last && fixed && !boot.standing) steps++;
        if (last) pace.add(point.distanceTo(boot.last) * 1000, change, t);
        boot.last.copy(point);
        boot.standing = fixed;
      }
      last = task;
      frames++;
    },
    report(measured: string[], faults: string[]) {
      measured.push(`Hands ${name} step ${reach.text}, turn ${twist.text}, bend ${bend.text}`);
      if (breaks.size) measured.push('Changes ' + name + ' ' + [...breaks].map(([k, v]) => k + ' ' + v).join(', '));
      if (bends.size) measured.push('Bends ' + name + ' ' + [...bends.values()].map(b => b.text).join(', '));
      if (distance > 0.5) measured.push(`Boots ${name} ${distance.toFixed(1)} m, ${steps} steps, slip ${slipping}/${planted}, peak ${skid.text}, swing ${pace.text}`);
      if (!frames || !Number.isFinite(reach.value + bend.value + twist.value + skid.value)) faults.push('Missing motion for ' + name);
      if (['castle falconer', 'castle gardener', 'castle guard', 'castle page', 'castle smith', 'castle stablehand'].includes(node.name) &&
          (reach.value > 95 || twist.value > 48 || bend.value > 75)) faults.push('Abrupt reach or bent wrist for ' + name);
      if (['castle quartermaster', 'castle castellan', 'castle chronicler'].includes(node.name)
          && (reach.value > 110 || twist.value > 45 || bend.value > 76)) faults.push('Wrist jump or bend for ' + name);
      if (distance > 5 && (!planted || steps < 3)) faults.push('No steps for ' + name);
      if (distance > 5 && slipping > planted * 0.01) faults.push('Sliding feet for ' + name);
    },
  };
}
