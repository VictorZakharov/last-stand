// What `lab tavern` reads of the keeper against the furniture Kenneth's round 8 pictures found him in, every frame of
// his day: sweeping, his body and his broom's head through the bar stools ("the broom and parts of him pass through the
// bar stools"); the bar wiped along its length, his hand and towel in under the cask lying on it ("his hand and cloth
// go in under the barrel"); and looking up at the plates' shelf, his leg
// and hip in the kegs lying on their rack against
// the wall and his shoulder by the corner post ("the barrel's end cuts through his trouser leg"). Read off what's
// drawn: each barrel by its own profile along its axis, each stool by its drawn box, the cask by its drum and stands.
import { Box3, boundsOf, Mat4, Mesh, Node, Vec3 } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';
import { BARREL_HALF, barrelRadiusAt } from '../../../src/world/barrel';
import { KEEPER_CASK } from '../../../src/world/tavernKeeper';

/** sweeping, his broom in his hand, the least room between a stool and any part of him or his broom's head (m) */
export const STOOL_CLEAR_LEAST = 0.3;
/** looking at the plates' shelf, the least room between a barrel and any part of him (m), and between a wall's post
 *  and any part of him (m) */
export const BARREL_CLEAR_LEAST = 0.25, POST_CLEAR_LEAST = 0.08;
/** at any time, the most any part of him may go into a barrel or a stool (m) */
export const INTO_MOST = 0.02;
/** how far into the cask or its stands a point of his hands or his towel may go (m: a hand rubbing the cask lies on
 *  its staves) */
export const CASK_INTO_MOST = 0.005;

/** a part of his body as a ball round a joint (m), from his head to his ankles */
type Part = 'hips' | 'spine' | 'chest' | 'head' | 'shoulderL' | 'shoulderR' | 'elbowL' | 'elbowR' | 'handL' | 'handR'
  | 'thighL' | 'thighR' | 'kneeL' | 'kneeR' | 'ankleL' | 'ankleR';
/** Keeper joints and contact radii used to check furniture clearance. */
export const PARTS: readonly { joint: Part; r: number }[] = [
  { joint: 'hips', r: 0.14 }, { joint: 'spine', r: 0.13 }, { joint: 'chest', r: 0.14 }, { joint: 'head', r: 0.1 },
  { joint: 'shoulderL', r: 0.07 }, { joint: 'shoulderR', r: 0.07 }, { joint: 'elbowL', r: 0.05 },
  { joint: 'elbowR', r: 0.05 }, { joint: 'handL', r: 0.05 }, { joint: 'handR', r: 0.05 }, { joint: 'thighL', r: 0.09 },
  { joint: 'thighR', r: 0.09 }, { joint: 'kneeL', r: 0.07 }, { joint: 'kneeR', r: 0.07 }, { joint: 'ankleL', r: 0.06 },
  { joint: 'ankleR', r: 0.06 },
];
/** the room's posts in its walls (room m: their footprints), as rooms.ts stands them: at each wall's ends and, along a
 *  wall over 8 m, its quarters, 0.2 m wide and 0.12 m out from the wall */
const POST_WIDE = 0.2, POST_OUT = 0.12;
/** his trail said with the worst: a point every `TRAIL_EVERY` frames, the last `TRAIL_MOST` of them */
const TRAIL_EVERY = 15, TRAIL_MOST = 12;

/** The worst of something, and where. */
class Worst {
  value = -Infinity;
  at = '';
  see(value: number, at: () => string): void {
    if (value <= this.value) return;
    this.value = value;
    this.at = at();
  }
}

/** A drawn barrel: its frame (room), to read a point along its axis. */
interface Barrel { name: string; toLocal: Mat4 }
/** A drawn stool: its middle on the floor, its radius round its legs' feet and seat, its top (room m). */
export interface Stool { x: number; z: number; r: number; top: number }
/** A box in the room's frame (m). */
interface Box { name: string; min: Vec3; max: Vec3 }

/** How far outside a barrel's surface a point is (m, less than 0 inside), its point in the barrel's own frame (y its
 *  axis). */
export function outsideBarrel(p: Vec3): number {
  const across = Math.hypot(p.x, p.z), past = Math.abs(p.y) - BARREL_HALF;
  const out = across - barrelRadiusAt(Math.max(-BARREL_HALF, Math.min(BARREL_HALF, p.y)));
  if (past <= 0) return out < 0 ? Math.max(out, past) : out;
  return out <= 0 ? past : Math.hypot(past, out);
}

/** How far outside a box a point is (m, less than 0 inside). */
function outsideBox(p: Vec3, box: Box): number {
  const dx = Math.max(box.min.x - p.x, p.x - box.max.x), dy = Math.max(box.min.y - p.y, p.y - box.max.y);
  const dz = Math.max(box.min.z - p.z, p.z - box.max.z);
  if (dx <= 0 && dy <= 0 && dz <= 0) return Math.max(dx, dy, dz);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0));
}

