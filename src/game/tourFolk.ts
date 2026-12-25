// Bring the three residents to the west road for the greeting. Their rooms stay closed,
// the player stays in place and no village interaction is sent to the party.
import { G } from '../state';
import { GREETING } from '../data/tour';
import { setAway } from '../chess/villagers';
import { emotePose } from '../entities/models/emotePose';
import { CanvasTexture, Mesh, UnlitMaterial, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { resetPose } from '../entities/models/rig';
import { FolkGait } from '../entities/models/folkGait';
import { drawnSkin, poseHand, type Hand } from '../entities/models/hands';

// The residents' skinned hands can disappear when moved out of the rooms they were
// built in. Hold one finger pose per hand for this shot, still following every wrist
// and arm movement. Use the original sculpt, nails and materials at full detail.
/** a soft patch of shade under a villager's feet, made once */
let contact: Mesh | null = null;
function footShade(): Mesh {
  if (!contact) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const paint = canvas.getContext('2d')!;
    const fade = paint.createRadialGradient(32, 32, 4, 32, 32, 32);
    fade.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
    fade.addColorStop(0.5, 'rgba(0, 0, 0, 0.6)');
    fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    paint.fillStyle = fade;
    paint.fillRect(0, 0, 64, 64);
    contact = new Mesh(shapes.plane(0.85, 0.85).rotateX(-Math.PI / 2),
      new UnlitMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false }));
  }
  return contact.clone();
}

/** `hand` in the greeting's pose, its skin and nails baked unskinned. */
function posedHand(hand: Hand, waving: boolean) {
  poseHand(hand, waving ? 0.12 : 0.28, waving ? 0.5 : 0.12);
  hand.vis.updateWorldMatrix(true, true);
  return [drawnSkin(hand), hand.nails].map(source => {
    const shape = source.geometry.clone().deleteAttribute('skinIndex').deleteAttribute('skinWeight');
    const positions = shape.getAttribute('position'), pose = source.poser(), p = new Vec3();
    for (let i = 0; i < positions.count; i++) {
      pose(i, p);
      positions.setXYZ(i, p.x, p.y, p.z);
    }
    shape.computeVertexNormals();
    shape.computeBoundingSphere();
    const mesh = new Mesh(shape, source.material);
    mesh.castShadow = source.castShadow;
    mesh.receiveShadow = source.receiveShadow;
    return { source, shape, mesh };
  });
}
/** hands baked before the shot (`bakeGreeting`), each taken as the villagers gather */
const baked = new WeakMap<Hand, ReturnType<typeof posedHand>>();

function greetingHand(hand: Hand, waving: boolean) {
  const restore = (baked.get(hand) ?? posedHand(hand, waving)).map(({ source, shape, mesh }) => {
    hand.vis.add(mesh);
    const visible = source.visible;
    source.visible = false;
    return () => {
      hand.vis.remove(mesh);
      shape.dispose();
      source.visible = visible;
    };
  });
  baked.delete(hand);
  return () => restore.forEach(putBack => putBack());
}

/** The three residents, once their rooms have seated them, and their hands (Odo's right one waves). */
function residents() {
  const keeper = G.arena.roomOf('tavern').keeper?.();
  const odo = G.arena.roomOf('merchant').odo?.();
  const scholar = G.arena.roomOf('library').folk?.();
  if (!keeper || !odo || !scholar) return;
  const hands = [...keeper.handBones, odo.hands.L, odo.hands.R, ...scholar.hands]
    .map(hand => ({ hand, waving: hand === odo.hands.R }));
  return { keeper, odo, scholar, hands };
}

/** Their hands baked ahead, one a step: baked all at once on the cut to the greeting, they held its frame. */
export function* bakeGreeting(): Generator<void, void> {
  for (const { hand, waving } of residents()?.hands ?? []) {
    if (!baked.has(hand)) baked.set(hand, posedHand(hand, waving));
    yield;
  }
}

