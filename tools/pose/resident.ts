// Run the production arm and prop code without a village boot. Each entry starts a new
// take except adjacent actions, where we keep the previous frame to catch sudden reaches.
import { LitMaterial, Node, Vec3, type World } from '../../src/engine/api/index.ts';
import { box, cylinder } from '../../src/engine/api/shapes/index.ts';
import { part } from '../../src/entities/models/rig';
import { PEOPLE } from '../../src/data/neighbours';
import { BAR } from '../../src/data/tavern';
import type { Resident } from '../../src/data/neighbourTalk';
import { WORK_STEP, type Task } from '../../src/world/neighbourDay';
import { makeNeighbour } from '../../src/world/neighbourModel';
import { moveNeighbour } from '../../src/world/neighbourMotion';
import { workshop } from '../../src/world/workshop';
import { supper as setSupper } from '../../src/world/supper';
import { SOUP_X } from '../../src/world/stew';

/** Ordered activities, durations and scene breaks for the resident motion reel. */
export const clips: [Task, number, boolean?][] = [
  ['carry', 1], ['fill', 8], ['check', 3], ['carry', 1],
  ['deliver', 1, true], ['unload', 4], ['arrange', 4],
  ['sit', 2, true], ['sew', 4], ['stretch', 5],
  ['order', 3, true], ['toast', 3], ['drink', 4],
  ['wave', 3, true], ['nod', 3], ['listen', 2], ['point', 3],
  ['warm', 3, true], ['stir', 3], ['scrub', 3], ['press', 3], ['wipe', 3],
  ['read', 2], ['draw', 4], ['rest', 2], ['walk', 3], ['snack', 8, true],
];

/** Pose one frame using the same task and partner data as the daily round. */
export function poseClip(body: Awaited<ReturnType<typeof makeNeighbour>>, i: number, at: number, t: number,
  fresh: boolean,
  duration = clips[i][1]) {
  const [task] = clips[i], { id } = body;
  const paired = task === 'wave' || task === 'nod' || task === 'point' || task === 'listen';
  moveNeighbour(body, {
    id, task, at, duration, x: 0, z: 0, facing: 0, empty: i === 0,
    speed: task === 'walk' ? 1.17 : task === 'deliver' ? 1.17 * Math.min(1, (duration - at) / 0.4) : 0,
    seat: task === 'sit' || task === 'sew' || task === 'stretch',
    partner: paired ? (id === 'pip' ? 'mara' : 'pip') : undefined,
    focus: paired ? { x: 0, z: 1.38, facing: Math.PI } : undefined,
    indicated: task === 'point' ? { x: 2.4, z: 1.12, facing: 0 } : undefined,
  }, 1 / 60, t, fresh);
}

async function studioTable(scene: World, z: number, supper: boolean, press: boolean) {
  const table = new Node();
  table.rotation.y = Math.PI;
  table.position.z = z;
  scene.add(table);
  const material = (color: number) => new LitMaterial({ color });
  const mats = {
    timber: material(0x5e361e), panel: material(0xa35e2a), oak: material(0x874521),
    iron: material(0x413b38), brass: material(0xb38a43),
  };
  const room = await import('../../src/world/cottageRoom');
  room.worktop(table, mats, supper ? 1.85 : 2.16, supper ? 0.95 : 0.85);
  if (supper) room.mixingBowl(table, material(0xa5533c));
  if (press) (await import('../../src/world/pressFrame')).pressFrame(table, mats);
  return table;
}