/** Whether `o` is shown: it and every parent up to the room. */
function shownIn(room: Node, o: Node): boolean {
  for (let up: Node | null = o; up && up !== room; up = up.parent) if (!up.visible) return false;
  return true;
}

/** the room's furniture he's read against, found by name as it's drawn: a stool that isn't shown is none (the
 *  Wordwatch table's last four, set out only as players sit down, read his ankle 21 cm into a chair nobody saw) */
export function furnitureOf(room: Node): { barrels: Barrel[]; stools: Stool[] } {
  room.updateMatrixWorld(true);
  const barrels: Barrel[] = [], stools: Stool[] = [];
  const toRoom = room.matrixWorld.clone().invert(), box = new Box3();
  room.traverse((o) => {
    if (o.name === 'barrel') {
      const toLocal = o.matrixWorld.clone().invert().multiply(room.matrixWorld);
      barrels.push({
        name: `the barrel at ${xyz(new Vec3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(toRoom))}`,
        toLocal,
      });
    } else if (o.name === 'stool' && shownIn(room, o)) {
      boundsOf(o, box).applyMatrix4(toRoom);
      const middle = box.getCenter(new Vec3());
      stools.push({
        x: middle.x,
        z: middle.z,
        r: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2,
        top: box.max.y,
      });
    }
  });
  return { barrels, stools };
}

/** the cask's stands as boxes (room m), as tavernKeeper.ts builds them */
const CASK_STANDS: readonly Box[] = KEEPER_CASK.stands.map((s) => ({
  name: 'the cask\'s stand',
  min: new Vec3(s.x - s.w / 2, s.y, s.z - s.d / 2),
  max: new Vec3(s.x + s.w / 2, s.y + s.h, s.z + s.d / 2),
}));

/** the room's posts' footprints from its half sizes, as solids to the ceiling */
export function postsOf(hx: number, hz: number, high: number): Box[] {
  const posts: Box[] = [];
  const along = (length: number) => [
    -length / 2 + 0.1,
    length / 2 - 0.1,
    ...(length > 8 ? [-length / 4, length / 4] : []),
  ];
  for (const sz of [-1, 1]) {
    for (const x of along(hx * 2)) {
      const wall = sz * hz,
        z0 = Math.min(wall, wall - sz * POST_OUT),
        z1 = Math.max(wall, wall - sz * POST_OUT);
      posts.push({
        name: `the post at ${x.toFixed(1)}, ${wall.toFixed(1)}`,
        min: new Vec3(x - POST_WIDE / 2, 0, z0),
        max: new Vec3(x + POST_WIDE / 2, high, z1),
      });
    }
  }
  for (const sx of [-1, 1]) {
    for (const z of along(hz * 2)) {
      const wall = sx * hx,
        x0 = Math.min(wall, wall - sx * POST_OUT),
        x1 = Math.max(wall, wall - sx * POST_OUT);
      posts.push({
        name: `the post at ${wall.toFixed(1)}, ${z.toFixed(1)}`,
        min: new Vec3(x0, 0, z - POST_WIDE / 2),
        max: new Vec3(x1, high, z + POST_WIDE / 2),
      });
    }
  }
  return posts;
}

const xyz = (v: Vec3) => `${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)}`;
const cm = (m: number) => `${(m * 100).toFixed(1)} cm`;

/** whether he holds his broom: carried by his hand, not leaning in the room */
function broomInHand(room: Node): boolean {
  const grip = room.getObjectByName('broom grip');
  return !!grip && grip.parent !== room;
}

/** What his day reads of him against the furniture. */
export class FurnitureWatch {
  /** sweeping: the least room to a stool (negated: the worst the highest) */
  readonly stoolRoom = new Worst();
  /** at any time: the most into a barrel or a stool */
  readonly into = new Worst();
  /** at the plates' shelf: the least room to a barrel and to a post (negated) */
  readonly barrelRoom = new Worst();
  readonly postRoom = new Worst();
  /** wiping the bar: the most a hand's or the towel's point went into the cask or its stands */
  readonly inCask = new Worst();
  /** frames read sweeping, at the shelf, and wiping the bar near the cask */
  sweepFrames = 0;
  shelfFrames = 0;
  caskFrames = 0;
  private found: ReturnType<typeof furnitureOf> | null = null;
  private posts: Box[] = [];
  private readonly at = new Vec3();
  private readonly local = new Vec3();
  private readonly hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  /** frames read, and where he was every `TRAIL_EVERY` of them, the last `TRAIL_MOST` */
  private frame = 0;
  private readonly trail: string[] = [];

