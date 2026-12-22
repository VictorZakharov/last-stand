// What was cast on the Bell-Warden's bronze: a round dance of singers in long robes holding hands, a wreath above the
// lip, an arcade between two bands at its shoulder, and its crown of six loops with a boss at their middle.
import { floats, Geometry, Node, Vec3, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { BodyForm, formSimplifier, type Tone } from '../../../form/bodyForm';
import { together } from '../../../form/forged';
import { boxOf, tinted } from '../../../form/pieces';
import { mixed } from '../../../form/robes';
import { strand } from '../../../form/strand';
import { ellipsoid } from '../../../sdf';
import { taperTube } from '../../../shapes';
import { smooth } from '../../../form/cloth';
import { bentOn, bronzeAt, heightAt, OLD, onBell, radiusAt, WORN } from './bronze';

const TURN = Math.PI * 2;
const RAISED: Tone = [0.36, 0.19, 0.056];
const LOW: Tone = [0.12, 0.056, 0.017];
const HOLLOW: Tone = [0.022, 0.011, 0.004];

/** the singers: how many, each one's width at the frieze's foot (m), and the frieze's foot (a share of the height) */
const SINGERS = { count: 12, wide: 0.54, foot: 0.29 };
/** how deep they're cast, a share of the depth they're sculpted at, and how far up their hems sink into the bell (m).
 *  (At their own depth they were dolls standing off it, their hems cut flat in the air.) */
const CAST = { deep: 0.36, hem: 0.26 };
const castDepth = (y: number, z: number): number => z * CAST.deep * (0.04 + 0.96 * smooth(-0.02, CAST.hem, y));
/** a singer's face: its middle and its size (m) */
const FACE: { at: Vec3Tuple; size: Vec3Tuple } = { at: [0, 1.112, 0.03], size: [0.08, 0.094, 0.062] };
/** the depth of the face as it's cast, at a point of it */
const onFace = (x: number, y: number): number => {
  const share = 1 - (x / FACE.size[0]) ** 2 - ((y - FACE.at[1]) / FACE.size[1]) ** 2;
  return castDepth(y, FACE.at[2] + FACE.size[2] * Math.sqrt(Math.max(0, share)));
};

/** One singer, upright before the bell, each hand at their side's edge clasping the next one's: low in the bronze. */
function singer(): Geometry {
  const root = new Node();
  const form = new BodyForm(root, [root]);
  form.size = 2;
  form.darkest = 0.95;
  const b = form.on(root, RAISED);
  const half = SINGERS.wide / 2;
  // (the ground they stand on is under them, so their edges run down into it)
  b.in(LOW).hide(ellipsoid(0, 0.6, -0.09, 0.2, 0.75, 0.085), 0.02).in(RAISED);
  // a long robe, wide at its foot, its pleats soft
  b.hide(strand([[0, 0.84, 0], [0, 0.5, 0], [0, 0.2, 0], [0, 0.02, 0]], [0.1, 0.115, 0.155, 0.17]), 0.03);
  for (const [x, foot] of [[-0.09, -0.15], [-0.03, -0.055], [0.035, 0.05], [0.095, 0.145]]) {
    b.hide(strand([[x * 0.5, 0.72, 0.062], [x, 0.4, 0.088], [foot, 0.03, 0.128]], [0.01, 0.018, 0.013]), 0.04);
  }
  b.hide(strand([[-0.09, 0.66, 0.05], [0, 0.645, 0.098], [0.09, 0.66, 0.05]], [0.012, 0.012, 0.012]), 0.012);
  // a cape over the shoulders with its fold at the neck, a round hood, the face in it singing
  b.hide(ellipsoid(0, 0.92, 0.005, 0.15, 0.1, 0.085), 0.03);
  b.hide(strand([[-0.075, 0.985, 0.06], [0, 0.945, 0.1], [0.075, 0.985, 0.06]], [0.018, 0.022, 0.018]), 0.015);
  b.hide(ellipsoid(0, 1.125, -0.01, 0.122, 0.135, 0.07), 0.02);
  b.hide(ellipsoid(...FACE.at, ...FACE.size), 0.006);
  b.hide(ellipsoid(0, 1.1, 0.089, 0.011, 0.012, 0.009), 0.012);
  const rim = Array.from({ length: 13 }, (_, k): Vec3Tuple => {
    const round = (k / 12) * TURN;
    return [Math.sin(round) * 0.103, 1.114 + Math.cos(round) * 0.117, 0.045];
  });
  b.hide(strand(rim, rim.map(() => 0.019)), 0.012);
  for (const side of [-1, 1]) {
    // the sleeves wide to a round cuff, each hand at the edge shut in the next one's
    b.hide(strand([[side * 0.12, 0.91, 0.02], [side * 0.175, 0.77, 0.035], [side * 0.212, 0.685, 0.045]],
      [0.066, 0.064, 0.058]), 0.03);
    b.hide(ellipsoid(side * half, 0.652, 0.055, 0.052, 0.038, 0.036), 0.008);
    b.hide(ellipsoid(side * half, 0.68, 0.075, 0.03, 0.014, 0.018), 0.01);
  }
  const box = boxOf([-half, -0.02, -0.02], [half, 1.3, 0.26]);
  const net = form.mesh(box, { cell: 0.013, triangles: 1080, error: 0.0028 }, formSimplifier());
  net.deleteAttribute('skinIndex');
  net.deleteAttribute('skinWeight');
  castLow(net);
  // (their eyes closed, a lash line each, and their mouths softly open, shapes of their own: stained in the bronze,
  // they fell between its points; round dark eyes over gaping mouths read as screaming masks)
  const line = (points: Vec3Tuple[], thick: number): Geometry => (
    tinted(taperTube(points.map((at) => new Vec3(...at)), (t) => thick * (0.45 + 0.55 * Math.sin(Math.PI * t)), 5, 5), HOLLOW));
  const lash = (side: 1 | -1): Geometry => (
    line([[0.015, 1.136], [0.032, 1.128], [0.05, 1.137]].map(([x, y]) => [side * x, y, onFace(x, y) + 0.0015]), 0.006));
  const mouth = tinted(shapes.sphere(1, 8, 5).scale(0.013, 0.0115, 0.0045)
    .translate(0, 1.068, onFace(0, 1.068)), HOLLOW);
  return together([net, lash(1), lash(-1), mouth]);
}

/** A singer pressed into low relief, its hollows left dark, its heights rubbed bright and its hem the bell's own. */
function castLow(net: Geometry): void {
  const { position, color } = net.attributes;
  for (let i = 0; i < position.count; i++) {
    const [y, z] = [position.getY(i), position.getZ(i)];
    const rubbed = 0.5 + 1.25 * smooth(0.005, 0.1, z);
    const own: Tone = [color.getX(i) * rubbed, color.getY(i) * rubbed, color.getZ(i) * rubbed];
    color.setXYZ(i, ...mixed(own, mixed(OLD, WORN, 0.5), smooth(0.24, 0.02, y)));
    position.setZ(i, castDepth(y, z));
  }
  net.computeVertexNormals();
}

/** The round of singers, hand in hand round the bell, its split between two of them. */
export function frieze(): Geometry {
  const one = singer();
  return together(Array.from({ length: SINGERS.count }, (_, k) => (
    bentOn(one.clone(), ((k + 0.5) / SINGERS.count) * TURN, SINGERS.foot, SINGERS.wide, TURN / SINGERS.count)
  )));
}

/** A leaf of the wreath lying on the bell: `long` round it, domed along its rib, its point `rise` (a share) up. */
function wreathLeaf(turn: number, up: number, long: number, rise: number): Geometry {
  const steps = 5;
  const positions: number[] = [];
  const colours: number[] = [];
  for (let k = 0; k <= steps; k++) {
    const along = k / steps;
    const wide = 0.0165 * Math.sin(Math.PI * Math.min(1, along * 0.94 + 0.05) ** 0.8);
    for (const across of [-1, -0.45, 0, 0.45, 1]) {
      const off = 0.004 + 0.05 * (1 - across ** 2) * Math.sin(Math.PI * (along * 0.9 + 0.08)) - (across ? 0 : 0.012);
      const at = onBell(turn + long * along, up + rise * along + across * wide * Math.sign(long), off);
      positions.push(at.x, at.y, at.z);
      colours.push(...mixed(LOW, across ? WORN : RAISED, across === 0 ? 0.35 : 1 - Math.abs(across) * 0.85));
    }
  }
  const index = Array.from({ length: steps * 4 }, (_, i) => {
    const a = Math.floor(i / 4) * 5 + (i % 4);
    return long > 0 ? [a, a + 5, a + 1, a + 1, a + 5, a + 6] : [a, a + 5, a + 1, a + 1, a + 5, a + 6];
  }).flat();
  const leaf = new Geometry();
  leaf.setAttribute('position', floats(positions, 3));
  leaf.setAttribute('color', floats(colours, 3));
  leaf.setAttribute('uv', floats(new Array((positions.length / 3) * 2).fill(0), 2));
  leaf.setIndex(index);
  leaf.computeVertexNormals();
  return leaf;
}

/** The wreath above the lip: leaves two and two along a stem, from the split round to the back both ways. */
export function wreath(): Geometry {
  const leaves: Geometry[] = [];
  for (const way of [1, -1]) {
    for (let k = 0; k < 15; k++) {
      const turn = way * (0.14 + k * 0.2);
      leaves.push(wreathLeaf(turn, 0.128, way * 0.235, 0.036), wreathLeaf(turn + way * 0.07, 0.128, way * 0.235, -0.03));
      if (k % 2) leaves.push(tinted(shapes.sphere(0.034, 7, 5).translate(...onBell(turn, 0.166, 0.012).toArray()), WORN));
    }
    const stem = Array.from({ length: 24 }, (_, k) => onBell(way * (0.12 + k * 0.1305), 0.128, 0.008));
    leaves.push(tinted(taperTube(stem, () => 0.014, 46, 5), RAISED));
  }
  return together(leaves);
}

/** A band cast round the bell at a share of its height, its colour the bronze's own there. */
function band(up: number, r: number): Geometry {
  const ring = shapes.torus(radiusAt(up) + r * 0.35, r, 7, 64).rotateX(Math.PI / 2).translate(0, heightAt(up), 0);
  const { position } = ring.attributes;
  const colours: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const out = (Math.hypot(x, z) - radiusAt(up)) / (r * 1.4);
    const above = (y - heightAt(up)) / r;
    colours.push(...mixed(bronzeAt(Math.atan2(x, z), up), above > -0.3 ? WORN : LOW, Math.min(0.75, Math.max(0, out * 0.6 + 0.2))));
  }
  ring.setAttribute('color', floats(colours, 3));
  return ring;
}

