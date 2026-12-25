// One visitor at a time on each hero's shoulder. Keep the actual tenant (including its animated eyes and bill)
// and put its cage pose back before the worker supplies the next frame.
// A party in one Homestead sees one bird: who called it is told to all of them, and each shows
// it on that hero's shoulder (net/placeLife.ts).
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { birds, type Pavilion } from '../data/joinery';
import { HOUSE_OBJECTS, sameScene } from '../../data/houses';
import type { VillageObject } from '../../data/village';
import { placeLife } from '../../net/placeLife';
import type { Player } from '../../entities/player';
import { G } from '../../state';
import { heroesHere, idHere } from '../../world/heroesHere';
import { furnitureNode } from '../world/furniture';
import { doveCalls, DOVE_CLIPS } from '../../core/sounds/dove';
import { villageUse } from '../../game/villageUses';
import { releaseLights } from './lanternFlight';

declare module '../../data/village' {
  interface VillageUses { flight: true }
}

const ease = (n: number) => {
  const t = Math.max(0, Math.min(1, n));
  return t * t * (3 - 2 * t);
};
const turn = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const axisX = new Vec3(1, 0, 0), axisZ = new Vec3(0, 0, 1);
const up = new Vec3(0, 1, 0), target = new Quat(), direction = new Quat();
const point = new Vec3(), door = new Vec3(), seat = new Vec3();
const pace = { aviary: 5, blueTit: 9, barnOwl: 3, macaw: 4 };
/** the birds out now, by whose shoulder they're on or going to */
const rides = new Map<string, ReturnType<typeof call>>();
let lights: ReturnType<typeof releaseLights> | undefined;

