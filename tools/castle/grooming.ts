// A full visit to both horses, using the same rig, brush, animation clock and head meshes as the ward.
import { CASTLE_FOLK, PLACES } from '../../src/data/castle';
import { groundAt } from '../../src/data/castlePlan';
import { Node, Quat, Raycaster, Vec3, World, type Mesh } from '../../src/engine/api/index.ts';
import { fistOn, preloadHands, type Hand } from '../../src/entities/models/hands';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { Company } from '../../src/world/castle/company';
import { buildHorses } from '../../src/world/castle/horse';
import { castleMats } from '../../src/world/castle/mats';
import { OAT_BED } from '../../src/world/castle/oats';
import { castleTalk } from '../../src/world/castle/talking';
import { wardRelief } from '../../src/world/castle/wardFloors';
import { setRelief } from '../../src/world/ground';
import { sampleRate } from './sampling';

const ray = new Raycaster();
const origin = new Vec3(), direction = new Vec3();
const offset = 0.12;

// Start behind the bristles to count penetration as a negative gap. Missing the face is a failed sample.
function gap(head: Node, brush: Node, row: number): number {
  brush.localToWorld(origin.set(0, row, 0.06));
  direction.set(0, 0, 1).transformDirection(brush.matrixWorld);
  ray.set(origin.addScaledVector(direction, -offset), direction);
  return (ray.intersectObject(head)[0]?.distance ?? Infinity) - offset;
}

/** Follow the middle and both ends of the brush and the portion of oats that's still on the palm. */
export class Grooming {
  private readonly old: Node;
  private readonly sorrel: Node;
  private readonly groom: Node;
  private readonly brush: Node;
  private readonly pad: Node;
  private readonly cleaning: number[][] = [];
  private readonly inspection: number[] = [];
  private clearance = Infinity;
  private readonly head: Node;
  private readonly oats: Node;
  private readonly visits = new Map<Node, number[][]>();
  private readonly feed: number[] = [];
  private picked = false;
  private pickup = -Infinity;
  private seated = 0;
  private handful = 0;
  private highest = -Infinity;
  private margin = Infinity;
  private rimAt = '';
  private handDepth = 0;
  private grainGap = 0;
  private grainAt = 0;
  private readonly cradle: number[] = [];
  private readonly guiding = new Map<string, number[]>();
  private supportUp = 1;
  private readonly point = new Vec3();

