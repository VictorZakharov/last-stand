// The blacksmith at the forge (world/places/forge.ts; his work is world/smithLife.ts'): broad and heavy in the arm, his
// head shaved, a full black beard drawn through a brass ring, in a rust red shirt with its sleeves torn off, a scorched
// leather apron to his shins on a wide belt, a thick glove on the hand that holds hot steel and a bracer on the one
// that swings the hammer. The heroes' rig and hands, and a head sculpted as the castle's folk's are (world/castle/folkFace.ts
// `forgeSmith`), dressed as the
// tavern's keeper is (keeper.ts), and walked by the same gait (folkGait.ts).
// How he moves is folkWork.ts': each fist is brought to what it holds where that is, so a hammer lands where it's sent.
import { Geometry, type LitMaterial, type Material, Mesh, Node, type Vec3 } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { type WorkBody, workBody } from './folkWork';
import { bare, buildHand } from './hands';
import { buildNeck, handSkin, type Head, headSteps, type HeadSpec } from '../../world/castle/folkHead';
import { HEAD_MM } from './head';
import { LegCloth } from './legCloth';
import { buildHumanoid, type Joints } from './rig';
import { stripRig } from './shapes';
import { dressSmith, smithCloths } from './smithDress';
import { groomSmith } from './smithFace';
import { built } from './steps';

/** his head: a face of his own, his hair swept back under a band */
export const SMITH_HEAD: HeadSpec = { who: 'forgeSmith', hair: 'swept' };

/** his build: a head shorter than he is broad, thick through the chest and the arms */
const BUILD = {
  chestW: 0.235, chestD: 0.155, waistW: 0.19, hipW: 0.21, shoulderW: 0.262, upperR: 0.068, foreR: 0.054, neckL: 0.072,
};
/** how far each foot stands from his middle (m): a man braced over an anvil */
const STANCE = 0.16;
export interface Smith extends WorkBody {
  /** his root, which his work stands on the floor and turns */
  root: Node;
  /** the skin of his brow, `az` round from its middle (rad, + his left) and `lift` m off it (world) */
  brow(az: number, lift: number, out: Vec3): Vec3;
  readonly joints: Joints;
}

/** The smith built whole (a harness's). */
export const buildSmith = (): Smith => built(smithSteps());

/** The smith, built a piece at a time (models/steps.ts). Build him once the workers have made his head and hands
 *  (`portrait`, `preloadHands`). */
export function* smithSteps(): Generator<void, Smith, undefined> {
  const kit = createKit(0xffb060);
  const j: Joints = buildHumanoid({ skin: kit.std({ color: 0x4c5962 }) }, BUILD);
  stripRig(j.root);
  for (const [name, o] of Object.entries(j)) if (o instanceof Node && !o.name) o.name = `smith ${name}`;
  const P = j.P;
  yield;
  const head: Head = yield* headSteps(j.head, kit, SMITH_HEAD.who, SMITH_HEAD);
  yield;
  buildNeck(j.neck, kit, 'forgeSmith', P.neckL, j.head);
  yield;
  const skin = handSkin(kit, 'forgeSmith');
  const M = smithCloths(kit, skin as LitMaterial);
  const handL = buildHand(j.handL, 1, M.glove, M.glove, 1.27), handR = buildHand(j.handR, -1, skin, skin, 1.14, skin);
  bare(handR, true);
  yield;
  const add = (geometry: Geometry, material: Material, on: Node, name: string, cast = true): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.name = `smith ${name}`;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    on.add(mesh);
    return mesh;
  };
  yield* groomSmith(head, add, M);
  yield;
  const skirt = yield* dressSmith(j, add, M);
  yield;
  const apronCloth = new LegCloth(skirt.lap, skirt.cols, j.hips, [
    { from: j.thighL, to: j.kneeL, r: 0.122 }, { from: j.kneeL, to: j.ankleL, r: 0.1 },
    { from: j.thighR, to: j.kneeR, r: 0.122 }, { from: j.kneeR, to: j.ankleR, r: 0.1 },
    // (none of them marked its `foot`: his apron is only pushed out by his legs, never let fall back on them)
  ], 0);
  for (const piece of skirt.sewn) {
    apronCloth.carry(piece);
    yield;
  }
  j.root.updateMatrixWorld(true);
  const work = workBody({
    j, hands: [handL, handR], eyes: head.eyes, stance: STANCE,
    // (his arms at rest: heavy, bent at the elbow, held a little off his sides by their own muscle)
    rests: { out: 0.2, ahead: 0.08, turned: 0.22, bent: [0.34, 0.4] },
    trunk: { wide: 0.235, front: 0.215, back: 0.17 },
    dress: () => apronCloth.lay(),
  });
  return {
    root: j.root, joints: j, pose: work.pose, placed: work.placed, fists: work.fists,
    brow(az, lift, out) { return head.group.localToWorld(head.surface(az, 0.5, lift / HEAD_MM, out)); },
  };
}