function call(id: Pavilion, object: VillageObject, who: string, hero: Player) {
  const owner = furnitureNode(id), j = hero.model.joints!, own = hero === G.player;
  const owl = id === 'barnOwl', dove = id === 'aviary', tiny = id === 'blueTit';
  const feet = owner.getObjectByName(dove ? 'Dove feet' : 'Perched feet')!;
  // Height above the left shoulder joint and drop per metre across it. The
  // warrior's raised fur forms a flatter support than the fitted sleeves.
  const fur = hero.cls.id === 'warrior', mantle = hero.cls.id === 'mage';
  const height = fur ? (tiny ? .08 : .072) : mantle ? (tiny ? .037 : .041) : .0355;
  const slope = fur ? 0 : mantle ? .27 : .30;
  const ankles = ['Inner foot', 'Outer foot'].map(name => {
    const foot = feet.getObjectByName(name)!;
    return { foot, shin: foot.getObjectByName('Shin')!, width: foot.position.z,
      front: foot.getObjectByName('Fore toes')!, back: foot.getObjectByName('Hind toes')! };
  });
  function grip(open: number, landed: number) {
    for (const { foot, shin, front, back, width } of ankles) {
      // The shoulder falls away from the neck. Offset the ankles independently
      // so the breast stays upright even when the outside leg reaches lower.
      foot.position.y = -width * slope * landed;
      foot.rotation.x = (slope + (width > 0 ? .07 : -.06)) * landed;
      shin.rotation.x = -foot.rotation.x;
      shin.scale.y = 1 - foot.position.y / .052;
      front.rotation.z = -1.24 * open;
      back.rotation.z = 1.26 * open;
    }
  }
  const head = owner.getObjectByName(dove ? 'Dove head' : 'Bird head')!;
  const body = head.parent!, perch = feet.parent!;
  const wings = [owner.getObjectByName(dove ? 'Dove wing' : 'Near wing')!, owner.getObjectByName('Far wing')!];
  const frame = new Node();
  owner.parent!.add(frame);
  frame.add(feet);
  const joints = [feet, body, head, ...wings].map(node => ({
    node, position: node.position.clone(), rotation: node.quaternion.clone(),
  }));
  function restore() {
    for (const { node, position, rotation } of joints) {
      node.position.copy(position);
      node.quaternion.copy(rotation);
    }
  }
  const start = owner.position.clone(), yaw = owner.rotation.y;
  const duration = tiny ? 1.26 : owl ? 1.86 : 1.61;
  const original = object.verb;
  if (own) object.verb = 'Send bird home';
  void DOVE_CLIPS.flutter.want();
  let clock = 0, returning = false;
  const home = () => {
    if (returning) return;
    returning = true;
    clock = 0;
  };
  function finish() {
    restore();
    grip(0, 0);
    perch.add(feet);
    frame.removeFromParent();
    if (own) object.verb = original;
    rides.delete(who);
    placeLife.beat(FLIGHTS);
  }
  const gone = () => !!owner.userData.stored || !owner.position.equals(start) || owner.rotation.y !== yaw
    || !owner.children.length || hero.model.joints !== j || !inside()
    || !heroesHere().some((one) => one.id === who && one.player === hero);
  /** `dt` s gone by with nothing drawn. */
  function live(dt: number) {
    clock += dt;
    if (returning && clock >= duration) finish();
  }
  function step(dt: number) {
    for (const joint of joints) {
      joint.position.copy(joint.node.position);
      joint.rotation.copy(joint.node.quaternion);
    }
    if (gone()) return finish();
    if (placeLife.leads && !returning && hero.sitting.pose?.recline && clock >= duration) decide({ home: who });
    clock += dt;
    const t = Math.min(clock / duration, 1);
    if (returning && t === 1) return finish();
    const soundAt = duration * (returning ? .13 : .29);
    if (clock >= soundAt && clock - dt < soundAt) doveCalls.flutter(owl ? .24 : tiny ? .32 : .51);
    // u is distance along the same route in either direction. A tucked hop
    // clears the narrow arch before the first downstroke.
    const u = returning ? 1 - t : t;
    const leave = ease(u / .32), air = ease((u - .26) / .69);
    const bank = Math.sin(air * Math.PI);
    const spread = ease((u - .29) / .13) * (1 - ease((u - .7) / .18));
    const flap = Math.sin(2 * Math.PI * pace[id] * clock);
    const pose = ease(u / .18);
    const lift = ease((u - .08) / .26);
    const perchY = owl ? .02 : tiny ? .012 : dove ? .015 : .018;
    const landed = ease((u - .72) / .19);
    grip(.44 * ease((u - .07) / .18) + .56 * ease((u - .62) / .23), landed);
    const shoulder = j.shoulderL;
    // Keep the toes on top of the sleeve, independent of the arm's swing.
    seat.copy(shoulder.userData.rest).lerp(shoulder.position, .25);
    seat.x -= .016;
    seat.y += height;
    shoulder.parent!.localToWorld(seat);
    perch.getWorldPosition(point);
    perch.localToWorld(door.set(0, -.039, tiny ? .4 : .49));
    point.lerp(door, leave).lerp(seat, air);
    point.y += .036 * Math.sin(Math.PI * leave) + (tiny ? .29 : .267) * bank + spread * .014 * flap;
    point.x += bank * Math.cos(yaw) * (returning ? -.43 : -.38);
    point.z -= bank * Math.sin(yaw) * (returning ? -.43 : -.38);
    frame.position.copy(frame.parent!.worldToLocal(point));
    const bearing = Math.atan2(seat.x - door.x, seat.z - door.z) - .34 * bank;
    const approach = turn(yaw, bearing, ease((u - .25) / .33));
    const facing = turn(approach + (returning ? Math.PI * ease((u - .085) / .18) : 0),
      hero.model.root.rotation.y + .14, ease((u - .62) / .33));
    frame.quaternion.copy(frame.parent!.getWorldQuaternion(target)).invert()
      .multiply(perch.getWorldQuaternion(target).slerp(direction.setFromAxisAngle(up, facing), pose));
    // Follow the chest's roll and yaw at contact, not the swinging upper arm.
    if (landed) {
      shoulder.parent!.getWorldQuaternion(target);
      target.multiply(direction.setFromAxisAngle(up, .08));
      frame.quaternion.slerp(frame.parent!.getWorldQuaternion(direction).invert().multiply(target), landed);
    }
    feet.position.lerp(point.set(0, perchY * (1 - .77 * landed), 0), pose);
    feet.quaternion.slerp(target.setFromAxisAngle(up, owl ? 0 : Math.PI / 2), pose);
    const press = .017 * Math.sin(leave * Math.PI) + .012 * Math.sin(ease((u - .87) / .13) * Math.PI);
    body.position.y -= press;
    // Level the breast in flight, flare to brake and let the head track independently.
    const tilt = spread * ((owl || id === 'macaw' ? .49 : .22) + .075 * flap) + .12 * (1 - lift);
    body.rotation.set(owl ? .06 + tilt : 0, 0, owl ? 0 : -.085 + tilt);
    body.quaternion.slerp(joints[1].rotation, 1 - pose);
    head.quaternion.slerp(target.setFromAxisAngle(owl ? axisX : axisZ, -tilt * .73), spread * .93);
    for (let i = 0; i < wings.length; i++) {
      const wing = wings[i];
      if (owl) wing.rotation.set(.22 * spread, 0, (i ? -1 : 1) * (.045 + spread * (1.49 + .77 * flap)));
      else {
        wing.rotation.order = 'YZX';
        const folded = id === 'macaw' ? -.76 : -.14;
        wing.rotation.set(-1.36 * spread, -1.29 * spread, folded + spread * (.13 + .84 * flap - folded));
      }
      wing.quaternion.slerp(joints[i + 3].rotation, 1 - pose);
    }
  }
  return {
    id, home, restore, step, live, finish,
    get busy() { return returning || clock < duration; },
    /** as it is now, for one who comes in later; and put so */
    get at(): Flight { return [who, id, Math.round(clock * 100) / 100, returning]; },
    as(t: number, back: boolean) { clock = t; returning = back; },
  };
}