/** The bands at the lip, the shoulder and between them, and the arcade of small arches and beads at the shoulder. */
export function bands(): Geometry {
  const parts = [band(0.088, 0.034), band(0.107, 0.018), band(0.21, 0.02), band(0.795, 0.046), band(0.862, 0.046),
    band(0.6, 0.022), band(0.617, 0.013)];
  const count = 34;
  for (let k = 0; k < count; k++) {
    const turn = (k / count) * TURN;
    const arch = Array.from({ length: 7 }, (_, i) => {
      const round = (i / 6) * Math.PI;
      return onBell(turn - Math.cos(round) * (TURN / count) * 0.46, 0.822 + Math.sin(round) * 0.02, 0.01);
    });
    parts.push(tinted(taperTube(arch, () => 0.015, 8, 5), RAISED));
    parts.push(tinted(shapes.sphere(0.024, 6, 5).translate(...onBell(turn, 0.822, 0.012).toArray()), WORN));
    parts.push(tinted(shapes.sphere(0.019, 6, 4).translate(...onBell(turn + TURN / count / 2, 0.814, 0.01).toArray()), RAISED));
  }
  return together(parts);
}

/** Its crown: six stout loops leaning out from a boss, where it once hung from a headstock. */
export function crown(): Geometry {
  const top = heightAt(0.985);
  const parts: Geometry[] = [];
  for (let k = 0; k < 6; k++) {
    const turn = ((k + 0.5) / 6) * TURN;
    const at = (out: number, up: number): Vec3 => new Vec3(Math.sin(turn) * out, top + up, Math.cos(turn) * out);
    const loop = [at(0.13, 0), at(0.13, 0.27), at(0.24, 0.47), at(0.45, 0.5), at(0.62, 0.32), at(0.61, 0.06), at(0.5, -0.12)];
    const tube = taperTube(loop, (t) => 0.098 + 0.016 * Math.cos(t * TURN), 22, 10);
    parts.push(shaded(tube, (y) => mixed(LOW, WORN, Math.min(1, Math.max(0.1, (y - top + 0.1) * 2)))));
  }
  const boss = shapes.sphere(0.2, 16, 9).scale(1, 0.55, 1).translate(0, top + 0.44, 0);
  const neck = shapes.cylinder(0.12, 0.2, 0.5, 14).translate(0, top + 0.18, 0);
  parts.push(tinted(boss, WORN), tinted(neck, LOW));
  return together(parts);
}

/** `geometry` coloured by the height of each of its points. */
function shaded(geometry: Geometry, tone: (y: number) => Tone): Geometry {
  const { position } = geometry.attributes;
  const colours: number[] = [];
  for (let i = 0; i < position.count; i++) colours.push(...tone(position.getY(i)));
  geometry.setAttribute('color', floats(colours, 3));
  return geometry;
}

/** The clapper's iron rod, hung from the crown inside. */
export function rod(long: number): Geometry {
  const at: Vec3Tuple = [0, -long / 2, 0];
  return tinted(shapes.cylinder(0.05, 0.07, long, 8).translate(...at), [0.05, 0.045, 0.042]);
}