  /** the room's half sizes and height, for its posts */
  constructor(private readonly half: readonly [number, number], private readonly high: number) {}

  /** whether his day must come to the shelf and the cask (the pictures' run sets each task) */
  asked = false;
  /** whether his run must sweep by the stools: his day does, a part's minute need not (the turn back and the walks:
   *  run after the turn back, the walks' minute held no sweep, and they failed on it) */
  sweepAsked = true;

  /** what's been read forgotten, to read a stretch of his day alone (each
   * of `lab tavern --parts broomback`'s rounds) */
  forget(): void {
    for (const worst of [this.stoolRoom, this.into, this.barrelRoom, this.postRoom, this.inCask]) {
      worst.value = -Infinity;
      worst.at = '';
    }
    this.sweepFrames = 0;
    this.shelfFrames = 0;
    this.caskFrames = 0;
  }

  read(keeper: Keeper, room: Node, job: string, step: string, said: string): void {
    // (said with his last few seconds' trail, where he went into something: what took him there)
    this.frame++;
    if (this.frame % TRAIL_EVERY === 0) {
      const at = keeper.root.position;
      this.trail.push(`${job}: ${step} ${at.x.toFixed(2)},${at.z.toFixed(2)}`);
      if (this.trail.length > TRAIL_MOST) this.trail.shift();
    }
    const doing = `${said}; his trail: ${this.trail.join(' | ')}`;
    // (found again till the barrels are: the room's still being seated)
    if (!this.found?.barrels.length) this.found = furnitureOf(room);
    if (!this.posts.length) this.posts = postsOf(this.half[0], this.half[1], this.high);
    const { barrels, stools } = this.found;
    // (from the broom taken up: setting off for it from his last work's place, as between the small table's stools, he
    // goes as near a stool as on any other walk)
    const sweeping = job === 'sweep' && broomInHand(room), atShelf = step === 'study plates';
    if (sweeping) this.sweepFrames++;
    if (atShelf) this.shelfFrames++;
    for (const part of PARTS) {
      room.worldToLocal(keeper.joints[part.joint].getWorldPosition(this.at));
      for (const stool of stools) {
        const room_ = this.stoolOutside(this.at, stool) - part.r;
        this.into.see(
          -room_,
          () =>
            `his ${part.joint} ${cm(-room_)} into the stool at ${stool.x.toFixed(2)}, ${stool.z.toFixed(2)}, ${doing}`
        );
        if (sweeping)
          this.stoolRoom.see(
            -room_,
            () =>
              `his ${part.joint} ${cm(room_)} from the stool at ${stool.x.toFixed(2)}, ${stool.z.toFixed(2)}, ${doing}`
          );
      }
      for (const barrel of barrels) {
        const out = outsideBarrel(this.local.copy(this.at).applyMatrix4(barrel.toLocal)) - part.r;
        this.into.see(-out, () => `his ${part.joint} ${cm(-out)} into ${barrel.name}, ${doing}`);
        if (atShelf) this.barrelRoom.see(-out, () => `his ${part.joint} ${cm(out)} from ${barrel.name}, ${doing}`);
      }
      if (atShelf) {
        for (const post of this.posts) {
          const out = outsideBox(this.at, post) - part.r;
          this.postRoom.see(-out, () => `his ${part.joint} ${cm(out)} from ${post.name}, ${doing}`);
        }
      }
    }
    if (sweeping) this.readBroom(room, stools, doing);
    if (step === 'wipe bar' || step === 'attend') this.readCask(keeper, room, doing);
  }

  /** how far outside a stool a point is (m): round its legs below its top, round its seat's edge over it */
  private stoolOutside(p: Vec3, stool: Stool): number {
    const across = Math.hypot(p.x - stool.x, p.z - stool.z) - stool.r, over = p.y - stool.top;
    if (over <= 0) return across;
    return across <= 0 ? over : Math.hypot(across, over);
  }

  /** the broom's head (its straw's box) against the stools */
  private readBroom(room: Node, stools: Stool[], doing: string): void {
    const head = room.getObjectByName('broom straw');
    if (!head) return;
    const box = boundsOf(head);
    const middle = room.worldToLocal(box.getCenter(new Vec3()));
    const size = box.getSize(new Vec3()), r = Math.max(size.x, size.z) / 2;
    for (const stool of stools) {
      const out = this.stoolOutside(middle, stool) - r;
      this.into.see(
        -out,
        () =>
          `his broom's head ${cm(-out)} into the stool at ${stool.x.toFixed(2)}, ${stool.z.toFixed(2)}, ${doing}`
      );
      this.stoolRoom.see(
        -out,
        () => `his broom's head ${cm(out)} from the stool at ${stool.x.toFixed(2)}, ${stool.z.toFixed(2)}, ${doing}`
      );
    }
  }

