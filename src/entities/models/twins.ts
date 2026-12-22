// The Ossuary Twins (entities/twins.ts): two tall skeletons of the crypt's dead, about five and a half metres tall,
// each sculpted whole of the kit's bones (models/form/): their pieces are in sculpts/bosses/ (twinslab, twinreliquary),
// and here are their materials, what hangs and flies from them, and how they move.
//
// - **Slab** (`buildTwinSlab`): broad and heavy, bare to the waist but for battered steel: pauldrons of lapping lames,
//   bracers, knee cops. A yoke across his upper back strapped to his shoulders, five little skulls sat along it, a torn
//   shawl off one shoulder, a loincloth of rags on a rolled belt. His weapon a tombstone, its foot broken off, its face
//   carved with a ringed cross that glows ember with a slam: lifted over his head through its warning and brought down
//   on its hit; for a charge he drops his shoulder and leans into it. A chain of amber links hangs from the belt at his
//   left side to his brother (`root.userData.layChain`, laid by the game each frame: as many links as reach, sagging
//   slack and drawn straight and bright as it nears its reach).
// - **Reliquary** (`buildTwinReliquary`): tall, thin and stooped, hooded, a ragged mantle over its shoulders, a long
//   robe open at the front over its legs, wide sleeves; a string of bone beads, a bronze circlet. It holds a bronze
//   reliquary before its chest, a skull in its arcade, and five skulls circle it at its shoulders: they spin faster and the casket is
//   raised as a volley builds, and raised high, its light swelling, through a mend. Both stagger and fold up as they
//   fall; from the second phase (the other fallen) its eyes and glows burn brighter. Each carries four small skulls on
//   a rope at its waist (`root.userData.belt`, laid by the game each frame: Slab's bombs, their eyes a hot orange;
//   Reliquary's poison, a sickly green), a hand unhooking one, drawing it back over its shoulder and throwing it (the
//   `bomb` and `poison` actions); the one left standing at half wears its brother's too. Every change is a joint's
//   place or a glow's strength.
import {
  DoubleSide, InstancedMesh, LitMaterial, Mat4, Material, Maths, Node, Quat, Vec2, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { grunge, hammered, herringbone, pbrMaterialMaps } from '../../core/textures';
import { BELT_K, beltSkullMesh, HOOK_TOP, SKULL_DROP, type SkullKind } from './beltSkull';
import { glowRamp } from './form/eyes';
import { sculptSteps } from './form/lay';
import { joint, ramp } from './rig';
import { reliquaryRig, SKULLS } from './sculpts/bosses/twinreliquary/rig';
import { BELT_SKULLS, RELIQUARY, SLAB, slabRig, type TwinRig } from './sculpts/bosses/twinslab/rig';
import { Sculpt } from './shapes';
import { built, type ModelSteps } from './steps';
import type { AnimState, MaterialKit, Model } from '../../types';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const EMBER = 0xffa040, COLD = 0x7fdcff, COLD_DEEP = 0x3f9dff;

/** What both twins are made of: each material's colours in its vertex colours, and where it glows how strongly in its
 *  uv, read off a ramp (form/eyes.ts), so a glow is what the sculpt lit and nothing else. */
function materialsOf(
  kit: MaterialKit, light: number, rim: number, wool: 'woven' | 'plain'
): Record<'bone' | 'cloth' | 'hide' | 'eye', LitMaterial> {
  const weave = pbrMaterialMaps(herringbone(), 1, 1);
  const grain = pbrMaterialMaps(grunge(), 1, 1);
  const own = { color: 0xffffff, vertexColors: true };
  const bone = kit.std({ ...own, roughness: 0.6, normalMap: grain.normalMap, normalScale: new Vec2(0.35, 0.35) });
  bone.userData.triplanar = 1.0;
  // (Slab's rags coarsely woven, the weave in their relief alone, as its map's columns read as a pinstripe; Reliquary's
  // wool plain: a weave on so much cloth read as a tyre's tread and shimmered. A rim of the grave light along its
  // folds, as a dark cloth read as a hole in the crypt's night)
  const [relief, deep] = wool === 'woven' ? [weave.normalMap, 0.75] : [grain.normalMap, 1.0];
  const cloth = kit.rim({
    ...own, roughness: 0.93, normalMap: relief, normalScale: new Vec2(deep, deep), side: DoubleSide,
  }, light, rim);
  cloth.userData.triplanar = wool === 'woven' ? 0.5 : 0.6;
  const hide = kit.std({ ...own, roughness: 0.8, normalMap: grain.normalMap, normalScale: new Vec2(0.7, 0.7) });
  hide.userData.triplanar = 0.7;
  const eye = kit.std({ ...own, roughness: 0.4, emissive: light, emissiveMap: glowRamp(), emissiveIntensity: 5 });
  return { bone, cloth, hide, eye };
}

/** A walk and a fall (shared): legs swung with its step, the trunk bobbing; folded up and down as it dies. */
function walkAndFall(b: TwinRig, st: AnimState, hip: number, stoop: number): void {
  const swing = Math.sin(st.phase) * 0.45 * st.move, dead = st.dead >= 0 ? st.dead : 0;
  b.thigh[0].rotation.x = swing - dead * 1.1; b.thigh[1].rotation.x = -swing - dead * 1.1;
  b.shin[0].rotation.x = Math.max(0, -Math.sin(st.phase)) * 0.6 * st.move + dead * 1.9;
  b.shin[1].rotation.x = Math.max(0, Math.sin(st.phase)) * 0.6 * st.move + dead * 1.9;
  b.body.position.y = Math.abs(Math.cos(st.phase)) * 0.08 * st.move - dead * hip * 0.7;
  b.chest.rotation.x = stoop + Math.sin(st.t * 0.8) * 0.02 + dead * 0.6;
  b.chest.rotation.z = Math.sin(st.phase) * 0.04 * st.move;
}

/** An arm of `upper` and `fore` m laid from its shoulder (`sh`, its joint, on the chest) to put its hand at `to` (in
 *  the chest's space), its elbow bent out towards `pole`: the shoulder turned so the upper arm points at the elbow with
 *  the elbow's hinge across the arm's plane, the elbow bent by the angle between the two bones. */
/** the most of its whole length an arm reaches (`reach`): never quite straight */
const REACH_MOST = 0.97;
const _sh = new Vec3(), _d = new Vec3(), _e = new Vec3(), _u = new Vec3();
const _f = new Vec3(), _x = new Vec3(), _y = new Vec3(), _z = new Vec3(), _m = new Mat4();
function reach(sh: Node, el: Node, to: Vec3, pole: Vec3, upper: number, fore: number): void {
  _sh.copy(sh.position);
  _d.subVectors(to, _sh);
  // (never quite straight: a straight arm's forearm lies along its upper arm, the axis across them below is none, and
  // the shoulder's turn made from it was NaN, the whole twin drawn nowhere: a throw reaching past the arm did it)
  const d = Maths.clamp(_d.length(), Math.abs(upper - fore) + 1e-3, (upper + fore) * REACH_MOST);
  _d.normalize();
  // (the elbow on the circle where the two bones meet, on its side towards the pole)
  const along = (upper * upper - fore * fore + d * d) / (2 * d), out = Math.sqrt(
    Math.max(0, upper * upper - along * along)
  );
  _e.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  _e.multiplyScalar(out).addScaledVector(_d, along).add(_sh);
  _u.subVectors(_e, _sh).normalize();
  _f.copy(_sh).addScaledVector(_d, d).sub(_e).normalize();
  _y.copy(_u).negate();
  _z.copy(_f).addScaledVector(_u, -_f.dot(_u));
  // (the forearm along the upper arm after all: across them, the way to the pole)
  if (_z.lengthSq() < 1e-10) _z.copy(pole).addScaledVector(_u, -pole.dot(_u));
  if (_z.lengthSq() < 1e-10) _z.set(_u.y, -_u.x, 0);
  _z.normalize();
  _x.crossVectors(_y, _z);
  sh.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  el.rotation.set(-Math.acos(Maths.clamp(_u.dot(_f), -1, 1)), 0, 0);
}

/** a pulse eased toward `to` at `rate` a second */
const ease = (at: number, to: number, dt: number, rate = 4): number => at + (to - at) * (1 - Math.exp(-dt * rate));

// --- Slab: the chain to his brother ---

/** the most links the chain has, how far apart they go (m: each through the next), and the slack's sag at its most (m) */
const LINKS = 42, PITCH = 0.4, SAG = 1.6;
/** its links' amber, and the light in them: at rest, and more as it's drawn taut */
const LINK = { color: 0x9a6430, light: 0xff7a18, rest: 0.03, taut: 1.3 };

/** The chain from Slab's belt to his brother: its own instanced mesh, as many round links as its length takes (a fixed
 *  number, all of added light, ran into one bright blob with his brother near), hidden while there's no brother; laid
 *  by `lay(to, taut)` with `to` in the world, from `start` on his belt. */
function boneChain(root: Node, start: Vec3): { mesh: InstancedMesh; lay: (to: Vec3 | null, taut: number) => void } {
  const geo = shapes.torus(0.126, 0.042, 6, 12).scale(1, 1.6, 1);
  const amber = new LitMaterial({ color: LINK.color, roughness: 0.42, metalness: 0.25, emissive: LINK.light });
  const mesh = new InstancedMesh(geo, amber, LINKS);
  mesh.frustumCulled = false;
  root.add(mesh);
  const from = start.clone(), to = new Vec3(), a = new Vec3(), b = new Vec3(), dir = new Vec3();
  const q = new Quat(), twistQ = new Quat(), m = new Mat4(), one = V(1, 1, 1), up = V(0, 1, 0);
  const at = (k: number, taut: number, out: Vec3): Vec3 =>
    out.lerpVectors(from, to, k).setY(from.y + (to.y - from.y) * k - SAG * (1 - taut) * 4 * k * (1 - k));
  function layLocal(taut: number): void {
    const far = from.distanceTo(to), sag = SAG * (1 - taut);
    const long = far + (8 / 3) * (sag * sag) / Math.max(1, far);
    const links = Maths.clamp(Math.round(long / PITCH), 2, LINKS);
    mesh.count = links;
    for (let i = 0; i < links; i++) {
      const k = (i + 0.5) / links;
      at(k - 0.5 / links, taut, a); at(k + 0.5 / links, taut, b);
      dir.subVectors(b, a).normalize();
      q.setFromUnitVectors(up, dir);
      twistQ.setFromAxisAngle(up, i % 2 ? Math.PI / 2 : 0);
      m.compose(a.add(b).multiplyScalar(0.5), q.multiply(twistQ), one);
      mesh.setMatrixAt(i, m);
    }
    // (brighter drawn taut, as it nears its snap)
    amber.emissiveIntensity = LINK.rest + taut * taut * LINK.taut;
    mesh.instanceMatrix.needsUpdate = true;
  }
  // (laid out from his side at first: drawn so, its program is compiled with his warm-up)
  to.set(3.4, 2.4, -4.4);
  layLocal(0.5);
  return {
    mesh,
    lay(world, taut) {
      mesh.visible = !!world;
      if (!world) return;
      root.updateWorldMatrix(true, false);
      to.copy(world).setY(2.4);
      root.worldToLocal(to);
      layLocal(taut);
    },
  };
}

// --- the belt skulls (entities/twinSkulls.ts) ------------------------------------------------------------------

/** a hidden rope's scale (drawn, so its pipelines are made with the warm-up, too small to see: a hidden skull is left
 *  undrawn, the skulls on its own rope making its pipelines) */
const HIDDEN = 1e-3;
/** how large a skull hangs on its rope against one thrown (four of that size hung in one heap), and how far below its
 *  knot its middle is then (m) */
const HUNG = 0.6;
const HUNG_DROP = HOOK_TOP * HUNG + SKULL_DROP - HOOK_TOP;
/** how high over the palm a held skull's middle is (m) */
const IN_HAND = 0.11 * BELT_K;
/** a skull's swing on its cord (rad): at rest, and more for each m/s its twin walks; how fast (rad/s) */
const SWING = { rest: 0.05, walking: 0.06, most: 0.25, rate: 2.1 };

/** A twin's belts: its own kind's rope of skulls at its hip on its throwing side, the other kind's behind it (shown
 *  once it takes its fallen brother's), and a skull of each kind in its throwing hand while one is held. */
interface Belts {
  /** shows `bomb` and `poison` skulls on the ropes, one of `holding` in the hand and not on its rope */
  lay(bomb: number, poison: number, holding: SkullKind | null): void;
  /** swings the hung skulls on their cords at time `t` as the twin walks at `move` m/s */
  swing(t: number, move: number): void;
  /** where the hand reaches to unhook one, in the body's space */
  hook: Vec3;
  /** the hand's skull (`userData.throwHand`: where a throw leaves from) */
  inHand: Node;
  /** each kind's skulls on its rope, and in the hand (`userData.beltSkulls`: what the lab counts as drawn) */
  skulls: Record<SkullKind, Node[]>;
  held: Record<SkullKind, Node>;
}

/**
 * The belts of a twin whose own kind is `own`, its throwing hand `hand`, whose palm is at `palm` in the hand's space.
 * Each skull is the one a throw flies and lays on the floor (models/beltSkull.ts: meshes of their own on the rope's
 * knots, in materials of their own, not merged into the twin), its rope and cords the sculpt's.
 */
function belts(b: TwinRig, own: SkullKind, hand: Node, palm: Vec3): Belts {
  const other: SkullKind = own === 'bomb' ? 'poison' : 'bomb';
  const ropes = { [own]: b.ropes.own, [other]: b.ropes.other } as Record<SkullKind, TwinRig['ropes']['own']>;
  const inHand = {} as Record<SkullKind, Node>;
  // (a skull of each kind in the hand, in its palm, shown while one is held)
  const held = joint(hand, ...palm.toArray());
  for (const kind of ['bomb', 'poison'] as const) {
    ropes[kind].knots.forEach((knot, i) => {
      const skull = beltSkullMesh(kind);
      skull.scale.setScalar(BELT_K * HUNG);
      skull.position.y = -HUNG_DROP;
      skull.rotation.set(0.15, ropes[kind].facing[i], 0);
      knot.add(skull);
    });
    inHand[kind] = joint(held, 0, IN_HAND, 0);
    inHand[kind].add(beltSkullMesh(kind));
  }
  const skulls = { bomb: ropes.bomb.knots, poison: ropes.poison.knots };
  const { x, y, z } = b.ropes.own.on.position;
  return {
    hook: V(x * 1.04, y - 0.32, z),
    inHand: held,
    skulls,
    held: inHand,
    lay(bomb, poison, holding) {
      for (const kind of ['bomb', 'poison'] as const) {
        const count = kind === 'bomb' ? bomb : poison;
        const shown = Math.max(0, count - (holding === kind ? 1 : 0));
        // (a skull off the rope undrawn: its triangles counted only where it shows)
        skulls[kind].forEach((knot, i) => { knot.visible = i < shown; });
        // (the inherited rope shown once there's anything of it: its own always hangs, empty or not)
        if (kind !== own) ropes[kind].on.scale.setScalar(count > 0 || holding === kind ? 1 : HIDDEN);
        inHand[kind].visible = holding === kind;
      }
    },
    swing(t, move) {
      const most = Math.min(SWING.most, SWING.rest + SWING.walking * move);
      for (const kind of ['bomb', 'poison'] as const) {
        skulls[kind].forEach((knot, i) => {
          knot.rotation.x = most * Math.sin(t * SWING.rate + i * 1.7);
          knot.rotation.z = most * 0.6 * Math.sin(t * SWING.rate * 0.8 + i * 2.3);
        });
      }
    },
  };
}

/** A throw's moments as shares of its action (`hit` its release): the hand reaching down to the rope, the skull
 *  unhooked, drawn back over the shoulder, thrown, and the arm come back to where its pose has it. */
interface ThrowArm { weight: number; target: Vec3; holding: boolean }
const _throwAt = new Vec3(), _hookAt = new Vec3(), _back = new Vec3(), _out = new Vec3();
const _inv = new Mat4();

/**
 * Where a throwing arm's hand is through action `a` (`bomb` or `poison`), in the chest's space: from `rest` (where the
 * pose has it) down to the rope's hook, back over its shoulder on its side `s`, forward to its release at `a.hit`, and
 * back; `weight` how much of it the arm takes from the pose, `holding` whether a skull is in the hand.
 */
function throwArm(
  b: TwinRig, a: AnimState['action'], s: number, span: number, hook: Vec3, rest: Vec3
): ThrowArm | null {
  if (!a || (a.name !== 'bomb' && a.name !== 'poison')) return null;
  const h = a.hit ?? 0.6, t = a.t;
  b.chest.updateMatrix();
  _inv.copy(b.chest.matrix).invert();
  _hookAt.copy(hook).applyMatrix4(_inv);
  _back.set(s * 0.95, span + 0.55, -0.85);
  _out.set(s * 0.35, span + 0.25, 1.45);
  const unhook = h * 0.3, drawn = h * 0.82;
  if (t < unhook) _throwAt.lerpVectors(rest, _hookAt, ramp(t, 0, unhook));
  else if (t < drawn) _throwAt.lerpVectors(_hookAt, _back, ramp(t, unhook, drawn));
  else if (t < h) _throwAt.lerpVectors(_back, _out, ramp(t, drawn, h));
  else _throwAt.lerpVectors(_out, rest, ramp(t, h, 1));
  const weight = ramp(t, 0, 0.08) * (1 - ramp(t, 0.9, 1));
  return { weight, target: _throwAt, holding: t >= unhook && t < h };
}

/** The hand of the arm from `sh` through `el` to `hd` as its joints are now, in the chest's space. */
function handInChest(sh: Node, el: Node, hd: Node, out: Vec3): Vec3 {
  sh.updateMatrix();
  el.updateMatrix();
  return out.copy(hd.position).applyMatrix4(el.matrix).applyMatrix4(sh.matrix);
}

/** the height of the chest's joint under the shoulders, as a throw's arm reads it (m) */
const spanOf = ({ shoulder, hip }: { shoulder: number; hip: number }): number => shoulder - hip - 0.35;

export const buildTwinSlab = (): Model => built(twinSlabSteps());

/** Slab's build, a piece a step (steps.ts). */
export function* twinSlabSteps(): ModelSteps {
  const kit = createKit(0xc08040);
  const f = SLAB;
  const { bone, cloth, hide, eye } = materialsOf(kit, EMBER, 0.1, 'woven');
  const own = { color: 0xffffff, vertexColors: true };
  const dents = pbrMaterialMaps(hammered(), 1, 1);
  const grit = pbrMaterialMaps(grunge(), 1, 1);
  // (worn pale and hardly metallic: a darker, more metallic iron drew black against the crypt's night, no sky to
  // mirror)
  const iron = kit.std({
    ...own, metalness: 0.35, roughness: 0.46, normalMap: dents.normalMap, normalScale: new Vec2(0.3, 0.3),
    side: DoubleSide,
  });
  iron.userData.triplanar = 0.6;
  const stone = kit.std({
    ...own, roughness: 0.92, normalMap: grit.normalMap, normalScale: new Vec2(1.2, 1.2), emissive: EMBER,
    emissiveMap: glowRamp(), emissiveIntensity: 0.9,
  });
  stone.userData.triplanar = 0.7;

  const b = slabRig();
  const S = new Sculpt('twinslab').glow(eye);
  yield* sculptSteps(S, 'twinslab', b, { bone, cloth, hide, iron, stone, eye });
  const span = spanOf(f);
  const belt = belts(b, 'bomb', b.hand[1], PALM.clone());
  const chain = boneChain(b.root, V(RING.x, b.beltY + RING.y, RING.z));
  b.root.userData.layChain = chain.lay;
  const shown = { bomb: BELT_SKULLS, poison: 0 };
  b.root.userData.belt = (bomb: number, poison: number) => { shown.bomb = bomb; shown.poison = poison; };
  b.root.userData.throwHand = belt.inHand;
  b.root.userData.beltSkulls = { rope: belt.skulls, hand: belt.held };
  const restHand = new Vec3();

  let burn = 0;
  function animate(st: AnimState): void {
    const { t, dt } = st, a = st.action, look = st.boss;
    let lift = 0, down = 0, lean = 0;
    if (a && (a.name === 'slam' || a.name === 'volley')) {
      const h = a.hit ?? 0.5;
      // (the slab raised over his head through the warning, brought down on the hit, lifted off the floor after)
      lift = ramp(a.t, 0, h * 0.85) * (1 - ramp(a.t, h * 0.85, h));
      down = ramp(a.t, h * 0.85, h) * (1 - ramp(a.t, h + 0.15, 1));
    } else if (a && a.name === 'charge') {
      const h = a.hit ?? 0.35;
      lean = ramp(a.t, 0, h) * (1 - ramp(a.t, 0.85, 1));
    }
    walkAndFall(b, st, f.hip, 0.18 + lean * 0.45 - lift * 0.25 + down * 0.35);
    const idle = Math.sin(t * 0.9) * 0.04;
    // left arm (the slab's): held out from his side at rest, the slab clear of his loincloth; raised overhead and
    // driven down
    b.shoulder[0].rotation.set(-0.2 - lift * 2.6 - down * 0.6 + lean * 0.4 + idle, 0, 0.45 - lift * 0.25);
    b.elbow[0].rotation.x = -0.35 + lift * 0.2 - down * 0.3;
    // (his wrist bent so the stone hangs upright from his fist, and straightened as he lifts it)
    const hung = 1 - Math.max(lift, down);
    b.hand[0].rotation.set(0.1 - lift * 0.3 + hung * 0.3, 0, -0.32 * hung);
    // right arm: steadying the slab overhead, else swinging; dropped forward for the charge
    b.shoulder[1].rotation.set(-0.15 - lift * 2.4 - down * 0.5 - lean * 0.6 - idle, 0, -0.2 - lift * 0.1);
    b.elbow[1].rotation.x = -0.5 + lift * 0.3;
    // (a skull off his belt: his right hand to the rope, back over his shoulder, thrown, back to where it hung)
    const thrown = throwArm(b, a, -1, span, belt.hook, handInChest(b.shoulder[1], b.elbow[1], b.hand[1], restHand));
    const weight = thrown?.weight ?? 0;
    if (thrown && weight > 0) {
      reach(
        b.shoulder[1], b.elbow[1], restHand.lerp(thrown.target, weight), pole.set(-0.9, -0.6, -0.5), f.upper,
        f.fore + f.hand * 0.35
      );
    }
    // (his palm turned ahead as he throws)
    b.hand[1].rotation.set(0.2 * weight, -1.2 * weight, 0);
    belt.lay(
      st.dead >= 0 ? 0 : shown.bomb, st.dead >= 0 ? 0 : shown.poison, thrown?.holding ? (a!.name as SkullKind) : null
    );
    belt.swing(t, st.move);
    b.skull.rotation.x = -0.15 - lift * 0.3 + lean * 0.3;
    b.jaw.rotation.x = 0.02 + down * 0.5 + (st.dead >= 0 ? st.dead * 0.4 : 0);
    b.neck.rotation.y = Math.sin(t * 0.4) * 0.08;
    // his stone's carving and his eyes burn brighter as he slams, and from his second phase
    burn = ease(burn, look && look.phase >= 1 ? 1 : 0, dt, 2);
    stone.emissiveIntensity = 0.8 + lift * 1.6 + down * 2.2 + burn * 0.6;
    eye.emissiveIntensity = 5 + burn * 4 + lean * 3;
  }

  return {
    root: b.root, kit, animate, head: b.skull, height: 5.3,
    reset() { burn = 0; shown.bomb = BELT_SKULLS; shown.poison = 0; },
    dispose() { kit.dispose(); chain.mesh.geometry.dispose(); (chain.mesh.material as Material).dispose(); },
  };
}

/** where the ring of his chain hangs, from his belt's height on the body's joint, and his right palm in his hand's
 *  (m) */
const RING = V(0.78, -0.14, 0.28);
const PALM = V(0.2, -0.36, -0.05);

// --- Reliquary ---------------------------------------------------------------------------------------------

/** where its hands grip the casket, out from its middle (m), and its palms in its hands' space (m) */
const GRIP_X = 0.43;
const ITS_PALM = V(0, -0.34, 0.14);
const grip = new Vec3(), pole = new Vec3(), _rest = new Vec3();

export const buildTwinReliquary = (): Model => built(twinReliquarySteps());

/** Reliquary's build, a piece a step (steps.ts). */
export function* twinReliquarySteps(): ModelSteps {
  const kit = createKit(0x40a0c0);
  const f = RELIQUARY;
  const { bone, cloth, hide, eye } = materialsOf(kit, COLD_DEEP, 0.045, 'plain');
  const own = { color: 0xffffff, vertexColors: true };
  const dents = pbrMaterialMaps(hammered(), 1, 1);
  const bronze = kit.std({
    ...own, metalness: 0.5, roughness: 0.4, normalMap: dents.normalMap, normalScale: new Vec2(0.25, 0.25),
    emissive: COLD, emissiveMap: glowRamp(),
    emissiveIntensity: 0.6,
  });
  bronze.userData.triplanar = 0.5;
  // (the blue thread of its cloth's trim)
  const thread = kit.std(
    { ...own, roughness: 0.8, emissive: COLD, emissiveMap: glowRamp(), emissiveIntensity: 0.5, side: DoubleSide }
  );
  const casketGlow = kit.std({ ...own, roughness: 0.6, emissive: COLD, emissiveMap: glowRamp(), emissiveIntensity: 3 });

  const b = reliquaryRig();
  const { casket, orbit, skulls } = b;
  const S = new Sculpt('twinreliquary').glow(eye).glow(casketGlow).glow(thread);
  yield* sculptSteps(S, 'twinreliquary', b, { bone, cloth, hide, eye, bronze, thread, glow: casketGlow });
  const span = spanOf(f);
  const belt = belts(b, 'poison', b.hand[0], ITS_PALM.clone());
  const shown = { bomb: 0, poison: BELT_SKULLS };
  b.root.userData.belt = (bomb: number, poison: number) => { shown.bomb = bomb; shown.poison = poison; };
  b.root.userData.throwHand = belt.inHand;
  b.root.userData.beltSkulls = { rope: belt.skulls, hand: belt.held };
  b.root.userData.casket = casket;

  let spin = 0, burn = 0, raised = 0;
  function animate(st: AnimState): void {
    const { t, dt } = st, a = st.action, look = st.boss;
    let build = 0, cast = 0, mend = 0;
    if (a && a.name === 'volley') {
      const h = a.hit ?? 0.5;
      build = ramp(a.t, 0, h) * (1 - ramp(a.t, h, Math.min(1, h + 0.1)));
      cast = ramp(a.t, h * 0.9, h) * (1 - ramp(a.t, h + 0.1, 1));
    } else if (a && a.name === 'mend') {
      mend = ramp(a.t, 0, 0.15) * (1 - ramp(a.t, 0.88, 1));
    } else if (a && a.name === 'slam') {
      const h = a.hit ?? 0.5;
      build = ramp(a.t, 0, h * 0.85) * (1 - ramp(a.t, h * 0.85, h));
      cast = ramp(a.t, h * 0.85, h) * (1 - ramp(a.t, h + 0.15, 1));
    }
    raised = ease(raised, Math.max(build * 0.6, mend), dt, 6);
    walkAndFall(b, st, f.hip, 0.08 - raised * 0.12 + cast * 0.2);
    casket.position.set(0, 1.0 + raised * 1.1 + Math.sin(t * 1.2) * 0.04, 0.85 - raised * 0.15 + cast * 0.2);
    casket.rotation.x = -raised * 0.25;
    // both hands on the casket's sides, the arms bending to it wherever it's held (with the arms swung free of it,
    // its bones showed its hands held out at its sides, nowhere near the casket); its elbows out and down
    casket.updateMatrix();
    // (its left hand lets go of the casket for a skull off its belt: to the rope, back over its shoulder, thrown)
    let holding: SkullKind | null = null;
    for (const [i, s] of [[0, 1], [1, -1]] as const) {
      grip.set(s * GRIP_X, -0.05, 0).applyMatrix4(casket.matrix);
      if (st.dead >= 0) grip.lerp(_rest.set(s * 0.9, -1.2, 0.3), Math.min(1, st.dead * 1.5));
      const thrown = i === 0 ? throwArm(b, a, s, span, belt.hook, grip) : null;
      if (thrown && thrown.weight > 0) grip.lerp(thrown.target, thrown.weight);
      if (thrown?.holding) holding = a!.name as SkullKind;
      reach(b.shoulder[i], b.elbow[i], grip, pole.set(s * 0.26, -1, -0.32), f.upper, f.fore + f.hand * 0.35);
      // (its palms turned in on the casket's sides, the throwing one's palm up under the skull as it leaves)
      b.hand[i].rotation.set(0.15, -s * 1.35 * (1 - (thrown?.weight ?? 0)), 0);
    }
    belt.lay(st.dead >= 0 ? 0 : shown.bomb, st.dead >= 0 ? 0 : shown.poison, holding);
    belt.swing(t, st.move);
    // (the skulls spin faster as a volley builds; through a mend they rise round it in a slow ring)
    spin += dt * (0.8 + build * 4 + mend * 1.5);
    orbit.rotation.y = spin;
    for (let i = 0; i < SKULLS; i++) {
      skulls[i].position.y = Math.sin(t * 1.5 + i * 1.3) * 0.12 + mend * 0.35;
      skulls[i].rotation.y = -spin;
    }
    // (its neck reaching out ahead of its rounded back, its face held level)
    b.neck.rotation.x = 0.46 - raised * 0.12;
    b.skull.rotation.x = -0.6 - raised * 0.3;
    b.jaw.rotation.x = 0.02 + mend * (0.25 + 0.05 * Math.sin(t * 6)) + cast * 0.3 + (st.dead >= 0 ? st.dead * 0.4 : 0);
    b.neck.rotation.y = Math.sin(t * 0.5) * 0.1;
    burn = ease(burn, look && look.phase >= 1 ? 1 : 0, dt, 2);
    casketGlow.emissiveIntensity = 2.5 + build * 4 + mend * 5 + burn * 2;
    bronze.emissiveIntensity = 0.5 + mend * 1.4 + build * 0.8 + burn * 0.6;
    eye.emissiveIntensity = 5 + burn * 4 + cast * 3;
    thread.emissiveIntensity = 0.5 + burn * 0.8 + mend * 0.6;
  }

  return {
    root: b.root, kit, animate, head: b.skull, height: 5.7,
    reset() { spin = burn = raised = 0; shown.bomb = 0; shown.poison = BELT_SKULLS; },
    dispose() { kit.dispose(); },
  };
}
