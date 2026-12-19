// Bring the three residents to the west road for the greeting. Their rooms stay closed,
// the player stays in place and no village interaction is sent to the party.
import { G } from '../state';
import { GREETING } from '../data/tour';
import { setAway } from '../chess/villagers';
import { emotePose } from '../entities/models/emotePose';
import { Vec3 } from '../engine/api/index.ts';
import { resetPose } from '../entities/models/rig';
import { FolkGait } from '../entities/models/folkGait';

export function gatherVillagers() {
  const keeper = G.arena.roomOf('tavern').keeper?.();
  const odo = G.arena.roomOf('merchant').odo?.();
  const scholar = G.arena.roomOf('library').folk?.();
  if (!keeper || !odo || !scholar) return;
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
  const props = [...keeper.handBones, odo.hands.L, odo.hands.R, ...scholar.hands].flatMap(hand =>
    hand.vis.parent!.children.filter(part => part !== hand.vis && part.visible));
  for (const prop of props) prop.visible = false;
  const j = odo.joints, gait = new FolkGait(j);
  const visitor = new Vec3(x + 4.5, 1.6, z + 0.1);
  return {
    pose(dt: number, t: number) {
      keeper.pose(dt, { speed: 0, goal: { x: 0, z: 0 }, bend: 0, crouch: 0, look: visitor, left: null, right: null });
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
      for (const putBack of saved) putBack();
      for (const prop of props) prop.visible = true;
      Object.assign(scholar.act, work);
      keeper.tuckRag(tucked);
      keeper.placed();
      setAway(null);
    },
  };
}