  /** Track each tool across the task boundaries, ignoring the wearer's gait. */
  carry(hz: number) {
    const { hips, hipY, L, R } = this.groom.userData.groomHands as { hips: Node; hipY: number; L: Hand; R: Hand };
    const tools = [this.brush, this.pad].map(tool => ({
      tool, last: new Vec3(), lastTurn: new Quat(), lastWrist: new Vec3(), held: false, returns: 0,
      palm: new Quat(), twist: 0, when: '',
    }));
    const belt = new Vec3(), down = new Vec3(0, -1, 0), wrist = new Vec3(), turn = new Quat();
    let slip = 0, loose = '', roll = 0, rollAt = '', jump = 0, jumpAt = '', bend = 0, bentAt = '';
    let release = 0, releaseAt = '';
    let unsupported = 0;
    let frames = 0, hidden = 0, step = 0, where = '';
    let cleaning = false, draw = 0, putBack = 0;
    return {
      sample: () => {
        const { action, phase } = this.groom.userData;
        const wiping = action === 'brush';
        if (wiping && phase < 0.05) draw++;
        if (wiping && phase > 0.95) putBack++;
        for (const state of tools) {
          const { tool, last, lastTurn, lastWrist } = state;
          const pad = tool === this.pad;
          const hand = pad ? L : R;
          const label = tool.name + ' at ' + G.time.toFixed(2);
          // The tools are stationary while he rolls each palm onto its grip.
          // Include the very first and last frames of the transition to walking.
          hand.vis.getWorldQuaternion(turn);
          const twist = state.palm.angleTo(turn) * 180 / Math.PI;
          if (frames && (cleaning || wiping) && twist > state.twist) {
            state.twist = twist;
            state.when = label + ' ' + (action || 'walk') + '@' + phase.toFixed(3);
          }
          state.palm.copy(turn);
          if (!tool.visible) hidden++;
          const hook = hips.worldToLocal(tool.getWorldPosition(belt));
          const fromHook = hook.distanceTo(origin.set(pad ? 0.146 : -0.151, 0.974 - hipY, pad ? 0.151 : 0.184));
          const grasp = pad ? null : fistOn(hand, tool, 0.016);
          const gap = grasp ? Math.hypot(grasp.off, grasp.along) :
            tool.position.distanceTo(origin.set(0, -0.084, -0.038).applyQuaternion(hand.vis.quaternion));
          if (Math.min(fromHook, gap) > slip) {
            slip = Math.min(fromHook, gap);
            loose = label;
          }
          const lifted = fromHook > 0.008;
          if (lifted && (grasp ? grasp.across > 0.03 || grasp.curl < 0.45 :
            tool.quaternion.angleTo(hand.vis.quaternion) > 0.03)) unsupported++;
          if (state.held && !lifted) {
            state.returns++;
            if (gap > release) {
              release = gap;
              releaseAt = label;
            }
          }
          state.held = lifted;
          this.groom.worldToLocal(tool.parent!.getWorldPosition(wrist));
          const handStep = lastWrist.distanceTo(wrist);
          if (frames && handStep > jump) {
            jump = handStep;
            jumpAt = label;
          }
          lastWrist.copy(wrist);
          tool.getWorldQuaternion(turn);
          const angle = lastTurn.angleTo(turn) * 180 / Math.PI;
          if (frames && angle > roll) {
            roll = angle;
            rollAt = label;
          }
          lastTurn.copy(turn);
          const flex = origin.copy(down).applyQuaternion(hand.vis.quaternion).applyQuaternion(
            tool.parent!.quaternion).angleTo(down) * 180 / Math.PI;
          if (flex > bend) {
            bend = flex;
            bentAt = label;
          }
          const at = this.groom.worldToLocal(tool.getWorldPosition(this.point));
          const moved = last.distanceTo(at);
          if (frames && moved > step) {
            step = moved;
            where = tool.name + ' at ' + G.time.toFixed(2) + ' s';
          }
          last.copy(at);
        }
        cleaning = wiping;
        frames++;
      },
      check: (measured: string[], faults: string[]) => {
        measured.push(`Groom loose grips ${unsupported} in ${frames} frames`);
        measured.push(`Tools missing ${hidden} times, largest step ${step.toFixed(3)} m, ${where}`);
        measured.push(`Groom support gap ${slip.toFixed(4)} ${loose}, hand at release ${release.toFixed(4)} ${
          releaseAt}, returns ${tools.map(t => t.returns)}`);
        measured.push(`Groom wrist step ${jump.toFixed(4)} ${jumpAt}, bend ${bend.toFixed(1)} ${
          bentAt}, tool rotation ${roll.toFixed(1)} ${rollAt}`);
        for (const state of tools) {
          measured.push(`Groom palm turn ${state.twist.toFixed(1)}° ${state.when}, belt frames ${draw}/${putBack}`);
          if (!draw || !putBack || !(state.twist > 0 && state.twist * hz < 900))
            faults.push('Fast palm turn at ' + state.when);
        }
        if (hidden || unsupported || step > 0.085 || roll > 25 || slip > 0.005 || release > 0.012 ||
          tools[0].returns !== 4 || tools[1].returns !== 1) faults.push('Lost the tool on the way to or from the belt');
        if (jump > 0.105 || bend > 70) faults.push('Jerky or bent grooming wrist');
      },
    };
  }

  constructor(group: Node) {
    this.old = group.getObjectByName('horse Old Pepper')!.getObjectByName('horse head')!;
    this.sorrel = group.getObjectByName('horse Sorrel')!.getObjectByName('horse head')!;
    this.groom = group.getObjectByName('castle stablehand')!;
    this.head = this.groom.getObjectByName('head pivot')!;
    this.brush = this.groom.getObjectByName('grooming brush')!;
    this.pad = this.groom.getObjectByName('grooming pad')!;
    this.oats = this.groom.getObjectByName('oats')!;
    for (const head of [this.old, this.sorrel]) this.visits.set(head, []);
  }

