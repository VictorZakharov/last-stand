// `lab perf --partners k --partners-pictures`' check of the ladder of detail (src/entities/models/heroLadder.ts):
// every hero's piece drawn from a rung draws only points its own geometry draws. A rung shares its piece's points
// and keeps fewer of its triangles; a triangle of it through a point the piece's own index never names draws what
// the piece hides (from a review of #1586's pictures: a loose arrow hanging from rangers' hands to the ground, and a
// beard on a shaven ranger, on the ladder alone). Read from the geometries, not the frame: it names the piece.
import { G } from '../../../src/state';
import { Attribute, Geometry } from '../../../src/engine/api/index.ts';
import type { Mesh, Node } from '../../../src/engine/api/index.ts';
import { registeredWhole } from '../../../src/entities/models/wholeGeometry';

/** A piece whose rung draws points its own geometry doesn't. */
export interface Stray {
  /** the hero's index in `G.players` and the piece's name */
  hero: number;
  piece: string;
  /** the rung's triangles through a point the whole never draws, of its triangles */
  strays: number;
  triangles: number;
}

/** What one hero's slots are drawn from, where the commit's `HeroAsOne` says (`slotsDrawn`). */
interface SlotsSaying {
  slotsDrawn?: () => { name: string; whole: Geometry; drawn: Geometry }[];
}

/** A point's place as a key: two points at one place are one to the eye. */
function placeKey(whole: Geometry, point: number): string {
  const position = whole.attributes.position;
  return `${position.getX(point)},${position.getY(point)},${position.getZ(point)}`;
}

/** Which of `whole`'s points it draws (every point, with no index): those its own index names, and any at one of
 *  their places. A rung is simplified with its points welded by place, and may take a twin its piece leaves out
 *  where its piece draws the other (a sphere's poles: the flask's, 8 of its 124 triangles), which draws nothing
 *  more. */
function pointsDrawn(whole: Geometry): Uint8Array {
  const count = whole.attributes.position.count;
  const named = new Uint8Array(count);
  const index = whole.index?.array;
  if (!index) return named.fill(1);
  const places = new Set<string>();
  for (let at = 0; at < index.length; at++) {
    if (named[index[at]]) continue;
    named[index[at]] = 1;
    places.add(placeKey(whole, index[at]));
  }
  for (let point = 0; point < count; point++) {
    if (!named[point] && places.has(placeKey(whole, point))) named[point] = 1;
  }
  return named;
}

/** The triangles of `drawn` through a point `whole` never draws. */
function straysOf(whole: Geometry, drawn: Geometry): number {
  const index = drawn.index?.array;
  if (!index || drawn === whole) return 0;
  const named = pointsDrawn(whole);
  let strays = 0;
  for (let at = 0; at + 2 < index.length; at += 3) {
    const through = !named[index[at]] || !named[index[at + 1]] || !named[index[at + 2]];
    if (through) strays++;
  }
  return strays;
}

/** A piece's name as a line says it: its mesh's, or its parent's. */
function nameOf(mesh: Mesh): string {
  const parent = (mesh as { parent?: Node | null }).parent?.name ?? '';
  return mesh.name || `${parent}/${mesh.geometry.name || 'unnamed'}`;
}

/** The pieces drawn on their own under `root` whose drawn geometry isn't their own. */
function piecesApart(root: Node): { piece: string; whole: Geometry; drawn: Geometry }[] {
  const found: { piece: string; whole: Geometry; drawn: Geometry }[] = [];
  root.traverse((node) => {
    const mesh = node as Mesh;
    const whole = mesh.geometry ? registeredWhole(mesh) : undefined;
    if (whole && mesh.geometry !== whole) found.push({ piece: nameOf(mesh), whole, drawn: mesh.geometry });
  });
  return found;
}

/** Every hero's pieces and slots drawn from a rung that draws points their own geometry doesn't. */
export function rungStrays(): Stray[] {
  const strays: Stray[] = [];
  G.players.forEach((hero, at) => {
    const slots = (hero.heroAsOne as SlotsSaying).slotsDrawn?.() ?? [];
    const drawn = [...slots.map((slot) => ({ ...slot, piece: slot.name })), ...piecesApart(hero.obj)];
    for (const { piece, whole, drawn: geometry } of drawn) {
      const count = straysOf(whole, geometry);
      const triangles = Math.floor((geometry.index?.count ?? 0) / 3);
      if (count) strays.push({ hero: at, piece, strays: count, triangles });
    }
  });
  return strays;
}

/** The canary: a piece of four points drawing one triangle, and a rung of it through the fourth, at a place of its
 *  own. The check must find its one stray, or it reads nothing. */
export function strayCanaryCaught(): boolean {
  const whole = new Geometry();
  whole.setAttribute('position', new Attribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]), 3));
  whole.setIndex(new Attribute(new Uint16Array([0, 1, 2]), 1));
  const drawn = new Geometry();
  drawn.setAttribute('position', whole.attributes.position);
  drawn.setIndex(new Attribute(new Uint16Array([0, 1, 3]), 1));
  return straysOf(whole, drawn) === 1;
}

/** A line of what `rungStrays` found: the pieces, the most strays first. */
export function straysLine(strays: Stray[]): string {
  if (!strays.length) return 'the ladder draws no point a piece hides';
  const most = [...strays].sort((a, b) => b.strays - a.strays).slice(0, 8);
  const named = most.map((stray) => `hero ${stray.hero} ${stray.piece}: ${stray.strays} of ${stray.triangles}`);
  return `the ladder draws points a piece hides, in ${strays.length} pieces (${named.join('; ')})`;
}
