// The valve and pickup use a fixed stance. From there the hero can walk with
// the cup until drinking, without taking the camera or using the tavern ledger.
import { spendPress, wasPressed } from '../../core/input';
import { sfx } from '../../core/audio';
import { drinkChoice } from '../../game/drinkChoice';
import { Color, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { sameScene } from '../../data/houses';
import { particles } from '../../fx/particles';
import type { Player } from '../../entities/player';
import { G } from '../../state';
import { furnitureNode } from '../world/furniture';
import { freeHands, graspHandle, type HandAction } from '../../game/handAction';
import { villageUse } from '../../game/villageUses';

declare module '../../data/village' {
  interface VillageUses { still: true }
}

interface Draw extends HandAction {
  hero: Player;
  root: Node;
  handle: Node;
  valve: Node;
  cap: Node;
  stream: Node;
  needle: Node;
  cup: Node;
  vessel: Node;
  mouth: Node;
  sip: number;
  stand: Vec3;
  facing: number;
  turn: number;
  t: number;
  waiting: number;
  mist: number;
}
let action: Draw | null = null;
const liftAt = 3.31, carriedAt = 4.19, finishAt = 2.47;
const resting = new Vec3(.008, .785, .209);
const ease = (x: number) => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};
// Only the valve and pickup need planted feet. Walking and looking stay live with the cup.
export const drawingCup = () => !!action && action.t >= 0 && action.t < carriedAt;
function drink() {
  if (!action || action.t < carriedAt || action.sip >= 0) return;
  action.sip = 0;
  drinkChoice.cup = null;
}

villageUse('still', {
  use(o) {
    const hero = G.player, root = furnitureNode('kettle');
    if (action || !root.visible || !hero.model.hands || !hero.model.joints || hero.idle || hero.sitting.placed) return;
    const stand = new Vec3(o.stand[0], o.floor ?? 0, o.stand[1]);
    const part = (name: string) => root.getObjectByName('still ' + name)!;
    const mouth = hero.model.root.getObjectByName('mouth');
    if (!mouth) return;
    action = { hero, root, stand, mouth, sip: -1, vessel: part('vessel'), handle: part('handle'), valve: part('valve'), cap: part('cap'),
      stream: part('stream'), needle: part('needle'), cup: part('cup'), hidden: new Set(), arms: { R: {}, L: {} },
      facing: root.rotation.y + Math.PI, turn: 0, t: -1, dt: 0, waiting: 0, mist: 0 };
    action.vessel.visible = true;
    hero.walkTo = stand;
  },
  shows: () => !!action,
});

function finish(s: Draw) {
  if (s.hero.walkTo === s.stand) s.hero.walkTo = null;
  s.valve.rotation.y = s.needle.rotation.z = 0;
  s.cap.position.y = .065;
  s.stream.visible = s.cup.visible = false;
  s.vessel.position.copy(resting);
  s.vessel.quaternion.identity();
  s.vessel.scale.setScalar(1);
  s.vessel.visible = s.sip < finishAt;
  drinkChoice.cup = null;
  for (const item of s.hidden) item.visible = true;
  action = null;
}

const at = new Vec3(), axis = new Vec3(0, 1, 0), vapor = new Color(0xfff6e2);
// (the pose's scratch, as the hourglass's: it ran 4 Quats and 5 Vec3s a frame through the whole drink)
const across = new Vec3(1, 0, 0), turnQ = new Quat(), tiltQ = new Quat(), parentQ = new Quat(), vesselQ = new Quat();
const heldV = new Vec3(), lipsV = new Vec3(), rimV = new Vec3(), handleV = new Vec3(), upV = new Vec3();
function steam(node: Node, t: number, vent: boolean) {
  const { x, y, z } = node.getWorldPosition(at);
  particles.smoke.spawn({ x, y, z, color: vapor, alpha: vent ? .39 : .25, life: vent ? 1.05 : .72,
    size: vent ? .07 : .035, sizeEnd: vent ? .43 : .18, drag: .74,
    vx: .09 * Math.cos(t * 17), vz: .08 * Math.sin(t * 13), vy: vent ? .68 : .36 });
}

