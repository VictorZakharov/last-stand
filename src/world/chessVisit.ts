// A visit borrows the actual villager from the room that owns him. Pause his rounds until the game ends,
// then restore the room's transform and let its own updater take over again.
import { Node, Vec3, LitMaterial } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { PLAYERS, setAway, type Venue, type Villager } from '../chess/villagers';
import { G } from '../state';
import { insideOf, outsideOf } from '../data/houses';
import { resetPose } from '../entities/models/rig';
import { FolkGait } from '../entities/models/folkGait';
import { sitPose } from '../entities/models/sit';
import { part } from './decorKit';
import { chairSeat, type Seat } from './seats';
import { chessSpot, chessTable, laySet, stepGlides } from './chessTable';
import { groundHeight } from './ground';
import { walkPath } from './walkPath';
import type { Room } from './rooms';

const furniture = new WeakMap<Room, ReturnType<typeof foldingTable>>();

/** A folding games table set up on the central rug. The library borrows its upholstered chair from the hearth. */
function foldingTable(room: Room) {
  const group = new Node();
  group.name = 'folding chess table';
  room.group.add(group);
  const wood = new LitMaterial({ color: 0x542d19, roughness: 0.64 });
  const brass = new LitMaterial({ color: 0xc99b48, metalness: 0.58, roughness: 0.36 });
  const x = 0, z = 0.45, top = 0.76;
  const disc = (r: number, y: number, h: number, at: number, trim = false) =>
    part(group, shapes.cylinder(r, r, h, 32), trim ? brass : wood, [x, y - h / 2, at]);
  disc(0.43, top, 0.055, z);
  disc(0.431, top - 0.035, 0.006, z, true);
  disc(0.11, top - 0.055, 0.12, z);
  disc(0.065, top - 0.16, 0.55, z);
  disc(0.21, 0.065, 0.065, z);
  disc(0.105, 0.13, 0.065, z);
  function seat(side: number) {
    const at = z + side * 0.72, yaw = side > 0 ? Math.PI : 0;
    const chair = side > 0 && room.id === 'library' ? hearthChair() : null;
    const meshes = chair?.meshes ?? [disc(0.225, 0.46, 0.065, at)];
    if (!chair) {
      disc(0.22, 0.41, 0.02, at, true);
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        part(group, shapes.box(0.045, 0.4, 0.045), wood, [x + a * 0.12, 0.2, at + b * 0.12]);
      }
    }
    return chairSeat({ x, z: at, r: 0.23, h: 0.46 }, yaw, 0, 0, meshes, []);
  }
  return { group, x, z, top, white: Math.PI / 2, seats: { w: seat(1), b: seat(-1) } };
}

export function hearthChair(): Seat | undefined {
  return G.arena.rooms.library.seats.find((s) => Math.abs(s.ax - 3.7) < 0.01 && Math.abs(s.az - 0.9) < 0.01);
}

function borrowChair(seat: Seat) {
  const chair = hearthChair()!.outline[0].root;
  const pos = chair.position.clone(), yaw = chair.rotation.y;
  chair.position.set(seat.ax, 0, seat.az);
  chair.rotation.y = Math.PI;
  chair.updateMatrix();
  return () => {
    chair.position.copy(pos);
    chair.rotation.y = yaw;
    chair.updateMatrix();
  };
}

type Point = { x: number; z: number };
type Leg = { room: Venue | null; from?: Point; to: Point; path?: [number, number][] };
const PACE = 1.55;

