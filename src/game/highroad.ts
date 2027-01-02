// World offsets only. The active simulation uses the local coordinates of
// its own scenery. No doors, landings or camera resets between these areas.
import { G } from '../state';
import { betaOn } from '../core/betaFeatures';
import { hearHighroad } from '../core/sounds/highroad';
import { BANK, EAST_SILL, roadX, WAGON_END } from '../data/wagon';
import { GATE } from '../data/castlePlan';
import { VILLAGE_ARCH, atGate } from '../data/villageGrown';
import { crossRoad } from './rooms';
import { approachRoad } from './roomsAhead';

export const town = { x: VILLAGE_ARCH.x - roadX(EAST_SILL), z: VILLAGE_ARCH.z - EAST_SILL };
const ward = { x: GATE.x - roadX(WAGON_END), z: BANK - WAGON_END };
export function gateOffset(x: number, z: number) {
  const dx = x - VILLAGE_ARCH.x, dz = z - VILLAGE_ARCH.z;
  return { across: 0.6 * dx + 0.8 * dz, inside: -0.8 * dx + 0.6 * dz };
}

/** E and click-to-walk take the arch at a brisk walk. Setting off at a
 * sprint while turning towards its diagonal carried the hip 36 degrees
 * beyond vertical over the planted boot. Manual movement stays free. */
export function walkHighroad() {
  const outside = G.arena.room === 'wagon';
  const [x, z] = atGate(0, outside ? 3 : -4);
  const target = G.player.pos.clone().set(x - (outside ? town.x : 0), 0, z - (outside ? town.z : 0));
  G.player.walkAt(target, 2.15);
}

export function joinHighroad() {
  crossRoad('wagon', -town.x, -town.z);
  G.arena.beside(G.arena.groupOf('village'), -town.x, -town.z);
}

export function enterWard() {
  crossRoad('castle', ward.x, ward.z);
  G.arena.beside(G.arena.roomOf('wagon').group, ward.x, ward.z);
}

/** Both sides of a crossing stay drawn. Switch simulation a little beyond
 * the threshold each way so a foot planted on the line cannot toggle it. */
export function highroad(departure: boolean) {
  const a = G.arena;
  if (G.mode !== 'menu' || a.hallShown || !betaOn('castle')) {
    a.beside();
    return;
  }
  const { x, z } = G.player.pos;
  if (a.room === 'wagon' || a.room === 'castle') hearHighroad(a.room === 'castle', x, z);
  if (!a.room) {
    const { across, inside } = gateOffset(x, z);
    // Keep the forest in the meadow cut even from distant village cameras.
    // Toggling this at a radius made the whole tree line pop at once.
    if (approachRoad('wagon')) {
      a.beside(a.roomOf('wagon').group, town.x, town.z);
      if (!departure && Math.abs(across) < 2.54 && inside < -0.06) joinHighroad();
    } else a.beside();
  } else if (a.room === 'wagon') {
    const ready = approachRoad('castle');
    if (z >= (EAST_SILL + WAGON_END) / 2) {
      a.beside(a.groupOf('village'), -town.x, -town.z);
      const gate = gateOffset(x + town.x, z + town.z);
      if (!departure && gate.inside > 0.12 && Math.abs(gate.across) < 2.55) {
        crossRoad(null, town.x, town.z);
        a.beside(a.roomOf('wagon').group, town.x, town.z);
      }
    } else if (ready) {
      a.beside(a.roomOf('castle').group, -ward.x, -ward.z);
    } else a.beside();
  } else if (a.room === 'castle' && approachRoad('wagon')) {
    a.beside(a.roomOf('wagon').group, ward.x, ward.z);
    if (z > BANK + 0.25 && Math.abs(x - GATE.x) < 2) {
      crossRoad('wagon', -ward.x, -ward.z);
      a.beside(a.roomOf('castle').group, -ward.x, -ward.z);
      return 'returning';
    }
  }
}
