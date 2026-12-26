// Run the production arm and prop code without a village boot. Each entry starts a new
// take except adjacent actions, where we keep the previous frame to catch sudden reaches.
import { Vec3, type World } from '../../src/engine/api/index.ts';
import { PEOPLE } from '../../src/data/neighbours';
import type { Resident } from '../../src/data/neighbourTalk';
import type { Task } from '../../src/world/neighbourDay';
import { makeNeighbour } from '../../src/world/neighbourModel';
import { moveNeighbour } from '../../src/world/neighbourMotion';

const clips: [Task, number, boolean?][] = [
  ['carry', 1], ['fill', 8], ['check', 3], ['carry', 1],
  ['deliver', 1, true], ['unload', 4], ['arrange', 4],
  ['sit', 2, true], ['sew', 4], ['stretch', 5],
  ['order', 3, true], ['toast', 3], ['drink', 4],
  ['wave', 3, true], ['nod', 3], ['listen', 2], ['point', 3],
  ['warm', 3, true], ['stir', 3], ['scrub', 3], ['press', 3], ['wipe', 3],
  ['read', 2], ['draw', 4], ['rest', 2], ['walk', 3],
];

export async function residentStudy(name: string, scene: World, from: string) {
  if (!Object.hasOwn(PEOPLE, name)) throw new Error('Unknown resident ' + name);
  const id = name as Resident;
  const body = await makeNeighbour(id), { j } = body;
  scene.add(j.root);
  if (from === 'wake') return (await import('./rising')).morningStudy(scene, body);
  let length = 0;
  const steps = clips.map(([step, seconds]) => {
    const at = length;
    length += seconds;
    return { step, at };
  });
  const previous = [new Vec3(), new Vec3()], hand = new Vec3(), shoulder = new Vec3();
  let jump = 0, when = 0, last = -1, highest = -Infinity, highAt = 0;
  const jumps = new Map<Task, number>();
  return {
    steps,
    pose(t: number) {
      if (t >= length) return;
      const i = steps.findLastIndex(s => t >= s.at);
      const [task, duration, cut] = clips[i], at = t - steps[i].at;
      const fresh = last < 0 || (!!cut && i !== last);
      const paired = task === 'wave' || task === 'nod' || task === 'point' || task === 'listen';
      moveNeighbour(body, {
        id, task, at, duration, x: 0, z: 0, facing: 0, empty: i === 0,
        speed: task === 'walk' ? 1.17 : 0,
        seat: task === 'sit' || task === 'sew' || task === 'stretch',
        partner: paired ? (id === 'pip' ? 'mara' : 'pip') : undefined,
        focus: paired ? { x: task === 'point' ? 1.6 : 0, z: 1, facing: Math.PI } : undefined,
      }, 1 / 60, t, fresh);
      for (const s of [0, 1]) {
        (s ? j.handR : j.handL).getWorldPosition(hand);
        (s ? j.shoulderR : j.shoulderL).getWorldPosition(shoulder);
        const d = hand.distanceTo(previous[s]);
        if (!fresh && d > jump) { jump = d; when = t; }
        if (!fresh) jumps.set(task, Math.max(jumps.get(task) ?? 0, d));
        if (task !== 'drink' && hand.y - shoulder.y > highest) {
          highest = hand.y - shoulder.y;
          highAt = t;
        }
        previous[s].copy(hand);
      }
      last = i;
    },
    read() {
      if (last < 0 || !Number.isFinite(highest + jump)) throw new Error('Missing resident poses');
      if (jump > 0.055) throw new Error('Sudden wrist movement of ' + (100 * jump).toFixed(1) + ' cm at ' + when.toFixed(2) + ' s');
      return [`Largest wrist step ${(100 * jump).toFixed(1)} cm at ${when.toFixed(2)} s, highest wrist relative to shoulder outside sip ${(100 * highest).toFixed(1)} cm at ${highAt.toFixed(2)} s`,
        [...jumps].map(([name, d]) => name + ' ' + (d * 100).toFixed(1)).join(', ') + ' cm per frame'];
    },
  };
}