function visit(id: Villager, venue: Venue) {
  const home = PLAYERS[id].home, rooms = G.arena.rooms;
  const scholar = id === 'hollis' ? rooms.library.folk?.() : undefined;
  const player = id === 'bertram' ? rooms.tavern.keeper?.() : id === 'odo' ? rooms.merchant.odo?.() : undefined;
  const actor = scholar ?? player;
  if (!actor?.root.parent) return;
  const root = actor.root;
  const parent = root.parent!, position = root.position.clone(), rotation = root.quaternion.clone();
  const savedAct = scholar && { ...scholar.act };
  const gait = player && new FolkGait(player.joints);
  const start = root.getWorldPosition(new Vec3());
  setAway(id);
  rooms[home].group.add(root);
  root.position.set(start.x, 0, start.z);
  const legs: Leg[] = [];
  const away = venue !== home;
  if (away) {
    legs.push({ room: home, to: insideOf(home) },
      { room: null, from: outsideOf(home), to: outsideOf('tavern') });
  }
  let laid = false, seated = false, elapsed = 0, sit = 0;
  let yaw = 0, hip = 0.53;
  const hands = [1, -1].map(() => ({ at: new Vec3(), fingers: new Vec3(), palm: new Vec3(0, -1, 0) }));
  let putBack: (() => void) | undefined;
  function lay() {
    const room = rooms[venue];
    let place;
    if (venue !== 'tavern') {
      place = furniture.get(room) ?? foldingTable(room);
      furniture.set(room, place);
      place.group.visible = true;
      if (venue === 'library') putBack = borrowChair(place.seats.w);
    }
    laySet(id, place);
    const spot = chessSpot('b')!;
    yaw = spot.yaw;
    hip = spot.hip;
    const top = chessTable()!.top;
    // His reading pose otherwise turns the page through the back rank. Rest at the near edge instead.
    hands.forEach((hand, i) => {
      const side = i ? -1 : 1, c = Math.cos(yaw), s = Math.sin(yaw);
      hand.at.set(spot.x + 0.33 * s + side * 0.21 * c, top + 0.055, spot.z + 0.33 * c - side * 0.21 * s);
      hand.fingers.set(0.43 * s - side * c, 0, 0.43 * c + side * s).normalize();
    });
    legs.push({ room: venue, from: away ? insideOf(venue) : undefined, to: spot });
    laid = true;
  }
  function pose(dt: number, speed: number) {
    if (scholar) {
      Object.assign(scholar.act, { sit, walk: speed, handL: sit ? hands[0] : null, handR: sit ? hands[1] : null,
        look: null, lean: 0, grip: 0, reachL: sit, reachR: sit, pinchL: null, pinchR: null, flatL: null, flatR: null });
      scholar.update(dt, null, false);
      scholar.page.visible = false;
    } else if (player && gait) {
      const j = player.joints;
      resetPose(j);
      gait.advance(dt, speed);
      j.shoulderL.rotation.z = 0.22;
      j.shoulderR.rotation.z = -0.22;
      j.elbowL.rotation.x = j.elbowR.rotation.x = -0.28 - sit * 0.97;
      j.shoulderL.rotation.x = j.shoulderR.rotation.x = -0.3 * sit;
      j.neck.rotation.x = sit * (0.23 + 0.06 * Math.sin(elapsed * 1.4));
      j.head.rotation.y = sit * 0.11 * Math.sin(elapsed * 0.9);
      gait.cycle();
      gait.standOrWalk(!speed);
      const weight = sitPose(j, { w: sit, hip, foot: 0.28, before: 0, after: 0 }, elapsed);
      if (weight) gait.plant(dt, null, weight);
    }
    root.updateMatrixWorld(true);
  }
  function update(dt: number) {
    elapsed += dt;
    if (!laid && !legs.length && G.arena.room === venue) lay();
    if (laid && venue !== 'tavern') stepGlides(dt);
    const leg = legs[0];
    if (leg) {
      const visible = G.arena.room === leg.room;
      if (!leg.path) {
        if (leg.from) {
          (leg.room ? rooms[leg.room].group : G.scene).add(root);
          root.position.set(leg.from.x, 0, leg.from.z);
          gait?.place();
        }
        // The village route needs the outdoor collision grid, installed when the hero steps outside.
        if (!leg.room && !visible && G.arena.room === home) { root.visible = false; return; }
        leg.path = visible ? walkPath(root.position.x, root.position.z, leg.to.x, leg.to.z, 0.23) : [];
        leg.path.push([leg.to.x, leg.to.z]);
      }
      root.visible = visible;
      const [x, z] = leg.path[0], dx = x - root.position.x, dz = z - root.position.z;
      const distance = Math.hypot(dx, dz), stride = Math.min(distance, PACE * dt);
      if (distance > 0) {
        root.rotation.y = Math.atan2(dx, dz);
        root.position.x += dx * stride / distance;
        root.position.z += dz * stride / distance;
      }
      if (distance <= stride) leg.path.shift();
      if (!leg.path.length) legs.shift();
      if (visible) {
        if (leg.room === null) root.position.y = groundHeight(root.position.x, root.position.z);
        pose(dt, PACE);
      }
    } else if (laid) {
      root.visible = true;
      root.rotation.y = yaw;
      sit = Math.min(1, sit + dt * 2.5);
      pose(dt, 0);
      seated = sit === 1;
    } else root.visible = false;
  }
  function end() {
    if (laid) {
      laySet(null);
      const place = furniture.get(rooms[venue]);
      if (place) place.group.visible = false;
      putBack?.();
    }
    parent.add(root);
    root.position.copy(position);
    root.quaternion.copy(rotation);
    root.visible = true;
    if (scholar) Object.assign(scholar.act, savedAct);
    setAway(null);
  }
  return { id, venue, update, end, get seated() { return seated; }, get elapsed() { return elapsed; } };
}

let guest: ReturnType<typeof visit>;
export const visiting = () => guest;
export function invitePlayer(id: Villager, venue: Venue): void {
  if (!guest) guest = visit(id, venue);
}
export function endVisit(): void {
  guest?.end();
  guest = undefined;
}