/** Set up a resident, workstation or contact test in the pose studio. */
export async function residentStudy(name: string, scene: World, from: string) {
  if (name === 'cleaning') return (await import('./cleaning')).cleaningStudy(scene, from);
  if (name === 'beds') return (await import('./rising')).bedStudy(scene, from === 'walk' ? undefined : from);
  if (name === 'workbench') return (await import('./workbench')).workbenchStudy(scene, from);
  if (name === 'grips') return (await import('./residentGrips')).checkGrips(scene, from);
  if (!Object.hasOwn(PEOPLE, name)) throw new Error('Unknown resident ' + name);
  const id = name as Resident;
  const body = await makeNeighbour(id), { j } = body;
  scene.add(j.root);
  if (from === 'sheepdog') return (await import('./sheepdog')).dogStudy(scene, body);
  if (from === 'wake' || from === 'settle') return (await import('./rising')).morningStudy(scene, body,
    from === 'settle');
  if (from === 'scrub' || from === 'wipe' || from === 'stir') {
    const child = j.root.scale.x < 0.8, supper = from !== 'wipe', fruit = id === 'orrin' || id === 'lark';
    const z = supper ? (child ? 0.79 : 0.89) : 0.85 - (child ? 0.09 : fruit ? 0 : WORK_STEP);
    const table = await studioTable(scene, z, supper, fruit && !supper);
    const dish = supper ? setSupper(scene) : undefined;
    dish?.root.position.set(SOUP_X, 0, z - 0.278);
    if (!supper && fruit) {
      const bench = workshop('orchard', scene)!;
      const mount = bench.work.parent!.parent!;
      mount.position.set(0, 0, table.position.z - 0.85);
      mount.rotation.y = 0;
    }
    const index = clips.findIndex(c => c[0] === from);
    return {
      focus: new Vec3(-0.127, 0.914, table.position.z - 0.44), steps: [{ step: from, at: 0 }], read: () => [],
      pose(t: number) {
        if (from === 'stir') dish!.update(t);
        poseClip(body, index, t, t, t === 0, from === 'stir' ? 12 : supper ? 9 : 5);
      },
    };
  }
  if (from === 'wax' || from === 'clay' || from === 'print' || from === 'linen' || from === 'press') {
    const clay = from === 'clay', printing = from === 'print' || from === 'linen';
    const press = from === 'press';
    const task: Task = press ? 'press' : clay ? 'turnClay' : from === 'linen' ? 'layCloth' : printing ? 'printCloth'
      : 'rollWax';
    const bench = workshop(press ? 'orchard' : clay ? 'pottery' : printing ? 'dyehouse' : 'apiary', scene)!;
    const focus = new Vec3(0, clay || press ? 1.094 : 0.966, 0.493);
    const mount = press ? bench.work.parent!.parent! : bench.work.parent!;
    mount.position.x = 0;
    mount.position.z = j.root.scale.x < 0.8 ? -0.09 : press ? 0 : -WORK_STEP;
    mount.rotation.y = 0;
    await studioTable(scene, 0.85 + mount.position.z, false, press);
    return {
      steps: [{ step: task, at: 0 }], focus, read: () => [],
      pose(t: number) {
        const e = { id, task, at: t, duration: from === 'linen' ? 5 : printing ? 16 : 8, x: 0, z: 0, facing: 0,
          speed: 0, seat: false } as const;
        bench.update(e, 320 + t);
        moveNeighbour(body, e, 1 / 60, t, t === 0, task === 'printCloth' ? bench.work : undefined);
      },
    };
  }
  if (from === 'snack') {
    const index = clips.findIndex(c => c[0] === 'snack');
    const focus = new Vec3(-0.078, 1.383, 0.174).multiplyScalar(j.root.scale.x);
    return {
      steps: [{ step: 'snack', at: 0 }], focus, lip: body.mouth, read: () => [],
      pose(t: number) { poseClip(body, index, t, t, t === 0); },
    };
  }
  if (from === 'sketch') {
    const index = clips.findIndex(c => c[0] === 'draw');
    const focus = new Vec3(0, 1.12, 0.368).multiplyScalar(j.root.scale.x);
    return {
      steps: [{ step: 'sketch', at: 0 }], focus, read: () => [],
      pose(t: number) { poseClip(body, index, t, t, t === 0, 8); },
    };
  }
  if (from === 'sew') {
    const focus = new Vec3(0, 0.54 + 0.33 * j.root.scale.x, 0.33 * j.root.scale.x);
    const index = clips.findIndex(c => c[0] === 'sew');
    const steps = [{ step: 'sew', at: 0 }];
    return {
      steps, focus, read: () => [],
      pose(t: number) { poseClip(body, index, t, t, t === 0, 17); },
    };
  }
  if (from === 'hands') {
    // Simple contact surfaces at the game heights and distances. The blocks
    // keep both hands visible from the sides and don't need a village boot.
    const child = j.root.scale.x < 0.8, focus = new Vec3();
    const wood = new LitMaterial({ color: 0x7c4f34 });
    const bar = part(box(1.5, 0.056, BAR.half * 2), wood, scene, 0, BAR.top - 0.028, BAR.x - (child ? 3.22 : 3.07));
    const top = part(box(1.85, 0.056, 0.95), wood, scene, 0, 0.807, child ? 0.79 : 0.89);
    part(cylinder(0.154, 0.093, 0.117, 24), new LitMaterial({ color: 0xa5533c }), top, -0.07, 0.0865, -0.278);
    part(cylinder(0.139, 0.139, 0.006, 24), new LitMaterial({ color: 0xe4b666 }), top, -0.07, 0.148, -0.278);
    const select: Task[] = ['deliver', 'unload', 'order', 'toast', 'drink', 'stir', 'draw'];
    let length = 0;
    const steps = select.map(step => {
      const index = clips.findIndex(c => c[0] === step), at = length, duration = step === 'stir' ? 5 : clips[index][1];
      length += duration;
      return { step, index, at, duration };
    });
    let last = -1;
    return {
      steps, focus, read: () => [],
      pose(t: number) {
        const { step, index, at, duration } = steps.findLast(s => s.at <= t)!;
        const parcel = step === 'deliver' || step === 'unload';
        top.visible = step === 'stir';
        bar.visible = step === 'order' || step === 'toast' || step === 'drink';
        poseClip(body, index, t - at, t, last !== index && step !== 'unload' && step !== 'toast' && step !== 'drink',
          duration);
        last = index;
        if (parcel) body.bundle.getWorldPosition(focus).y += 0.15;
        else focus.set(-0.055, bar.visible ? (child ? 1.04 : 1.31) : top.visible ? 1.05 : j.root.scale.x * 1.18, 0.29);
      },
    };
  }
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
      const [task, , cut] = clips[i], at = t - steps[i].at;
      const fresh = last < 0 || (!!cut && i !== last);
      poseClip(body, i, at, t, fresh);
      for (const s of [0, 1]) {
        (s ? j.handR : j.handL).getWorldPosition(hand);
        (s ? j.shoulderR : j.shoulderL).getWorldPosition(shoulder);
        const d = hand.distanceTo(previous[s]);
        if (!fresh && d > jump) {
          jump = d;
          when = t;
        }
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
      if (jump > 0.055) throw new Error('Sudden wrist movement of ' + (100 * jump).toFixed(1) + ' cm at '
        + when.toFixed(2) + ' s');
      return [`Largest wrist step ${(100 * jump).toFixed(1)} cm at ${when.toFixed(2)} s, `
        + `highest wrist relative to shoulder outside sip `
          + `${(100 * highest).toFixed(1)} cm at ${highAt.toFixed(2)} s`,
        [...jumps].map(([name, d]) => name + ' ' + (d * 100).toFixed(1)).join(', ') + ' cm per frame'];
    },
  };
}