  /** his hands' points and the towel's (its corners spread, its bunch in his fist) against the cask and its stands */
  private readCask(keeper: Keeper, room: Node, doing: string): void {
    this.caskFrames++;
    const points: [string, Vec3][] = [];
    keeper.hands(this.hands);
    points.push(['his right hand', room.worldToLocal(this.hands[1].clone())]);
    points.push(['his right wrist', room.worldToLocal(keeper.joints.handR.getWorldPosition(new Vec3()))]);
    const pad = room.getObjectByName('keeper rag flat') as Mesh | undefined;
    if (pad && pad.scale.x > 0.5) {
      pad.geometry.computeBoundingBox();
      const b = pad.geometry.boundingBox!;
      for (const [x, z] of [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z], [0, 0]]) {
        points.push(['the towel', room.worldToLocal(pad.localToWorld(new Vec3(x, b.max.y, z)))]);
      }
    } else if (keeper.rag.visible)
      points.push(["the towel's bunch", room.worldToLocal(keeper.rag.getWorldPosition(new Vec3()))]);
    for (const [what, p] of points) {
      // (its drum lies along the room's x: its own frame's y)
      const inDrum = -outsideCylinder(this.local.set(p.z - KEEPER_CASK.z, p.x - KEEPER_CASK.x, p.y - KEEPER_CASK.y));
      this.inCask.see(inDrum, () => `${what} ${cm(inDrum)} into the cask at ${xyz(p)}, ${doing}`);
      for (const stand of CASK_STANDS) {
        const inStand = -outsideBox(p, stand);
        this.inCask.see(inStand, () => `${what} ${cm(inStand)} into ${stand.name} at ${xyz(p)}, ${doing}`);
      }
    }
  }

  problems(): string[] {
    const out: string[] = [];
    if (!this.found?.barrels.length || !this.found.stools.length) {
      out.push(
        `furniture: the furniture wasn't found to read him against (${this.found?.barrels.length ?? 0} barrels, ` +
        `${this.found?.stools.length ?? 0} stools)`
      );
    }
    if (this.sweepAsked && !this.sweepFrames) out.push('furniture: he was never read sweeping by the stools');
    if (this.asked && !this.shelfFrames) out.push('furniture: he was never read at the plates\' shelf');
    if (this.asked && !this.caskFrames) out.push('furniture: he was never read wiping the bar by the cask');
    if (this.into.value > INTO_MOST) out.push(`furniture: he went into a barrel or a stool: ${this.into.at}`);
    if (-this.stoolRoom.value < STOOL_CLEAR_LEAST)
      out.push(`furniture: sweeping, he or his broom came near a stool: ${this.stoolRoom.at}`);
    if (-this.barrelRoom.value < BARREL_CLEAR_LEAST)
      out.push(`furniture: at the plates' shelf he stood near a barrel: ${this.barrelRoom.at}`);
    if (-this.postRoom.value < POST_CLEAR_LEAST)
      out.push(`furniture: at the plates' shelf he stood by a post: ${this.postRoom.at}`);
    if (this.inCask.value > CASK_INTO_MOST)
      out.push(`furniture: wiping the bar, his hand or towel went into the cask: ${this.inCask.at}`);
    return out;
  }

  said(): string {
    const least = (w: Worst) => (w.value === -Infinity ? '-' : `${cm(-w.value)} (${w.at})`);
    const most = (w: Worst) => (w.value === -Infinity ? '-' : `${cm(w.value)} (${w.at})`);
    return (
      `furniture: sweeping (${this.sweepFrames} frames) the least room to a stool ${least(this.stoolRoom)}; at the ` +
      `plates' shelf (${this.shelfFrames} frames) to a barrel ${least(this.barrelRoom)}, to a post ` +
      `${least(this.postRoom)}; wiping the bar (${this.caskFrames} frames) into the cask at most ` +
      `${most(this.inCask)}; ` +
      `into a barrel or a stool at most ${most(this.into)}`
    );
  }
}

/** How far outside the cask's drum a point is (m, less than 0 inside), its point in the drum's own frame (y its axis,
 *  0.15 m round and 0.4 long: tavernKeeper.ts's `drum`). */
function outsideCylinder(p: Vec3): number {
  const out = Math.hypot(p.x, p.z) - CASK.r, past = Math.abs(p.y) - CASK.half;
  if (out <= 0 && past <= 0) return Math.max(out, past);
  return Math.hypot(Math.max(out, 0), Math.max(past, 0));
}
/** the cask's drum: its radius and half length (m) */
const CASK = { r: KEEPER_CASK.r, half: KEEPER_CASK.long / 2 };
