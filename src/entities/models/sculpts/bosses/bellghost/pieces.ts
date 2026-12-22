// The ghost that holds the Bell-Warden's bell up, and each singer of the Ossuary Cantor's choir: a friendly sheet of
// pale mist with a peaked hood, two big dark eyes, a small round singing mouth and two mittens, trailing off in wisps.
// One skin, so only its nearest side is drawn, and lit as it's sculpted: it is added light, which nothing in the scene
// lights, so its form is in its vertex colours.
import { type Attribute, type Geometry, Node, Vec3, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { BodyForm, formSimplifier, type Tone } from '../../../form/bodyForm';
import { together } from '../../../form/forged';
import { boxOf, tinted, type Pieces } from '../../../form/pieces';
import { smoothed, strand } from '../../../form/strand';
import { ellipsoid } from '../../../sdf';

/** Its pieces: the one ghost, its middle at its joint, looking along +z; and its eyes and mouth again, for what draws
 *  them solid over its mist (bellGhosts.ts: seen through as the mist is, they were clouded). */
export function sculpt({ root = new Node() }: { root?: Node } = {}): Pieces {
  return {
    ghost: { in: 'mist', on: root, make: ghost },
    gaze: { in: 'gaze', on: root, make: () => together(face(1.04)) },
  };
}

const MIST: Tone = [0.62, 0.62, 0.62];
/** its eyes, a deep night blue, and the light in them */
const EYE: Tone = [0.012, 0.022, 0.07];
const GLINT: Tone = [1, 1, 1];
/** where its light comes from, and how much of it reaches a side turned away */
const LIGHT = new Vec3(0.25, 0.75, 0.62).normalize();
const AWAY = 0.34;

/** the wisps its sheet trails off in: each from under it, swept out behind and thinning to a point */
const WISPS: { points: Vec3Tuple[]; r: number }[] = [
  { points: [[0, -0.35, -0.12], [0.03, -0.72, -0.28], [0.08, -0.94, -0.62], [0.06, -0.96, -0.98], [-0.02, -0.86, -1.22]], r: 0.24 },
  { points: [[-0.12, -0.3, -0.12], [-0.21, -0.58, -0.3], [-0.29, -0.7, -0.6], [-0.33, -0.65, -0.92]], r: 0.17 },
  { points: [[0.13, -0.28, -0.12], [0.23, -0.52, -0.3], [0.33, -0.6, -0.56], [0.41, -0.53, -0.84]], r: 0.16 },
];
/** its eyes' and its mouth's places on the hood's front */
const EYES: Vec3Tuple = [0.112, 0.35, 0.248];
const MOUTH: Vec3Tuple = [0, 0.2, 0.262];

function ghost(): Geometry {
  const root = new Node();
  const form = new BodyForm(root, [root]);
  form.size = 2.2;
  form.darkest = 0.8;
  const b = form.on(root, MIST);
  // its head a ball a little flat before, a small tip curling off its crown to one side, and the sheet falling from it
  // with no neck between. (Its tip as thick as its head, it read from behind as a whale; its chest further out than its
  // brow, its face was a snout.)
  b.hide(ellipsoid(0, 0.31, 0, 0.318, 0.31, 0.285), 0.05);
  const tip = smoothed([[0.06, 0.53, -0.06], [0.15, 0.58, -0.15], [0.25, 0.54, -0.22], [0.32, 0.47, -0.26],
    [0.37, 0.46, -0.3]], 4);
  b.hide(strand(tip, tip.map((_, k) => 0.095 * (1 - k / (tip.length - 1)) ** 0.8 + 0.008)), 0.08);
  b.hide(strand([[0, 0.12, -0.03], [0, -0.14, -0.04], [0, -0.4, -0.12]], [0.25, 0.3, 0.27]), 0.12);
  for (const { points, r } of WISPS) {
    const line = smoothed(points, 5);
    b.hide(strand(line, line.map((_, k) => r * (1 - k / (line.length - 1)) ** 0.8 + 0.006)), 0.1);
  }
  // its folds: soft, from under the arms down and back into the wisps
  for (let k = 0; k < 9; k++) {
    const turn = (k / 9) * Math.PI * 2 + 0.35;
    const at = (r: number, y: number, z: number): Vec3Tuple => [Math.sin(turn) * r, y, Math.cos(turn) * r + z];
    b.hide(strand([at(0.26, 0.0, -0.01), at(0.3, -0.24, -0.06), at(0.24, -0.58, -0.22)], [0.012, 0.04, 0.02]), 0.06);
  }
  // the mittens: two short soft arms of the same sheet held out to its sides and before it, round at their ends
  for (const side of [-1, 1]) {
    const line: Vec3Tuple[] = [[side * 0.2, 0.0, 0.04], [side * 0.4, -0.05, 0.13], [side * 0.56, 0.03, 0.27]];
    b.hide(strand(smoothed(line, 4), [0.125, 0.12, 0.112, 0.104, 0.098, 0.093, 0.09, 0.088, 0.086]), 0.09);
    b.hide(ellipsoid(side * 0.47, 0.07, 0.3, 0.035, 0.06, 0.035), 0.03);
  }
  const box = boxOf([-0.72, -1.25, -1.3], [0.72, 0.75, 0.5]);
  const net = form.mesh(box, { cell: 0.0225, triangles: 4200, error: 0.0018 }, formSimplifier());
  net.deleteAttribute('skinIndex');
  net.deleteAttribute('skinWeight');
  return together([lit(net), ...face(1)]);
}

/** Its two eyes and its round singing mouth, `grown` times as deep. */
function face(grown: number): Geometry[] {
  const mouth = shapes.sphere(1, 14, 8).scale(0.036, 0.047, 0.018 * grown).translate(MOUTH[0], MOUTH[1], MOUTH[2]);
  return [...[-1, 1].flatMap((side) => eye(side, grown)), tinted(mouth, EYE)];
}

/** An eye of the sheet's: a dark smooth bean on its hood, two small lights in it. */
function eye(side: number, grown: number): Geometry[] {
  const [x, y, z] = EYES;
  const turned = side * 0.33;
  const bean = shapes.sphere(1, 16, 10).scale(0.06, 0.076, 0.026 * grown).rotateY(turned)
    .translate(side * x, y, z - 0.006);
  const light = (r: number, dx: number, dy: number): Geometry => tinted(shapes.sphere(1, 8, 6).scale(r, r, r * 0.4)
    .rotateY(turned).translate(side * x + dx, y + dy, z + 0.0165 * grown), GLINT);
  return [tinted(bean, EYE), light(0.0165, 0.012, 0.03), light(0.008, -0.014, -0.028)];
}

/** `net`'s colours lit from before and above it, bright round its edges as mist is, thinning to nothing down its wisps. */
function lit(net: Geometry): Geometry {
  const { position, normal, color } = net.attributes as Record<string, Attribute>;
  const facing = new Vec3();
  for (let i = 0; i < position.count; i++) {
    facing.fromBufferAttribute(normal, i);
    const light = AWAY + (1 - AWAY) * Math.max(0, facing.dot(LIGHT) * 0.75 + 0.25);
    const edge = 0.3 * (1 - Math.abs(facing.z)) ** 2;
    const thin = Math.min(1, Math.max(0, (position.getZ(i) + 1.3) / 0.85)) ** 1.1;
    const share = (light + edge) * thin;
    color.setXYZ(i, color.getX(i) * share * 0.9, color.getY(i) * share * 0.97, color.getZ(i) * share * 1.06);
  }
  return net;
}
