// The clothes Brother Hollis is seen in, against the book in his hands, shut or open (`lab scholar`, the pose
// studio): how deep a sleeve or his coat's front goes into it. The rounds read the clothes he was built with, which
// nobody sees since he wears a body of his own (person/dressed.ts), so his left forearm lay through the pages he read
// and every reading passed: a reviewer saw it on a film.
import { boundsOf, SkinnedMesh, Vec3, type Mesh, type Node } from './sceneApi.ts';
import type { Scholar } from '../../../src/entities/models/scholar';
import { insideOf } from './bookHold';

/** what he wears, by its meshes' names (`DressedBody.drawn`): all but his hands' skin, the fingers' reading's */
const WORN = /^hollis dressed (?!9$)\d+$/;
/** the bones a sleeve goes with */
const SLEEVE = /^dressed (?:arm|forearm|twist \d+)\.([LR])$/;
/** how far apart the points read are (m, as he was made), and the most of them along a face's side */
const APART = 0.008;
const ALONG_MOST = 6;
/** a patch of cloth: how wide it is as he was made, and how far any of it may be from its first point as he moves (m).
 *  Every point placed each frame, a round's film took more than the five minutes a page is waited for. */
const PATCH = 0.08;
const PATCH_REACH = 0.22;
/** how deep a sleeve, and his coat's front, may be in a book (m): cloth gives, and lies on what it's held against */
const INTO_MOST = { L: 0.006, R: 0.006, front: 0.006 };

/** the frame read that the canary is planted at: at the first of a play, taken on to its beat unposed, his drawn body
 *  was yet where he had been */
const PLANTED_AT = 10;

/** What of his is read: his left sleeve, his right, his coat's front. */
type Part = keyof typeof INTO_MOST;
const PARTS: readonly Part[] = ['L', 'R', 'front'];

/** A point of what he wears, on one of its faces: the face's corners, and how much of each it is. Read at the corners
 *  alone, a book 4 cm thick stood in his forearm and touched none. */
interface WornPoint {
  mesh: SkinnedMesh;
  corners: readonly number[];
  shares: readonly number[];
  /** the patch of cloth it's in */
  patch: string;
}

/** What he wears by its patches: the points of each. */
type Patches = Map<string, WornPoint[]>;

const SAID: Record<Part, string> = { L: 'his left sleeve', R: 'his right sleeve', front: 'his coat' };

/** Points over all of `mesh`'s faces, one in each cell of `APART` that `taken` hasn't yet. */
function* pointsOver(mesh: SkinnedMesh, taken: Set<string>): Generator<WornPoint> {
  const { position } = mesh.geometry.attributes;
  const { index } = mesh.geometry;
  const at = [new Vec3(), new Vec3(), new Vec3()];
  const place = new Vec3();
  for (let face = 0; face < (index ?? position).count; face += 3) {
    const corners = [0, 1, 2].map((k) => (index ? index.getX(face + k) : face + k));
    corners.forEach((corner, k) => at[k].fromBufferAttribute(position, corner));
    const longest = Math.max(at[0].distanceTo(at[1]), at[1].distanceTo(at[2]), at[2].distanceTo(at[0]));
    const along = Math.min(ALONG_MOST, Math.max(1, Math.ceil(longest / APART)));
    for (let i = 0; i <= along; i++) {
      for (let j = 0; j <= along - i; j++) {
        const shares = [i / along, j / along, (along - i - j) / along];
        place.set(0, 0, 0);
        shares.forEach((share, k) => place.addScaledVector(at[k], share));
        const cell = cellOf(mesh, place, APART);
        if (taken.has(cell)) continue;
        taken.add(cell);
        yield { mesh, corners, shares, patch: cellOf(mesh, place, PATCH) };
      }
    }
  }
}

/** The cell of `wide` a point of `mesh` is in, as he was made. */
function cellOf(mesh: SkinnedMesh, { x, y, z }: Vec3, wide: number): string {
  return `${mesh.name} ${[x, y, z].map((metres) => Math.floor(metres / wide)).join(' ')}`;
}

const cornerAt = new Vec3();

/** Where a point of what he wears is now (the world's), into `place`. */
function placeOf({ mesh, corners, shares }: WornPoint, place: Vec3): Vec3 {
  place.set(0, 0, 0);
  corners.forEach((at, k) => {
    if (shares[k]) place.addScaledVector(mesh.getVertexPosition(at, cornerAt), shares[k]);
  });
  return place.applyMatrix4(mesh.matrixWorld);
}

