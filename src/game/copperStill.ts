// One short performance in the player's current view. The grip, vent and cup
// all belong to the movable still, including on the loft.
import { Color, Vec3, type Node } from '../engine/api/index.ts';
import { sameScene } from '../data/houses';
import { particles } from '../fx/particles';
import { G } from '../state';
import { furnitureNode } from '../world/furniture';
import { freeHands, graspHandle, type HandAction } from './handAction';
import { villageUse } from './villageUses';

declare module '../data/village' {
  interface VillageUses { still: true }
}

interface Draw extends HandAction {
  root: Node;
  handle: Node;
  valve: Node;
  cap: Node;
  stream: Node;
  needle: Node;
  cup: Node;
  stand: Vec3;
  facing: number;
  turn: number;
  t: number;
  waiting: number;
  mist: number;
}
let action: Draw | null = null;
const duration = 3.35;
const ease = (x: number) => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};
export const drawingCup = () => !!action && action.t >= 0;

villageUse('still', {
  use(o) {
    const hero = G.player, root = furnitureNode('kettle');
    if (action || !root.visible || !hero.model.hands || !hero.model.joints || hero.idle || hero.sitting.placed) return;
    const stand = new Vec3(o.stand[0], o.floor ?? 0, o.stand[1]);
    const part = (name: string) => root.getObjectByName('still ' + name)!;
    action = { hero, root, stand, handle: part('handle'), valve: part('valve'), cap: part('cap'),
      stream: part('stream'), needle: part('needle'), cup: part('cup'), hidden: new Set(), arms: { R: {}, L: {} },
      facing: root.rotation.y + Math.PI, turn: 0, t: -1, dt: 0, waiting: 0, mist: 0 };
    hero.walkTo = stand;
  },
  shows: () => !!action,
});

function finish(s: Draw) {
  if (s.hero.walkTo === s.stand) s.hero.walkTo = null;
  s.valve.rotation.y = s.needle.rotation.z = 0;
  s.cap.position.y = .065;
  s.stream.visible = s.cup.visible = false;
  for (const item of s.hidden) item.visible = true;
  action = null;
}

const at = new Vec3(), axis = new Vec3(0, 1, 0), vapor = new Color(0xfff6e2);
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
    || !root.visible || G.menuOpen || root.rotation.y + Math.PI !== s.facing) return finish(s);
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
  if (t >= duration) return finish(s);
  hero.facing = s.facing + s.turn * (1 - ease(t / .48));
  const open = ease((t - .88) / .47) * ease((2.58 - t) / .43);
  const pressure = ease((t - .87) / .26) * ease((2.59 - t) / .52);
  s.valve.rotation.y = open * 1.32;
  s.needle.rotation.z = pressure * (1.76 + .09 * Math.sin(t * 36));
  s.cap.position.y = .065 + pressure * (.03 + .005 * Math.sin(t * 31));
  const fill = ease((t - 1.13) / 1.29) * ease((duration - t) / .42);
  s.cup.visible = fill > 0;
  s.cup.position.y = .805 + .055 * fill;
  s.cup.scale.x = s.cup.scale.z = .74 + .26 * fill;
  const flow = ease((t - 1.01) / .18) * ease((2.54 - t) / .22);
  s.stream.visible = flow > 0;
  const length = (.958 - s.cup.position.y) * ease((t - 1.01) / .13);
  s.stream.scale.set(flow, length, flow);
  s.stream.position.y = .958 - length / 2;
  s.mist += dt;
  while (s.mist >= .033) {
    s.mist -= .033;
    if (pressure > .25) steam(s.cap, t - s.mist, true);
    if (fill > .1) steam(s.cup, t - s.mist, false);
  }
}

export function stillArmWeight() {
  if (action && action.t >= 0) return ease(action.t / .58) * ease((duration - action.t) / .58);
}

function pose() {
  const s = action!, j = s.hero.model.joints!, t = s.t;
  freeHands(s);
  const lean = ease(t / .76) * ease((duration - t) / .68);
  const watch = ease((t - 1) / .53) * ease((2.76 - t) / .58);
  j.spine.rotation.x += lean * (.37 + .055 * watch);
  j.head.rotation.y *= 1 - lean;
  j.neck.rotation.y *= 1 - lean;
  j.neck.rotation.x += .26 * lean + .13 * watch;
  const reach = ease((t - .14) / .66) * ease((3.26 - t) / .60);
  const curl = ease((t - .61) / .26) * ease((2.86 - t) / .25);
  if (reach) {
    s.handle.getWorldPosition(at);
    at.y += .062 * Math.sin(Math.PI * reach);
    graspHandle(s, false, at, axis, .016, s.facing, reach, curl);
  }
}

export function stillPose() {
  if (!action || action.t < 0) return;
  for (const item of action.hidden) item.visible = true;
  return pose;
}
