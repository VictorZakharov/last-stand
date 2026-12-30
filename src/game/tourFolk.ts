// Bring the three residents to the west road for the greeting. Their rooms stay closed,
// the player stays in place and no village interaction is sent to the party.
import { G } from '../state';
import { GREETING } from '../data/tour';
import { setAway } from '../chess/villagers';
import { emotePose } from '../entities/models/emotePose';
import { CanvasTexture, Mesh, UnlitMaterial, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { resetPose } from '../entities/models/rig';
import { poseHand } from '../entities/models/hands';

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
  setAway('bertram', true);
  keeper.tuckRag(true);
  keeper.placed();
  const hands = found.hands.map(({ hand }) => hand);
  // The villagers now wear a single skinned body, including the hands. Pose its joints directly.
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
  const j = odo.joints, gait = odo.gait;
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
      for (const { hand, waving } of found.hands) poseHand(hand, waving ? 0.12 : 0.28, waving ? 0.5 : 0.12);
      // keeper.pose already dressed him before the shoulder adjustment. Fit the final pose
      // without stepping the apron a second time.
      keeper.worn.real?.body.frame(0);
      odo.root.updateMatrixWorld(true);
      odo.worn.frame(dt);
    },
    restore() {
      for (const shade of shades) G.scene.remove(shade);
      for (const [part, casts, receives] of unshaded) { part.castShadow = casts; part.receiveShadow = receives; }
      for (const putBack of saved) putBack();
      for (const prop of props) prop.visible = true;
      Object.assign(scholar.act, work);
      keeper.tuckRag(tucked);
      keeper.placed();
      setAway('bertram', false);
    },
  };
}
