// The Ossuary Twins' belt skulls (models/twins.ts, entities/twinSkulls.ts): one small skull, the same object on the
// rope, in the hand, in flight and lying where it landed (from Kenneth: "I expect the skull after being thrown to be
// visible on the ground before/while the effect lasts"). It's the kit's little skull (form/skulls.ts), as those on
// Slab's yoke and round Reliquary are, in their bone: a round dome, two big round sockets with a glow in each, a short
// smile of teeth. An iron ring through its crown hangs it on its cord. (It was the crypt's skull: greenish beside the
// sculpted twins, its brow angry, and it read as another model's.)
//
// The simplifier it's made with loads with the Twins' file (`readyBeltSkulls`, which `loadFoe` waits for), so a skull
// is never made before it's ready.
//
// Its materials are a kit of its own, made once and never disposed: a skull thrown keeps lying after its thrower has
// fallen and gone, and its pipelines are made with the Twins' warm-up, as their ropes wear the same skulls.
import { Attribute, Geometry, Material, Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import type { Tone } from './form/bodyForm';
import type { BoneTones } from './form/bones';
import { readyForms } from './form/bodyForm';
import { LITTLE_EYE, littleEyes, littleSkull } from './form/skulls';

export type SkullKind = 'bomb' | 'poison';
/** each kind's light: the bomb's hot orange, the poison's sickly green */
export const SKULL_LIGHT: Record<SkullKind, number> = { bomb: 0xff7a1a, poison: 0x8cff3a };
/** its size against a man's skull: large enough to read from the run's camera on the floor */
export const BELT_K = 2.4;
/** the little skull's size against a man's, so it's as large as the crypt's skull was, its triangles, and its bone, the
 *  bones' ends and the dark of its sockets (linear, as the twins' own: sculpts/bosses/twinslab/tones.ts) */
const LITTLE = { size: 1.1, triangles: 420 };
const BONE = { bone: [0.71, 0.49, 0.31], end: [0.88, 0.69, 0.47], gristle: [0.5, 0.32, 0.18] } as const;
const DARK = [0.03, 0.019, 0.013] as const;
/** where the skull's middle is in the sculpt's space (m): the group is centred on it */
const MIDDLE = new Vec3(0, 0.092, -0.01);
/** the ring through its crown: its middle in the sculpt's space, its radius and its tube's (m) */
const RING = { at: new Vec3(0, 0.196, -0.012), r: 0.014, tube: 0.0034 };
/** each socket's glow, its radius (m): small in its hollow (as large as the socket, it was a disc where the hollow
 *  should read) */
const EYE = LITTLE_EYE.r * 1.15;
/** how far over its middle the top of its ring is (m, at its size): where the cord from the rope's knot ties on */
export const HOOK_TOP = (RING.at.y + RING.r + RING.tube - MIDDLE.y) * BELT_K;
/** the cord from the knot to the ring (m), and how far below its knot a skull's middle hangs (m) */
const CORD = 0.08;
export const SKULL_DROP = HOOK_TOP + CORD;

let ready: Promise<void> | null = null;

/** The simplifier loaded and the skull's geometries made, once: the Twins' file waits for it as it loads. */
export function readyBeltSkulls(): Promise<void> {
  ready ??= readyForms().then(() => {
    parts();
  });
  return ready;
}

/** A geometry's every vertex shaded `shade` (the kit's materials take their shading from vertex colours). */
function shaded(g: Geometry, shade: number): Geometry {
  const colours = new Float32Array(g.getAttribute('position').count * 3).fill(shade);
  g.setAttribute('color', new Attribute(colours, 3));
  return g;
}

interface Parts {
  bone: Material;
  iron: Material;
  eyes: Record<SkullKind, Material>;
  skull: Geometry;
  eye: Geometry;
  ring: Geometry;
}
let made: Parts | null = null;

/** The belt skulls' shared materials and geometries, made the first time one is asked for. */
function parts(): Parts {
  if (made) return made;
  const kit = createKit(0xc0a070);
  const tones = { bone: [...BONE.bone], end: [...BONE.end], gristle: [...BONE.gristle] } as BoneTones;
  const skull = littleSkull(tones, [...DARK] as Tone, LITTLE.triangles).scale(LITTLE.size, LITTLE.size, LITTLE.size);
  const ring = shaded(shapes.torus(RING.r, RING.tube, 6, 14).rotateY(Math.PI / 2)
    .translate(RING.at.x, RING.at.y, RING.at.z), 1);
  made = {
    // (the twins' bone, its colours the sculpt's own)
    bone: kit.std({ color: 0xffffff, roughness: 0.66, vertexColors: true }),
    // (the ring's iron in the same kind of material: no pipeline of its own)
    iron: kit.std({ color: 0x5a5248, roughness: 0.55, metalness: 0.5, vertexColors: true }),
    eyes: { bomb: kit.glow(SKULL_LIGHT.bomb, 6), poison: kit.glow(SKULL_LIGHT.poison, 6) },
    skull,
    eye: shapes.sphere(EYE, 8, 6),
    ring,
  };
  // (kept by every twin's dispose, as a sculpt's are: every skull shares them)
  for (const g of [made.skull, made.eye, made.ring]) g.userData.shared = true;
  return made;
}

/** How far over the floor a skull lying on it has its middle (m, at its size): its chin's foot under its middle. */
export function skullRest(): number {
  const { skull } = parts();
  skull.computeBoundingBox();
  return (MIDDLE.y - skull.boundingBox!.min.y) * BELT_K * 0.92;
}

/** The skull's triangles as drawn (its skull, eyes and ring), for the lab's budget. */
export function beltSkullTriangles(): number {
  const p = parts();
  const count = (g: Geometry): number => (g.getIndex()?.count ?? g.getAttribute('position').count) / 3;
  return count(p.skull) + 2 * count(p.eye) + count(p.ring);
}

/**
 * A belt skull of `kind`, its middle at its group's origin, facing +z, its ring's top `HOOK_TOP` over it: a skull at
 * `BELT_K` times a man's, its sockets lit. Its own group, to place, turn and hide; its geometry and materials shared
 * by every one.
 */
export function beltSkullMesh(kind: SkullKind): Node {
  const p = parts();
  const g = new Node();
  g.name = `belt skull ${kind}`;
  const head = new Node();
  head.position.copy(MIDDLE).negate();
  for (const [geo, mat] of [[p.skull, p.bone], [p.ring, p.iron]] as const) {
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = geo !== p.ring;
    head.add(mesh);
  }
  for (const at of littleEyes()) {
    const eye = new Mesh(p.eye, p.eyes[kind]);
    eye.position.copy(at).multiplyScalar(LITTLE.size);
    head.add(eye);
  }
  g.add(head);
  g.scale.setScalar(BELT_K);
  return g;
}