export function updateStill(dt: number) {
  const s = action;
  if (!s) return;
  const { hero, root, stand } = s;
  if (G.mode !== 'menu' || !sameScene(G.arena.room, 'home') || hero !== G.player || !hero.obj.visible
    || !root.visible || G.menuOpen || hero.sitting.placed || hero.idle || root.rotation.y + Math.PI !== s.facing) return finish(s);
  if (s.t < 0) {
    s.waiting += dt;
    if (hero.walkTo !== stand || s.waiting > 6) return finish(s);
    if (Math.hypot(hero.pos.x - stand.x, hero.pos.z - stand.z) > .015) return;
    if (Math.abs(hero.obj.position.y - stand.y) > .24) return finish(s);
    hero.walkTo = null;
    hero.vel.set(0, 0, 0);
    const delta = hero.facing - s.facing;
    s.turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    s.t = 0;
  }
  s.dt = dt;
  const t = s.t += dt;
  if (t < carriedAt) hero.facing = s.facing + s.turn * (1 - ease(t / .48));
  else if (s.sip < 0) {
    drinkChoice.cup = drink;
    if (wasPressed('f')) {
      spendPress('f');
      drink();
    }
  } else {
    s.sip += dt;
    for (const gulp of [.92, 1.42]) if (s.sip >= gulp && s.sip - dt < gulp) sfx.aleGulp();
    if (s.sip >= finishAt) return finish(s);
  }
  const open = ease((t - .88) / .47) * ease((2.58 - t) / .43);
  const pressure = ease((t - .87) / .26) * ease((2.59 - t) / .52);
  s.valve.rotation.y = open * 1.32;
  s.needle.rotation.z = pressure * (1.76 + .09 * Math.sin(t * 36));
  s.cap.position.y = .065 + pressure * (.03 + .005 * Math.sin(t * 31));
  const fill = ease((t - 1.13) / 1.29) * (1 - .46 * ease((s.sip - .65) / .37) - .54 * ease((s.sip - 1.1) / .43));
  s.cup.visible = fill > 0;
  s.cup.position.y = .02 + .055 * fill;
  s.cup.scale.x = s.cup.scale.z = .74 + .26 * fill;
  const flow = ease((t - 1.01) / .18) * ease((2.54 - t) / .22);
  s.stream.visible = flow > 0;
  const length = (.958 - resting.y - s.cup.position.y) * ease((t - 1.01) / .13);
  s.stream.scale.set(flow, length, flow);
  s.stream.position.y = .958 - length / 2;
  s.mist += dt;
  while (s.mist >= .033) {
    s.mist -= .033;
    if (pressure > .25) steam(s.cap, t - s.mist, true);
    if (fill > .1 && s.sip < .4 && (t < carriedAt || t % .15 < .036)) steam(s.cup, t - s.mist, false);
  }
}

export function stillArmWeight() {
  if (action && action.t >= 0) return ease(action.t / .58) * ease((finishAt - action.sip) / .36);
}

function pose() {
  const s = action!, j = s.hero.model.joints!, t = s.t;
  freeHands(s);
  const lean = ease(t / .76) * ease((carriedAt - t) / .74);
  const watch = ease((t - 1) / .53) * ease((2.76 - t) / .58);
  const bend = ease((t - 2.53) / .57) * ease((3.93 - t) / .54);
  j.spine.rotation.x += lean * (.37 + .055 * watch) + .29 * bend;
  j.head.rotation.y *= 1 - lean;
  j.neck.rotation.y *= 1 - lean;
  j.neck.rotation.x += .26 * lean + .13 * watch - .12 * bend;
  const sip = s.sip;
  const raise = ease(sip / .69) * ease((2.1 - sip) / .48);
  const swallow = ease((sip - .63) / .26) - .63 * ease((sip - .98) / .16)
    + .85 * ease((sip - 1.15) / .25) - 1.22 * ease((sip - 1.54) / .28);
  j.neck.rotation.x -= .17 * swallow;
  j.head.rotation.x -= .13 * swallow;
  const lift = ease((t - liftAt) / (carriedAt - liftAt));
  const grip = ease((t - 2.57) / .55);
  const reach = ease((t - .14) / .66) * ease((finishAt - sip) / .38);
  const curl = (ease((t - .61) / .26) - ease((t - 2.48) / .22) + ease((t - 3) / .27))
    * ease((finishAt - sip) / .34);
  const { vessel, hero } = s;
  const facing = hero.facing;
  if (lift > 0) {
    // In the hero's frame the handle is on his right (-X). Rotate around the near
    // edge of the rim at the lips, keeping that point still through both swallows.
    const tilt = .49 * raise + .59 * swallow;
    const turn = turnQ.setFromAxisAngle(axis, facing - Math.PI)
      .multiply(tiltQ.setFromAxisAngle(across, tilt));
    const held = heldV.set(-.215, -.48, .265).applyAxisAngle(axis, facing);
    const lips = s.mouth.getWorldPosition(lipsV);
    held.add(lips);
    const rim = rimV.set(0, .087, .049).applyQuaternion(turn);
    held.lerp(lips.sub(rim), raise);
    const parent = vessel.parent!;
    vessel.position.copy(resting).lerp(parent.worldToLocal(held), lift);
    // Pull the cup out from beneath the nozzle before raising it.
    vessel.position.z += .132 * Math.sin(Math.PI * lift);
    vessel.position.y = resting.y + (vessel.position.y - resting.y) * lift;
    vessel.quaternion.copy(parent.getWorldQuaternion(parentQ)).invert().multiply(turn);
    vessel.visible = sip < 2.25;
    vessel.scale.setScalar(Math.max(.001, ease((2.25 - sip) / .22)));
  }
  if (reach) {
    const handle = vessel.localToWorld(handleV.set(.084, .049, 0));
    s.handle.getWorldPosition(at).lerp(handle, grip);
    at.y += .062 * Math.sin(Math.PI * reach) + .067 * Math.sin(Math.PI * grip);
    const up = upV.set(0, 1, 0).applyQuaternion(vessel.getWorldQuaternion(vesselQ));
    graspHandle(s, false, at, up, .016 - .006 * grip, facing, reach, curl);
  }
}

export function stillPose() {
  if (!action || action.t < 0) return;
  for (const item of action.hidden) item.visible = true;
  return pose;
}
