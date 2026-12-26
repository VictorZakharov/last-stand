// A full visit to both horses, using the same rig, brush, animation clock and head meshes as the ward.
import { CASTLE_FOLK } from '../../src/data/castle';
import { groundAt } from '../../src/data/castlePlan';
import { Node, Raycaster, Vec3, World } from '../../src/engine/api/index.ts';
import { preloadHands } from '../../src/entities/models/hands';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { Company } from '../../src/world/castle/company';
import { buildHorses } from '../../src/world/castle/horse';
import { castleMats } from '../../src/world/castle/mats';
import { wardRelief } from '../../src/world/castle/wardFloors';
import { setRelief } from '../../src/world/ground';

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
  private readonly oats: Node;
  private readonly visits = new Map<Node, number[][]>();
  private readonly feed: number[] = [];
  private readonly point = new Vec3();

  constructor(group: Node) {
    this.old = group.getObjectByName('horse Old Pepper')!.getObjectByName('horse head')!;
    this.sorrel = group.getObjectByName('horse Sorrel')!.getObjectByName('horse head')!;
    this.groom = group.getObjectByName('castle stablehand')!;
    this.brush = this.groom.getObjectByName('grooming brush')!;
    this.oats = this.groom.getObjectByName('oats')!;
    for (const head of [this.old, this.sorrel]) this.visits.set(head, []);
  }

  sample(): void {
    const { action, phase } = this.groom.userData;
    if (action === 'feed' && phase >= 0.24 && phase <= 0.68) {
      const lip = this.sorrel.localToWorld(origin.set(-0.027, -0.357, 0.466));
      const distance = this.oats.getWorldPosition(this.point).distanceTo(lip);
      this.feed.push(this.oats.visible ? distance : Infinity);
    }
    if (action !== 'groom' || phase < 0.12 || phase > 0.94) return;
    const head = this.groom.userData.task === 'Groom the grey' ? this.old : this.sorrel;
    head.updateWorldMatrix(true, true);
    const gaps = [-0.057, 0, 0.057].map(row => this.brush.visible ? gap(head, this.brush, row) : Infinity);
    const at = head.worldToLocal(this.brush.localToWorld(this.point.set(0, 0, 0.06)));
    this.visits.get(head)!.push([...gaps, at.z]);
  }

  check(measured: string[], faults: string[]): void {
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
      if (samples.length < 95 || !(travel > 0.085) || touching.length !== samples.length
        || gaps.some(value => !(value > -0.027 && value < 0.025))) faults.push('Brush off ' + name);
    }
    measured.push(`Feed held for ${this.feed.length} samples, largest gap ${Math.max(...this.feed).toFixed(3)} m`);
    if (this.feed.length < 55 || !(Math.max(...this.feed) < 0.015)) faults.push('Oats left the lip');
  }
}

/** The stablehand alone with the horses. No renderer, room, other workers or fire. */
export async function grooming(): Promise<{ measured: string[]; faults: string[] }> {
  G.scene = new World();
  G.player = { pos: { x: 0, z: 13 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: 'castle' } as unknown as typeof G.arena;
  holdHour(10);
  setRelief(complete(wardRelief()));
  await preloadHands();
  const group = new Node();
  const horses = complete(buildHorses(group));
  const company = new Company({ group, horses, mats: castleMats(), obstacles: [], floorAt: groundAt });
  for (const wait of company.seating([], CASTLE_FOLK.filter(person => person.id === 'stablehand'))) await wait;
  const groom = group.getObjectByName('castle stablehand')!;
  const contact = new Grooming(group);
  const measured: string[] = [], faults: string[] = [];
  const step = 1 / 30;
  let last = '';
  for (let frame = 1; frame <= 52 * 30; frame++) {
    G.time = frame * step;
    const hero = company.heroPosition();
    for (const horse of horses) horse.update(step, G.time, hero, groom);
    company.update(step, G.time);
    if (groom.userData.task !== last) {
      last = groom.userData.task;
      if (last) measured.push(`${G.time.toFixed(2)} s  ${last}`);
    }
    contact.sample();
  }
  contact.check(measured, faults);
  return { measured, faults };
}

function complete<T>(steps: Generator<void, T>): T {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}