function inside() {
  return G.mode === 'menu' && sameScene(G.arena.room, 'home') && G.player.obj.visible;
}

/** What flies in the Homestead, as its lead says it (net/placeLife.ts): a bird called to a hero, one sent home from
 *  him, the fireflies let out or called in. */
const FLIGHTS = 'flights';
type Flight = [who: string, bird: Pavilion, clock: number, returning: boolean];
type Cue = { call: Pavilion; to: string } | { home: string } | { lights: boolean };
interface Flying { birds: Flight[]; lights: readonly [number, number] | null }

/** Decided by the lead: done here and told to the rest. */
function decide(cue: Cue): void {
  placeLife.cue(FLIGHTS, cue);
  play(cue);
}

function play(cue: Cue): void {
  if ('lights' in cue) {
    if (!cue.lights) lights?.recall();
    else if (!lights) letOut();
  } else if ('home' in cue) rides.get(cue.home)?.home();
  else fly(cue.call, cue.to);
}

const objectOf = (id: string) => HOUSE_OBJECTS.find((o) => o.id === id);

function letOut(since?: number, until?: number): void {
  const lantern = furnitureNode('lantern');
  if (lantern.getObjectByName('Lantern hinge')) lights = releaseLights(lantern, objectOf('lantern')!, since, until);
}

function fly(id: Pavilion, who: string) {
  const hero = heroesHere().find((one) => one.id === who)?.player, object = objectOf(id);
  if (!hero?.model.joints || !object || !furnitureNode(id).children.length) return undefined;
  rides.get(who)?.finish();
  const ride = call(id, object, who, hero);
  rides.set(who, ride);
  return ride;
}

/** What a hero asks for: the bird he's by called to him or sent home, or the lights. */
function asked(who: string, what: unknown): void {
  const { bird, lantern } = what as { bird?: Pavilion; lantern?: true };
  if (lantern) { decide({ lights: !lights }); return; }
  if (!bird) return;
  const mine = rides.get(who);
  if (mine) { if (!mine.busy) decide({ home: who }); return; }
  if (![...rides.values()].some((ride) => ride.id === bird)) decide({ call: bird, to: who });
}

const flying = (): Flying => ({ birds: [...rides.values()].map((ride) => ride.at), lights: lights?.at ?? null });
function land(): void {
  for (const ride of [...rides.values()]) ride.finish();
  lights?.stop();
  lights = undefined;
}

placeLife.lives('home', FLIGHTS, {
  arrive: land,
  whole: flying,
  take(whole) {
    const { birds, lights: out } = whole as Flying;
    land();
    for (const [who, id, clock, returning] of birds) fly(id, who)?.as(clock, returning);
    if (out) letOut(...out);
  },
  live(dt) {
    for (const ride of [...rides.values()]) ride.live(dt);
    lights?.live(dt);
  },
  cue: (what) => play(what as Cue),
  said: (who, what) => asked(idHere(who), what),
  agrees(mine, theirs) {
    const said = ({ birds, lights: out }: Flying) => JSON.stringify([birds.map(([who, id, , back]) => [who, id, back]).sort(), !!out]);
    return said(mine as Flying) === said(theirs as Flying);
  },
});

villageUse('flight', {
  use(o) {
    if (!inside() || o.away?.()) return;
    if (o.id === 'lantern') placeLife.tell(FLIGHTS, { lantern: true });
    else if (birds.some(id => id === o.id) && G.player.model.joints) placeLife.tell(FLIGHTS, { bird: o.id });
  },
  shows: () => false,
});

export function beforeFlights() {
  for (const ride of rides.values()) ride.restore();
}

/** The flights as they are this frame (a step not drawn is lived by `placeLife.step`). */
export function updateFlights() {
  const dt = placeLife.lived;
  for (const ride of [...rides.values()]) ride.step(dt);
  if (!lights) return;
  lights.live(dt);
  if (lights.step(inside())) { lights = undefined; placeLife.beat(FLIGHTS); }
}
