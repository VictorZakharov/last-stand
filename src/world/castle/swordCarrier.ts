// Built only as Athol's run approaches. His castle portrait, livery and gait
// are the same ones the gate watch sees on the other side of the arch.
import { type Node, Vec3 } from '../../engine/api/index.ts';
import { fistAxisLocal, hold } from '../../entities/models/hands';
import { onTheMove } from '../behindWalls';
import { ON } from '../crateBox';
import { buildCrate } from '../donkeyCart';
import { groundHeight } from '../ground';
import type { Forge } from '../places/forge';
import { swordMesh } from '../smithTools';
import { LOAD, type SwordPickup } from '../swordPickup';
import { folkSteps } from './folk';
import { merchantLooks } from './freightMerchant';
import { merchantFor } from './freightOrigins';
import { SUPPLY_POST } from './outfit';
import type { swordRun } from './swordRun';

type Visit = ReturnType<typeof swordRun>;

export function* carrierSteps(scene: Node, forge: Forge, pickup: SwordPickup, index: number) {
  const { team, rope } = pickup;
  const body = yield* folkSteps('stablehand', undefined, SUPPLY_POST);
  const merchant = merchantFor(index);
  const dress = yield* merchantLooks(body, team.donkey, merchant);
  dress(merchant);
  const cargo = buildCrate(forge.mats, swordMesh, LOAD);
  cargo.swords.forEach((sword, k) => {
    cargo.lie(k, sword.position, sword.quaternion);
    sword.visible = true;
  });
  cargo.node.position.set(0, ON.bed, ON.z);
  cargo.node.name = 'armoury swords';
  team.cart.body.add(cargo.node);
  const { root, j } = body;
  root.name = 'castle carrier ' + merchant.name;
  root.visible = cargo.node.visible = false;
  scene.add(root);
  onTheMove(root);
  const wrist = new Vec3(), axis = new Vec3(), palm = new Vec3(), left = new Vec3(), target = new Vec3();
  const goal = { x: 0, z: 0 };
  let last = -Infinity;
  return (run: Visit, dt: number, shown: boolean) => {
    const active = run?.phase === 'street' && shown;
    cargo.node.visible = !!run && (run.phase === 'prepare' || run.phase === 'street' && run.loaded);
    root.visible = active;
    rope.hand = null;
    if (!active) { last = -Infinity; return null; }
    const { handler, t, check } = run;
    const stand = handler ?? team.spot(0.76, 1.12, target);
    const fresh = Math.abs(t - last) > 0.25;
    last = t;
    const previous = root.position;
    goal.x = !fresh && dt ? (stand.x - previous.x) / dt : 0;
    goal.z = !fresh && dt ? (stand.z - previous.z) / dt : 0;
    root.position.set(stand.x, groundHeight(stand.x, stand.z), stand.z);
    const yaw = handler?.yaw ?? team.yaw;
    root.rotation.y += Math.atan2(Math.sin(yaw - root.rotation.y), Math.cos(yaw - root.rotation.y))
      * (fresh ? 1 : 1 - Math.exp(-8 * dt));
    if (fresh) body.gait.place();
    const speed = Math.min(1.7, Math.hypot(goal.x, goal.z));
    const look = check ? team.spot(0, ON.z, target).setY(1) : null;
    body.pose(dt, t, { speed, goal: speed ? goal : null, look, left: handler ? null : left.set(-0.03, 1.17, 0.37),
      right: null, lean: check ? 0.24 : 0.045, turn: check ? -0.14 : 0, nod: check ? 0.09 * Math.sin(3 * t) : 0 });
    if (!handler) {
      const hand = body.hands.L, radius = 0.012 / root.scale.x;
      j.elbowL.getWorldPosition(wrist).sub(j.handL.getWorldPosition(palm)).normalize();
      axis.set(-0.92, 0.37, 0.12).transformDirection(root.matrixWorld);
      axis.addScaledVector(wrist, -axis.dot(wrist)).normalize();
      hold(hand, axis, radius, wrist);
      hand.vis.localToWorld(fistAxisLocal(hand, radius, palm));
      rope.hand = scene.worldToLocal(palm);
    }
    return root.position;
  };
}