/** What of his `point` is, by the bones it goes with (`arms`: the arm each bone is of, if any). */
function partOf({ mesh, corners, shares }: WornPoint, arms: readonly ('L' | 'R' | undefined)[]): Part {
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  const nearest = corners[shares.indexOf(Math.max(...shares))];
  const of = { L: 0, R: 0 };
  for (let k = 0; k < 4; k++) {
    const arm = arms[skinIndex.getComponent(nearest, k)];
    if (arm) of[arm] += skinWeight.getComponent(nearest, k);
  }
  if (of.L > 0.5) return 'L';
  return of.R > 0.5 ? 'R' : 'front';
}

/** What he wears against the book in his hands, a frame at a time. */
export class WornInBook {
  /** the deepest each part went (m), and when */
  private readonly deepest: Record<Part, { into: number; when: string }> = {
    L: { into: 0, when: '' }, R: { into: 0, when: '' }, front: { into: 0, when: '' },
  };
  private readonly patches: Record<Part, Patches> = { L: new Map(), R: new Map(), front: new Map() };
  /** what the points were taken from: he's dressed again as he's looked at from nearer */
  private from: unknown = null;
  private frames = 0;
  private planted: boolean | null = null;

  constructor(private readonly s: Scholar) {}

  /** A frame: `book` the one in his hands (none, nothing is read), `when` said of the worst; how deep each part is
   *  (m). */
  read(book: Node | null, when: string): Record<Part, number> {
    const now = { L: 0, R: 0, front: 0 };
    if (!book || !this.gather()) return now;
    this.frames++;
    this.s.root.updateMatrixWorld(true);
    for (const part of PARTS) {
      const into = now[part] = this.deepestOf(part, book);
      if (into > this.deepest[part].into) this.deepest[part] = { into, when };
    }
    if (this.frames === PLANTED_AT) this.planted = this.plant(book);
    return now;
  }

  /** The canary: the book put at the middle of his left forearm must read as in his sleeve. */
  private plant(book: Node): boolean {
    const was = book.position.clone();
    const elbow = this.s.root.getObjectByName('scholar elbowL')!.getWorldPosition(new Vec3());
    const wrist = this.s.root.getObjectByName('scholar handL')!.getWorldPosition(new Vec3());
    book.position.copy(book.parent!.worldToLocal(elbow.lerp(wrist, 0.6)));
    // (a stack's book keeps its matrix till it's told)
    book.updateMatrix();
    book.updateMatrixWorld(true);
    const caught = this.deepestOf('L', book) > INTO_MOST.L;
    book.position.copy(was);
    book.updateMatrix();
    book.updateMatrixWorld(true);
    return caught;
  }

  private deepestOf(part: Part, book: Node): number {
    const depthIn = insideOf(book);
    const round = boundsOf(book).expandByScalar(PATCH_REACH);
    const place = new Vec3();
    let into = 0;
    for (const points of this.patches[part].values()) {
      if (!round.containsPoint(placeOf(points[0], place))) continue;
      for (const point of points) into = Math.max(into, depthIn(placeOf(point, place)));
    }
    return into;
  }

  /** The points of what he wears now, some way apart; whether he has any. */
  private gather(): boolean {
    const body = this.s.worn?.real?.body;
    if (!body) return false;
    if (this.from === body) return true;
    this.from = body;
    for (const part of PARTS) this.patches[part].clear();
    const arms = body.skeleton.bones.map(({ name }) => SLEEVE.exec(name)?.[1] as 'L' | 'R' | undefined);
    const taken = new Set<string>();
    this.s.root.traverse((node: Node) => {
      const mesh = node as Mesh as SkinnedMesh;
      if (!mesh.isSkinnedMesh || !WORN.test(mesh.name)) return;
      for (const point of pointsOver(mesh, taken)) {
        const patches = this.patches[partOf(point, arms)];
        const patch = patches.get(point.patch);
        if (patch) patch.push(point);
        else patches.set(point.patch, [point]);
      }
    });
    return this.patches.L.size > 0;
  }

  /** What was read, in words. */
  line(): string {
    if (!this.frames) return 'the clothes he\'s seen in against no book';
    const parts = PARTS.map((part) => {
      const { into, when } = this.deepest[part];
      return `${SAID[part]} ${(into * 1000).toFixed(1)} mm${when ? ` (${when})` : ''}`;
    });
    const canary = `canary: the book in his forearm ${this.planted ? 'caught' : 'went unseen'}`;
    return `as he's seen, into the book in his hands: ${parts.join(', ')} (${canary})`;
  }

  /** What's wrong with it. */
  problems(): string[] {
    if (!this.frames) return [];
    const wrong = PARTS.filter((part) => this.deepest[part].into > INTO_MOST[part]);
    const said = wrong.map((part) => {
      const { into, when } = this.deepest[part];
      return `${SAID[part]} ${(into * 1000).toFixed(1)} mm into the book in his hands, ${when} `
        + `(at most ${INTO_MOST[part] * 1000})`;
    });
    if (!this.planted) said.push('the canary\'s book in his forearm went unseen');
    return said;
  }
}
