// A creature as a list of pieces (models/sculpts/<foe>/pieces.ts): each a geometry made when asked for, the material
// it's in and the joint or joints it hangs on. The page and a worker read the same list: a body sculpted whole takes a
// second or two, so workers make every foe's as the game loads (form/sculpts.ts), and the page makes only what no
// worker brought (form/lay.ts). A net of the body (`netPieces`) is a piece like any other.
import { Box3, Euler, floats, Geometry, Node, Quat, Vec3, type Vec3Tuple } from '../../../engine/api/index.ts';
import { creased } from './creased';
import { formSimplifier, type BodyForm, type NetOptions } from './bodyForm';

/** A piece of a creature. */
export interface Piece {
  /** the material it's in, by the name its model gives it */
  in: string;
  /** the joint it's fixed to, in that joint's space; or the joints its skin moves with (its `skinIndex` numbers them),
   *  in the root's space with every joint at rest */
  on: Node | Node[];
  /** the joint its mirror image is fixed to as well (`on` for a piece with a twin on the same joint) */
  twin?: Node;
  /** a net of the body: its box, whose sides alone may cut it open (tools/foes/holes.ts), and its grid */
  net?: { box: Box3; cell: number };
  make: () => Geometry;
}

/** A creature's pieces by name, in the order they're laid. */
export type Pieces = Record<string, Piece>;

/** A box of the body, the joints whose parts it holds, how it's meshed, its own way onto the glow's picture, and the
 *  angle its faces meet by for the ridge between them to be an edge (rad; none, it's shaded smooth: form/creased.ts). */
export interface FormNet { box: Box3; on: Node[]; net: NetOptions; mapped?: BodyForm['mapped']; crease?: number }

/** The nets of one body as pieces in `material`: the body is laid once, as the first of them is made. */
export function netPieces(material: string, joints: Node[], lay: () => BodyForm, nets: Record<string, FormNet>): Pieces {
  let form: BodyForm | null = null;
  const pieces: Pieces = {};
  for (const [name, { on, box, net, mapped, crease }] of Object.entries(nets)) {
    const make = (): Geometry => {
      form ??= lay();
      const mesh = Object.assign(form.only(on), mapped && { mapped }).mesh(box, net, formSimplifier());
      return crease ? creased(mesh, crease) : mesh;
    };
    pieces[name] = { in: material, on: joints, net: { box, cell: net.cell }, make };
  }
  return pieces;
}

/** `piece` grown `by` times its size about the point `about` (in its own space). */
export function enlarged(piece: Piece, by: number, about: Vec3): Piece {
  const away = about.clone().negate();
  const grown = (box: Box3): Box3 => new Box3(
    box.min.clone().add(away).multiplyScalar(by).add(about), box.max.clone().add(away).multiplyScalar(by).add(about),
  );
  return {
    ...piece, ...(piece.net && { net: { ...piece.net, box: grown(piece.net.box) } }),
    make: () => piece.make().translate(away.x, away.y, away.z).scale(by, by, by).translate(about.x, about.y, about.z),
  };
}

/** A box by its corners; with `side` -1, its mirror image. */
export function boxOf(low: Vec3Tuple, high: Vec3Tuple, side: 1 | -1 = 1): Box3 {
  const [from, to] = [new Vec3(...low), new Vec3(...high)];
  if (side < 0) [from.x, to.x] = [-to.x, -from.x];
  return new Box3(from, to);
}

/** `geometry` in one shade (or colour) of its material. */
export function tinted(geometry: Geometry, shade: number | Vec3Tuple): Geometry {
  const [r, g, b] = typeof shade === 'number' ? [shade, shade, shade] : shade;
  const colours = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colours.length; i += 3) colours.set([r, g, b], i);
  geometry.setAttribute('color', floats(colours, 3));
  return geometry;
}

/** `geometry` placed: turned by `turn` (Euler XYZ), then stood at `at`. */
export function placed(geometry: Geometry, at: Vec3Tuple, turn: Vec3Tuple = [0, 0, 0]): Geometry {
  return geometry.applyQuaternion(new Quat().setFromEuler(new Euler(...turn))).translate(...at);
}

/** `geometry`, made along +y, stood at `at` pointing `way`, turned `spin` about itself first. */
export function stood(geometry: Geometry, at: Vec3Tuple, way: Vec3Tuple, spin = 0): Geometry {
  const turn = new Quat().setFromUnitVectors(new Vec3(0, 1, 0), new Vec3(...way).normalize());
  turn.multiply(new Quat().setFromAxisAngle(new Vec3(0, 1, 0), spin));
  return geometry.applyQuaternion(turn).translate(...at);
}

/** Where each of `nodes` is in the space of the root, the body at rest. */
export function atRest(root: Node, ...nodes: Node[]): Vec3[] {
  root.updateMatrixWorld(true);
  return nodes.map((node) => root.worldToLocal(node.getWorldPosition(new Vec3())));
}
