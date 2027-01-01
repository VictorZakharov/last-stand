// Built only as Athol's run approaches. His castle portrait, livery and gait
// are the same ones the gate watch sees on the other side of the arch.
import { Node, Vec3 } from '../../engine/api/index.ts';
import { poseHand } from '../../entities/models/hands';
import { readySticks } from '../../entities/models/stickGrip';
import { onTheMove } from '../behindWalls';
import { ON } from '../crateBox';
import { buildCrate } from '../donkeyCart';
import { groundHeight } from '../ground';
import type { Forge } from '../places/forge';
import { swordMesh } from '../smithTools';
import { LOAD, type SwordPickup } from '../swordPickup';
import { folkSteps } from './folk';
import { droverLead, LEAD_RADIUS } from './freightDriver';
import { merchantLooks } from './freightMerchant';
import { merchantFor } from './freightOrigins';
import { SUPPLY_POST } from './outfit';
import type { swordRun } from './swordRun';

type Visit = ReturnType<typeof swordRun>;

export function* carrierSteps(scene: Node, forge: Forge, pickup: SwordPickup, index: number) {
  const { team, rope } = pickup;
  const body = yield* folkSteps('stablehand', undefined, SUPPLY_POST);
  yield* readySticks(body.hands.R, [LEAD_RADIUS / body.root.scale.x]);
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
  const { root } = body;
  const lead = new Node();
  lead.name = 'village halter line';
  lead.visible = false;
  scene.add(lead);
  const grip = droverLead(lead, rope.material, team.donkey, body, 'R');
  onTheMove(lead);
  if (import.meta.env.DEV) root.userData.leadHand = body.hands.R;
  root.name = 'castle carrier ' + merchant.name;
  root.visible = cargo.node.visible = false;
  scene.add(root);
  onTheMove(root);
  const right = new Vec3(), target = new Vec3();
  const goal = { x: 0, z: 0 };
  let last = -Infinity;
  return (run: Visit, dt: number, shown: boolean) => {
    const active = run?.phase === 'street' && shown;
    cargo.node.visible = !!run && (run.phase === 'prepare' || run.phase === 'street' && run.loaded);
    root.visible = active;
    lead.visible = active && !run.handler;
    if (lead.visible) rope.mesh.visible = false;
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
    // He walks on the donkey's left. Let the near elbow hang beside the ribs and
    // keep the fist just forward of the swinging knee, clear of the coat.
    body.pose(dt, t, { speed, goal: speed ? goal : null, look, left: null,
      right: handler ? null : right.set(-0.32, 1.115, 0.28), gripped: !handler,
      lean: check ? 0.24 : 0.045, turn: check ? -0.14 : 0, nod: check ? 0.09 * Math.sin(3 * t) : 0 });
    if (!handler) grip(t, 0, 0);
    else if (body.hands.R.holds) poseHand(body.hands.R, 0.45, 0.1);
    return root.position;
  };
}