  private bin(hand: Hand, phase: number) {
    const skin = hand.bareSkin!;
    hand.vis.updateWorldMatrix(true, true);
    const pose = skin.poser();
    const cos = Math.cos(PLACES.stable.turn), sin = Math.sin(PLACES.stable.turn);
    const distance = (p: Vec3, radius: number, part: string) => {
      p.sub(OAT_BED);
      const ahead = p.x * sin + p.z * cos;
      const x = Math.abs(p.x * cos - p.z * sin), z = Math.abs(ahead);
      const side = Math.max(Math.abs(x - 0.134) - 0.0085, z - 0.128, p.y - 0.039, -0.103 - p.y);
      const rim = Math.max(Math.abs(z - 0.119) - 0.0085, x - 0.125, p.y - (ahead > 0 ? -0.054 : 0.013), -0.103 - p.y);
      const floor = Math.max(x - 0.143, z - 0.128, p.y + 0.103, -0.125 - p.y);
      const gap = Math.min(side, rim, floor) - radius;
      if (gap < this.margin) {
        this.margin = gap;
        this.rimAt = part + ' at ' + phase.toFixed(3) + ' ' + [x, p.y, z].map(v => v.toFixed(3));
      }
    };
    for (let i = 0; i < skin.geometry.attributes.position.count; i++)
      distance(pose(i, this.point).applyMatrix4(skin.matrixWorld), 0, 'finger');
    const joint = hand.vis.parent!;
    for (let k = 0; k < 4; k++)
      distance(joint.localToWorld(this.point.set(0, 0.026 + k * 0.017, 0)), 0.052, 'cuff');
  }

  sample(): void {
    const { action, phase } = this.groom.userData;
    if (action === 'inspect' && phase >= 0.34 && phase <= 0.66) {
      const eye = this.brush.worldToLocal(this.head.localToWorld(this.point.set(0, 0.09, 0.085)));
      eye.z -= 0.06;
      this.inspection.push(eye.normalize().z);
      const height = this.brush.getWorldPosition(this.point).y;
      this.clearance = Math.min(this.clearance, height - this.brush.parent!.getWorldPosition(this.point).y);
    }
    if (action === 'brush' && phase >= 0.18 && phase <= 0.82) {
      if (!this.brush.visible || !this.pad.visible) throw new Error('Missing cleaning tools');
      const middle = this.pad.worldToLocal(this.brush.localToWorld(this.point.set(0, 0, 0.06)));
      const row = (y: number) => this.pad.worldToLocal(this.brush.localToWorld(origin.set(0, y, 0.06))).z;
      this.cleaning.push([middle.x, middle.y, middle.z, row(-0.05), row(0.05)]);
    }
    const left = this.groom.userData.groomHands.L as Hand;
    const right = this.groom.userData.groomHands.R as Hand;
    for (const hand of [left, right]) {
      if (hand.vis.getWorldPosition(this.point).distanceTo(OAT_BED) < 0.42) this.bin(hand, phase);
    }
    if (this.oats.visible) {
      const at = this.oats.getWorldPosition(this.point);
      if (!this.picked) {
        this.pickup = Math.max(this.pickup, at.distanceTo(OAT_BED));
        this.highest = Math.max(this.highest, at.y - OAT_BED.y);
      }
      const palm = this.oats.parent!.worldToLocal(at);
      this.seated = Math.max(this.seated, palm.distanceTo(origin.set(0, -0.09, -0.0105)));
      left.vis.updateWorldMatrix(true, true);
      left.vis.localToWorld(origin.set(0, -0.09, -0.09));
      ray.set(origin, direction.set(0, 0, 1).transformDirection(left.vis.matrixWorld));
      const depth = ray.intersectObject(left.bareSkin!)[0]?.distance ?? Infinity;
      this.handDepth = Math.max(this.handDepth, origin.distanceTo(this.oats.getWorldPosition(this.point)) - depth);
      if (depth - origin.distanceTo(this.point) > this.grainGap) {
        this.grainGap = depth - origin.distanceTo(this.point);
        this.grainAt = phase;
      }
      this.handful++;
    }
    this.picked = this.oats.visible;
    if (action === 'feed' && phase >= 0.24 && phase <= 0.68) {
      const lip = this.sorrel.localToWorld(origin.set(-0.027, -0.357, 0.466));
      const distance = this.oats.localToWorld(this.point.set(0, 0, -0.031)).distanceTo(lip);
      this.feed.push(this.oats.visible ? distance : Infinity);
    }
    // Measure from the end of the draw to the start of the matching return to the belt.
    const bare = action === 'pat' || action === 'bridle';
    if (!bare && action !== 'groom') return;
    const foot = this.groom.position;
    const head = this.old.getWorldPosition(origin).distanceTo(foot) <
      this.sorrel.getWorldPosition(origin).distanceTo(foot) ? this.old : this.sorrel;
    // Leave one second at each end on both horses. Sorrel's visit includes an extra
    // second to preserve the full stroke while the brush travels back to the pouch.
    if (bare ? phase > 0.60 : Math.min(phase, 1 - phase) * (head === this.old ? 8.6 : 5.625) < 1) return;
    head.updateWorldMatrix(true, true);
    const hand = this.groom.userData.groomHands.L as Hand;
    const skin = hand.bareSkin!;
    hand.vis.updateWorldMatrix(true, true);
    this.supportUp = Math.min(this.supportUp, direction.set(0, 0, -1).transformDirection(hand.vis.matrixWorld).y);
    // Measure both surfaces along a vertical through the palm.
    hand.vis.localToWorld(origin.set(0, -0.09, 0));
    ray.set(origin, direction.set(0, 1, 0));
    const chin = ray.intersectObject(head)[0]?.distance ?? Infinity;
    ray.set(origin.addScaledVector(direction, 0.09), direction.set(0, -1, 0));
    const skinDepth = ray.intersectObject(skin)[0]?.distance ?? Infinity;
    if (bare) {
      const key = (head === this.old ? 'grey ' : 'sorrel ') + action;
      const grips = this.guiding.get(key) ?? [];
      grips.push(chin + skinDepth - 0.09);
      this.guiding.set(key, grips);
      return;
    }
    this.cradle.push(chin + skinDepth - 0.09);
    const gaps = [-0.057, 0, 0.057].map(row => this.brush.visible ? gap(head, this.brush, row) : Infinity);
    const at = head.worldToLocal(this.brush.localToWorld(this.point.set(0, 0, 0.06)));
    this.visits.get(head)!.push([...gaps, at.z]);
  }

