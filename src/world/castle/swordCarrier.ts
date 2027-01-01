// Built only as Athol's run approaches. His castle portrait, livery and gait
// are the same ones the gate watch sees on the other side of the arch.
import { Node, Vec3 } from '../../engine/api/index.ts';
import { poseHand } from '../../entities/models/hands';
import { readySticks } from '../../entities/models/stickGrip';
import { onTheMove } from '../behindWalls';
import { CART } from '../donkeyCart';
import { groundHeight } from '../ground';
import type { SwordPickup } from '../swordPickup';
import { armourySample } from './armouryFreight';
import { GOODS } from './dayBook';
import { folkSteps } from './folk';
import { droverLead, LEAD_RADIUS } from './freightDriver';
import { merchantLooks } from './freightMerchant';
import { merchantFor } from './freightOrigins';
import { freightMats } from './mats';
import { SUPPLY_POST } from './outfit';
import { freight } from './porterCargo';
import type { swordRun } from './swordRun';
import { atTail } from './unload';

type Visit = ReturnType<typeof swordRun>;

export function* carrierSteps(scene: Node, pickup: SwordPickup, index: number) {
  const { team, rope } = pickup;
  const body = yield* folkSteps('stablehand', undefined, SUPPLY_POST);
  yield* readySticks(body.hands.R, [LEAD_RADIUS / body.root.scale.x]);
  const merchant = merchantFor(index);
  const dress = yield* merchantLooks(body, team.donkey, merchant);
  dress(merchant);
  // The porters receive this very load. Only Odo's shop order travels in an open crate.
  const cargo = new Node(), materials = freightMats();
  cargo.name = 'armoury swords';
  for (const item of GOODS) {
    const parcel = freight(cargo, materials, item);
    const { x, z } = atTail(item, 0);
    // The village cart has a flat bed, without Highwarden's inclined unloading rollers.
    parcel.root.position.set(-x, CART.floor, -z);
    if (item === 'chest') {
      parcel.root.rotation.y = Math.PI;
      // Unlike the roller bed, the village cart has a closed tailboard behind the latch.
      parcel.root.position.z = CART.tail + CART.thick + 0.23;
      armourySample(parcel.root, materials, 'Swords');
    }
    parcel.seal?.(false);
    yield;
  }
  team.cart.body.add(cargo);
  const { root } = body;
  const lead = new Node();
  lead.name = 'village halter line';
  lead.visible = false;
  scene.add(lead);
  const grip = droverLead(lead, rope.material, team.donkey, body, 'R');
  onTheMove(lead);
  if (import.meta.env.DEV) root.userData.leadHand = body.hands.R;
  root.name = 'castle carrier ' + merchant.name;
  root.visible = cargo.visible = false;
  scene.add(root);
  onTheMove(root);
  const right = new Vec3(), ring = new Vec3(), target = new Vec3();
  const goal = { x: 0, z: 0 };
  let last = -Infinity;
  return (run: Visit, dt: number, shown: boolean) => {
    const active = run?.phase === 'street' && shown;
    cargo.visible = !!run && (run.phase === 'prepare' || run.phase === 'street' && run.loaded);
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
    // The man ahead of the axle travels a wider arc. Keep facing the lane
    // when taking short backward steps to park.
    const yaw = handler?.yaw ?? (team.speed > 0.04 && goal.x ** 2 + goal.z ** 2 > 0.001
      ? Math.atan2(goal.x, goal.z) : team.yaw);
    root.rotation.y += Math.atan2(Math.sin(yaw - root.rotation.y), Math.cos(yaw - root.rotation.y))
      * (fresh ? 1 : 1 - Math.exp(-8 * dt));
    if (fresh) body.gait.place();
    const speed = Math.min(1.7, Math.hypot(goal.x, goal.z));
    const look = check ? team.spot(0, team.cart.bed.z, target).setY(1) : null;
    // He walks on the donkey's left. Let the near elbow hang beside the ribs and
    // keep the fist just forward of the swinging knee, clear of the coat.
    if (!handler) {
      // Follow the halter through the bend. His feet turn before the cart,
      // so a wrist locked to his chest pulls the slack through his fingers.
      team.donkey.bone('head').localToWorld(ring.copy(team.donkey.lead)).sub(root.position);
      const c = Math.cos(root.rotation.y), s = Math.sin(root.rotation.y);
      const side = c * ring.x - s * ring.z, ahead = s * ring.x + c * ring.z;
      right.set(-0.32, 1.115, 0.28);
      const dx = side - right.x, dz = ahead - right.z, span = Math.hypot(dx, dz);
      const reach = Math.min(0.23, Math.max(0, (span - 0.58) * 0.58)) / Math.max(0.58, span);
      right.x += dx * reach;
      right.z += dz * reach;
    }
    body.pose(dt, t, { speed, goal: speed ? goal : null, look, left: null,
      right: handler ? null : right, gripped: !handler,
      lean: check ? 0.24 : 0.045, turn: check ? -0.14 : 0, nod: check ? 0.09 * Math.sin(3 * t) : 0 });
    if (!handler) grip(t, 0, 0);
    else if (body.hands.R.holds) poseHand(body.hands.R, 0.45, 0.1);
    return root.position;
  };
}
