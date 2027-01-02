// Paid parcels only. Walking the route must never be a prerequisite for
// receiving an order. The normal shop clock and doorstep still own pickup.
import { G } from '../state';
import { courierDoor, donkeySounds, parcelLands } from '../core/sounds/highroad';
import { Node } from '../engine/api/index.ts';
import { sameScene } from '../data/houses';
import { builtInSlices } from '../entities/models/steps';
import { saveSlot } from '../loot/saveSlots';
import { freeParcelOffset } from '../furniture/world/deliveryCases';
import { visiting } from './home';
import { finishHomeOrder, nextHomeOrder, type HomeOrder } from './homeOrders';
import { shopNow } from './shopClock';

async function loadTeam() {
  const [{ homeCourierModels }, trip] = await Promise.all([
    import('../world/homeCourierModels'), import('../world/homeCourierTrip'),
  ]);
  const team = new Node();
  team.name = 'Odo courier';
  const models = await builtInSlices(homeCourierModels(team),
    () => new Promise<void>(resolve => setTimeout(resolve, 8)), 2);
  return { ...models, team, ...trip };
}

type Team = Awaited<ReturnType<typeof loadTeam>>;
let building: Promise<Team> | undefined, team: Team | undefined;
let failed = '', active: HomeOrder | null = null, last = -1;
const nextTrip = new Map<number, number>();
const hinges = new WeakMap<Node, Node>();
const hooves = donkeySounds(null);
let swing = 0, wasInside = false;
let spot: number | undefined;
let opened: Node | undefined;

export function prepareCourier() {
  return building ??= loadTeam().then(ready => team = ready);
}

function door(entrance?: Node, angle = 0) {
  if (opened && (!angle || !entrance || hinges.get(entrance) !== opened)) {
    opened.rotation.y = 0;
    opened.updateMatrix();
    opened = undefined;
  }
  if (!angle || !entrance) return;
  const hinge = hinges.get(entrance) ?? entrance.getObjectByName('Homestead hinge');
  if (!hinge) return;
  hinges.set(entrance, hinge);
  hinge.rotation.y = angle * 1.51;
  hinge.updateMatrix();
  opened = hinge;
}

function hide() {
  team?.team.removeFromParent();
  door();
  last = -1;
}

export function parcelAtHome(): Node | undefined {
  if (!active || !team || !wasInside || active.slot !== saveSlot() || visiting) return;
  const age = shopNow() - active.at;
  if (age < 0 || age > 1400 || last < team.courierTimes.landed) return;
  return team.box;
}

export function updateHomeCourier(dt: number) {
  if (!G.arena || !G.profile || G.mode !== 'menu' || visiting || G.arena.hallShown) {
    if (last >= 0) hide();
    return;
  }
  const now = shopNow();
  if (active && active.slot !== saveSlot()) {
    hide();
    active = null;
  }
  // Before departure a later purchase of a curio may overtake furniture.
  const order = active ?? nextHomeOrder();
  if (!order || failed === order.key) return;
  if (order.at - now > 65000) {
    if (active) hide();
    active = null;
    return;
  }
  // If two departures overlap, Odo packs them together. Keep each receipt's
  // own pickup time. Never start the next trip halfway down the road.
  if (!active && order.at < (nextTrip.get(order.slot) ?? 0)) return;
  if (!team) {
    if (!building) void prepareCourier().catch(err => {
      // A failed lazy asset must not break the village loop or block pickup.
      failed = order.key;
      building = undefined;
      console.warn('Could not prepare the Homestead courier', err);
    });
    return;
  }
  const { courierTimes: times, courierFrame, worker, donkey, box } = team;
  const elapsed = times.landed + 1.06 + (now - order.at) / 1000;
  if (elapsed < 0 || elapsed >= times.end) {
    if (active) hide();
    active = null;
    return;
  }
  if (!active) {
    spot = undefined;
    active = order;
    nextTrip.set(order.slot, order.at + Math.ceil(times.end * 1000));
  }
  if (elapsed >= times.landed && last < times.landed) finishHomeOrder(order);
  const indoors = sameScene(G.arena.room, 'records');
  if (!indoors && G.arena.room !== null && G.arena.room !== 'wagon') {
    if (last >= 0) hide();
    return;
  }
  if (indoors && elapsed >= times.through && spot === undefined) spot = freeParcelOffset;
  const frame = courierFrame(elapsed, indoors, spot);
  const village = G.arena.groupOf('village');
  const entrance = indoors ? G.arena.roomOf('home').group : village;
  const continuous = last >= 0 && elapsed >= last && elapsed - last < .24 && wasInside === indoors;
  if (continuous) {
    if (indoors && last < times.landed && elapsed >= times.landed) parcelLands();
    if ((swing < .05 && frame.swing >= .05) || (swing > .77 && frame.swing <= .77)) {
      courierDoor(indoors ? 0 : -15.87, indoors ? 11.4 : -.62, frame.swing > swing);
    }
  }
  swing = frame.swing;
  wasInside = indoors;
  door(entrance, swing);
  const parent = indoors ? G.scene : village;
  if (team.team.parent !== parent) parent.add(team.team);
  worker.visible = frame.here;
  donkey.visible = !indoors;
  box.visible = indoors ? elapsed >= times.through && now < order.at : frame.here && elapsed < times.leave;
  team.team.visible = worker.visible || donkey.visible || box.visible;
  if (team.team.visible) {
    team.update(continuous ? Math.min(.10, dt) : 0, { ...frame, kind: order.kind });
    if (donkey.visible) hooves(team.legs, frame.donkey, !continuous);
  }
  last = elapsed;
}