  check(measured: string[], faults: string[], hz = 30): void {
    // Minimum durations in frames of a 30 fps take, independent of sampling.
    const duration = (count: number) => count * 30 / hz;
    const low = Math.min(...this.cradle), high = Math.max(...this.cradle);
    measured.push(`Groom palm up ${this.supportUp.toFixed(3)}, chin gap ${low.toFixed(4)} to ${high.toFixed(
      4)} over ${this.cradle.length} frames`);
    if (this.supportUp < 0.96 || low < -0.008 || high > 0.008) faults.push('Groom hand missed the chin');
    if (this.guiding.size !== 4) faults.push('Missed a pat or strap check');
    for (const [action, gaps] of this.guiding) {
      const gap = Math.max(...gaps.map(Math.abs));
      measured.push(`${action} muzzle contact ${gaps.length} frames, maximum gap ${gap.toFixed(4)} m`);
      if (gaps.length < hz || !(gap < 0.008)) faults.push('Lost chin during ' + action);
    }
    const sweep = this.cleaning.map(sample => sample[0]);
    const width = Math.max(...sweep) - Math.min(...sweep);
    const contacts = this.cleaning.filter(([x, y, ...rows]) => Math.abs(x) < 0.0595 && Math.abs(y) < 0.016
      && rows.every(z => Math.abs(z + 0.0165) < 0.01));
    measured.push('Leather pad contact ' + contacts.length + '/' + sweep.length + ', sweep ' + width.toFixed(3) + ' m');
    if (duration(sweep.length) < 60 || contacts.length !== sweep.length || width < 0.075) faults.push('Brush off pad');
    const facing = Math.min(...this.inspection);
    measured.push(`Bristles facing Tobin during inspection, minimum cosine ${facing.toFixed(3)} over ${
      this.inspection.length} samples`);
    if (duration(this.inspection.length) < 26 || !(facing > 0.8)) faults.push('Inspecting the back of the brush');
    measured.push(`Brush above wrist by at least ${this.clearance.toFixed(3)} m during inspection`);
    if (!(this.clearance > 0.015)) faults.push('Wrist over the brush during inspection');
    for (const [head, samples] of this.visits) {
      const name = head === this.old ? 'Old Pepper' : 'Sorrel';
      const gaps = samples.flatMap(row => row.slice(0, 3));
      const depth = samples.map(row => row[3]);
      const travel = Math.max(...depth) - Math.min(...depth);
      const touching = samples.filter(row => row[1] < 0.009 && row[1] > -0.023);
      const range = (values: number[]) => [Math.min(...values), Math.max(...values)]
        .map(v => v.toFixed(3)).join(' to ');
      measured.push(`${name} contact ${touching.length}/${samples.length}, travel ${travel.toFixed(3)} m`
        + `, middle gap ${range(samples.map(row => row[1]))}, all rows ${range(gaps)} m`);
      if (duration(samples.length) < 95 || !(travel > 0.085) || touching.length !== samples.length
        || gaps.some(value => !(value > -0.027 && value < 0.025))) faults.push('Brush off ' + name);
    }
    measured.push(`Feed held for ${this.feed.length} samples, largest gap ${Math.max(...this.feed).toFixed(3)} m`);
    measured.push('Oats from bin ' + this.pickup.toFixed(4) + ' m, height ' + this.highest.toFixed(4) +
      ' m, palm ' + this.seated.toFixed(4) + ' over ' + this.handful);
    measured.push('Bin margin ' + this.margin.toFixed(4) + ' ' + this.rimAt + ', grain gap ' +
      this.grainGap.toFixed(4) + '@' + this.grainAt.toFixed(3) + ', depth ' + this.handDepth.toFixed(4));
    if (!Number.isFinite(this.margin) || this.margin < 0 || this.grainGap > 0.002 || this.handDepth > 0.003)
      faults.push('Oat bin clearance');
    const scooped = this.pickup >= 0 && this.pickup < 0.055 && duration(this.handful) >= 64;
    if (!scooped || this.highest > 0 || this.seated > 0.001) faults.push('Unsupported oats');
    if (duration(this.feed.length) < 55 || !(Math.max(...this.feed) < 0.015)) faults.push('Oats left the lip');
  }
}

