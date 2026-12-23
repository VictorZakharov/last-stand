// A little skull (one on a halo, on a belt, on a staff): a round dome, two big round sockets, a small nose and a short
// smile of teeth, friendly at any size, in some hundreds of triangles. A skull that is a creature's own face is
// sculpted in its folder.
import { Node, Vec3, type Geometry, type Vec3Tuple } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import { ellipsoid } from '../sdf';
import { taperTube } from '../shapes';
import { BodyForm, formSimplifier, type Tone } from './bodyForm';
import type { BoneTones } from './bones';
import { together } from './forged';
import { boxOf, tinted } from './pieces';

/** where a little skull's left light stands in its socket (m, its own size), and how large it is */
export const LITTLE_EYE = { at: [0.0318, 0.073, 0.061] as [number, number, number], r: 0.0052 };
/** its left socket's middle */
const SOCKET = { x: 0.0312, y: 0.0745 };

/** A little skull of a man's size (0.17 m tall), its middle at the origin of its chin's foot, looking ahead: its bone
 *  in `triangles` at the most, its sockets and its nose `dark`. (Its sockets, its nose and its teeth are shapes of
 *  their own: stained in so few triangles, they smeared across the face, and its jaw read as a beak.) */
export function littleSkull({ bone, end }: BoneTones, dark: Tone, triangles = 460): Geometry {
  const root = new Node();
  const form = new BodyForm(root, [root]);
  form.size = 0.6;
  const b = form.on(root, bone);
  b.hide(ellipsoid(0, 0.101, -0.012, 0.075, 0.07, 0.079), 0.01)
    .hide(ellipsoid(0, 0.048, 0.012, 0.047, 0.034, 0.045), 0.02)
    .hide(ellipsoid(0, 0.02, 0.012, 0.038, 0.021, 0.038), 0.014);
  form.pair(root, root, (own) => {
    own.hide(ellipsoid(0.05, 0.052, 0.024, 0.019, 0.015, 0.02), 0.014);
  }, bone);
  const mesh = form.mesh(boxOf([-0.09, -0.012, -0.1], [0.09, 0.18, 0.09]), { cell: 0.0062, triangles, error: 0.003 },
    formSimplifier());
  mesh.deleteAttribute('skinIndex');
  mesh.deleteAttribute('skinWeight');
  const round = (at: Vec3Tuple, size: Vec3Tuple, turned = 0): Geometry => (
    tinted(shapes.sphere(1, 13, 4).scale(...size).rotateY(turned).translate(...at), dark));
  const sockets = [1, -1].map((side) => (
    round([SOCKET.x * side, SOCKET.y, 0.0555], [0.0215, 0.0225, 0.007], side * 0.42)));
  return together([mesh, ...sockets, round([0, 0.0495, 0.058], [0.0068, 0.0092, 0.005]), ...smile(end, dark)]);
}

/** Its smile: a dark mouth bent round its jaw, its corners up, and a row of teeth in it. */
function smile(tooth: Tone, dark: Tone): Geometry[] {
  const at = (share: number, out: number): Vec3 => {
    const turn = share * 0.72;
    const high = 0.026 + 0.0085 * share ** 2;
    return new Vec3(Math.sin(turn) * (0.044 + out), high, 0.0095 + Math.cos(turn) * (0.0405 + out));
  };
  const along = (out: number): Vec3[] => [-1, -0.5, 0, 0.5, 1].map((share) => at(share, out));
  const mouth = tinted(taperTube(along(-0.002), (t) => 0.0098 * (0.55 + 0.45 * Math.sin(Math.PI * t)), 6, 6), dark);
  const teeth = [-0.72, -0.36, 0, 0.36, 0.72].map((share) => {
    const high = 0.0105 - 0.003 * Math.abs(share);
    return tinted(shapes.box(0.0098, high, 0.006).rotateY(share * 0.72)
      .translate(...at(share, 0.0055).toArray()).translate(0, 0.001, 0), tooth);
  });
  return [mouth, ...teeth];
}

/** The middles of a little skull's two lights. */
export const littleEyes = (): Vec3[] => [1,
  -1].map((side) => new Vec3(LITTLE_EYE.at[0] * side, LITTLE_EYE.at[1], LITTLE_EYE.at[2]));