export function gatherVillagers() {
  const found = residents();
  if (!found) return;
  const { keeper, odo, scholar } = found;
  const [x, z] = GREETING;
  const saved = [keeper, scholar, odo].map(({ root }, i) => {
    const parent = root.parent!, at = root.position.clone(), turn = root.rotation.clone();
    const across = (i - 1) * 1.18;
    G.scene.add(root);
    root.position.set(x + Math.abs(across) * 0.32, 0, z + across);
    root.rotation.set(0, Math.PI / 2 + across * 0.48, 0);
    return () => {
      parent.add(root);
      root.position.copy(at);
      root.rotation.copy(turn);
    };
  });
  const work = { ...scholar.act };
  Object.assign(scholar.act, { sit: 0, walk: 0, look: null, reachL: 0, reachR: 0, grip: 0, lean: 0 });
  const tucked = keeper.ragTucked;
  setAway('bertram');
  keeper.tuckRag(true);
  keeper.placed();
  const hands = found.hands.map(({ hand }) => hand);
  const putHandsBack = found.hands.map(({ hand, waving }) => greetingHand(hand, waving));
  const props = hands.flatMap(hand =>
    hand.vis.parent!.children.filter(part => part !== hand.vis && part.visible));
  if (keeper.rag.visible) props.push(keeper.rag);
  for (const prop of props) prop.visible = false;
  // They throw and take no sun shadow for this shot: their own bodies shaded their faces, switching on and off from
  // one frame to the next (two reviews). Both flags, as the engine casts from any still mesh that receives.
  const unshaded: (readonly [Mesh, boolean, boolean])[] = [];
  for (const { root } of [keeper, scholar, odo]) root.traverse(part => {
    if (!(part instanceof Mesh)) return;
    unshaded.push([part, part.castShadow, part.receiveShadow]);
    part.castShadow = part.receiveShadow = false;
  });
  // (still shade under their feet instead, or they read as floating)
  const shades = [keeper, scholar, odo].map(({ root }) => {
    const shade = footShade();
    shade.position.set(root.position.x, G.arena.groundHeight(root.position.x, root.position.z) + 0.03, root.position.z);
    G.scene.add(shade);
    return shade;
  });
  const j = odo.joints, gait = new FolkGait(j);
  const visitor = new Vec3(x + 4.5, 1.6, z + 0.1);
  return {
    pose(dt: number, t: number) {
      keeper.pose(dt, { speed: 0, goal: { x: 0, z: 0 }, bend: 0, crouch: 0, look: visitor, left: null, right: null });
      // Give his far hand clearance from the apron in the three-quarter view.
      keeper.joints.shoulderR.rotation.z -= 0.14;
      keeper.root.updateMatrixWorld(true);
      scholar.update(dt, visitor, true);
      resetPose(j);
      gait.advance(dt, 0);
      j.shoulderL.rotation.z = 0.24;
      j.shoulderR.rotation.z = -0.24;
      j.elbowL.rotation.x = j.elbowR.rotation.x = -0.4;
      j.neck.rotation.y = 0.15 * Math.sin(G.time * 1.6);
      gait.cycle();
      gait.standOrWalk(gait.stands(0));
      emotePose(j, odo.hands, 'wave', t - 1.3, Math.min(1, (t - 1.3) * 2, (4.2 - t) * 2));
      odo.root.updateMatrixWorld(true);
    },
    restore() {
      for (const shade of shades) G.scene.remove(shade);
      for (const [part, casts, receives] of unshaded) { part.castShadow = casts; part.receiveShadow = receives; }
      for (const putBack of putHandsBack) putBack();
      for (const putBack of saved) putBack();
      for (const prop of props) prop.visible = true;
      Object.assign(scholar.act, work);
      keeper.tuckRag(tucked);
      keeper.placed();
      setAway(null);
    },
  };
}