/** Follow a sole vertex on each of the four hooves. The old breathing motion scaled the whole horse,
 *  so even a horse standing still slid its feet apart without lifting them off the floor. */
function footing(root: Node) {
  const soles = new Map<number, { mesh: Mesh; vertex: Vec3; start: Vec3 }>();
  const local = new Vec3(), world = new Vec3();
  root.updateWorldMatrix(true, true);
  root.traverse(node => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      world.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      if (Math.abs(world.y - root.position.y) > 0.0001) continue;
      root.worldToLocal(local.copy(world));
      const foot = Number(local.x > 0) + 2 * Number(local.z > 0);
      if (!soles.has(foot)) soles.set(foot, { mesh, vertex: new Vec3().fromBufferAttribute(positions, i),
        start: world.clone() });
    }
  });
  if (soles.size !== 4) throw new Error(root.name + ' missing a hoof');
  const slip = () => {
    let worst = 0;
    for (const { mesh, vertex, start } of soles.values()) {
      mesh.localToWorld(world.copy(vertex));
      worst = Math.max(worst, world.distanceTo(start), Math.abs(world.y - groundAt(world.x, world.z)));
    }
    return worst;
  };
  const limit = 0.0005;
  const width = root.scale.x;
  root.scale.x *= 1.009;
  const canary = slip();
  root.scale.x = width;
  if (!(canary > limit)) throw new Error(root.name + ' missed sliding hooves');
  const barrel = root.getObjectByName('horse barrel')!;
  let drift = 0, low = Infinity, high = -Infinity;
  return {
    sample() {
      drift = Math.max(drift, slip());
      low = Math.min(low, barrel.scale.x);
      high = Math.max(high, barrel.scale.x);
    },
    check(measured: string[], faults: string[]) {
      measured.push(root.name + ' four hooves, max displacement ' + (drift * 1000).toFixed(2) + ' mm');
      if (!(drift < limit)) faults.push(root.name + ' moved a hoof');
      if (!(high - low > 0.015)) faults.push(root.name + ' did not take a full breath');
    },
  };
}

/** The stablehand alone with the horses. No renderer, room, other workers or fire. */
export async function grooming(names: string[] = []): Promise<{ measured: string[]; faults: string[] }> {
  G.scene = new World();
  G.player = { pos: { x: 0, z: 13 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: 'castle' } as unknown as typeof G.arena;
  holdHour(10);
  setRelief(complete(wardRelief()));
  await preloadHands();
  const group = new Node();
  const horses = complete(buildHorses(group));
  const feet = horses.map(horse => footing(horse.root));
  const company = new Company({ group, horses, mats: castleMats(), obstacles: [], floorAt: groundAt });
  for (const wait of company.seating([], CASTLE_FOLK.filter(person => person.id === 'stablehand'))) await wait;
  const groom = group.getObjectByName('castle stablehand')!;
  const contact = new Grooming(group);
  const hz = sampleRate(names);
  const carry = contact.carry(hz);
  const measured: string[] = [], faults: string[] = [];
  const step = 1 / hz;
  let last = '';
  const interrupted = new Set<string>();
  const right: Hand = groom.userData.groomHands.R;
  const start = new Vec3(), hand = new Vec3();
  let elapsed = 0, drift = 0, worst = '';
  for (let frame = 1; frame <= 60 * hz; frame++) {
    G.time = ++elapsed * step;
    const hero = company.heroPosition();
    for (const horse of horses) horse.update(step, G.time, hero, groom);
    company.update(step, G.time);
    if (groom.userData.task !== last) {
      last = groom.userData.task;
      if (last) measured.push(`${G.time.toFixed(2)} s  ${last}`);
    }
    contact.sample();
    carry.sample();
    // Interrupt in the middle of a stroke and again on the way back to the pouch.
    // The action clock pauses but the visitor and the horses keep moving.
    const { task, action, phase } = groom.userData;
    const touch = action === 'pat' || action === 'bridle';
    const during = touch || action === 'feed' || (action === 'groom' && G.time < 10);
    if ((during || action === 'groom' || action === 'brush' || action === 'inspect') &&
      phase > (during ? 0.45 : 0.87) && !interrupted.has(task)) {
      // The horse can move its head as the groom talks. Follow the palm in the horse's frame.
      const head = horses.reduce((a, b) => a.root.position.distanceTo(groom.position)
        < b.root.position.distanceTo(groom.position) ? a : b).head;
      if (touch) head.worldToLocal(right.vis.localToWorld(start.set(0, -0.09, 0)));
      const previous = castleTalk.with;
      try {
        castleTalk.with = 'stablehand';
        interrupted.add(task);
        for (let i = 0; i < 0.8 * hz; i++) {
          G.time = ++elapsed * step;
          for (const horse of horses) horse.update(step, G.time, hero, groom, hero);
          company.update(step, G.time);
          contact.sample();
          carry.sample();
          if (touch) {
            const move = head.worldToLocal(right.vis.localToWorld(hand.set(0, -0.09, 0))).distanceTo(start);
            if (move > drift) {
              drift = move;
              worst = task;
            }
          }
        }
        if (groom.userData.phase !== phase || groom.userData.task !== task) faults.push('Lost ' + task
          + ' in conversation');
      } finally {
        castleTalk.with = previous;
      }
    }
    for (const stance of feet) stance.sample();
  }
  contact.check(measured, faults, hz);
  measured.push(`Interrupted ${interrupted.size} jobs, palm drift ${drift.toFixed(4)} m ${worst}`);
  if (interrupted.size !== 9) faults.push('Missed grooming interruption');
  if (drift > 0.012) faults.push('Lost the horse during conversation');
  carry.check(measured, faults);
  for (const stance of feet) stance.check(measured, faults);
  return { measured, faults };
}

function complete<T>(steps: Generator<void, T>): T {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}
