// What a bare fist leaves where it lands (#400), to the same bar as a weapon's blow (`fx/strikeMark.ts`): the crush's burst at
// the side of the body it met, along the way it went, its dust and sparks thrown on that way, hotter as his Frenzy rises. (It
// was twelve even spokes round the foe's middle whichever way the punch went. From the owner, once the weapons had theirs: "we
// still need to uplift the effects to the same level as armed".)
import { G } from '../state';
import { Vec3 } from '../engine/api/index.ts';
import { FRENZY } from '../data/balance';
import { tunable } from '../core/tuning';
import { strikeMark } from '../fx/strikeMark';
import type { Enemy } from '../entities/enemy';
import type { Player } from '../entities/player';
import { knockDown } from './powerStrike';
import { crackDecal } from '../fx/effects';
import { groundStruck } from '../fx/strikeMark';
import { flash } from '../fx/lights';

/** how big a plain punch's burst is (a one-handed cut's 1), what each stack of Frenzy adds, and the most it comes to */
const FIST = tunable('fistMark', { size: 0.82, stack: 0.02, most: 2, high: 1.4 });

/** The colour of what flies off a blow at `frenzy` stacks: warm, hotter, then embers. */
export function heatOf(frenzy: number): number {
  return frenzy >= FRENZY.cap ? 0xff5a2a : frenzy >= FRENZY.slam ? 0xffa060 : 0xffcf98;
}

/** Where a fist lands on `foe`: `power` a plain punch's 1, `aside` how far across it goes rather than straight in (a hook's or
 *  a flurry's, to his left positive), `rise` how far up it goes (down, less than nothing), `heat` the Frenzy it was thrown with. */
export function fistMark(player: Player, foe: Enemy, heat: number, power = 1, aside = 0, rise = 0.12): void {
  const x = foe.pos.x - player.pos.x, z = foe.pos.z - player.pos.z, far = Math.hypot(x, z);
  const ahead = far > 0.05 ? { x: x / far, z: z / far } : { x: Math.sin(player.facing), z: Math.cos(player.facing) };
  const way = new Vec3(ahead.x + ahead.z * aside, rise, ahead.z - ahead.x * aside).normalize();
  const at = new Vec3(foe.pos.x - ahead.x * foe.radius * 0.8, foe.worldY + Math.min(FIST.high, foe.height * 0.62), foe.pos.z - ahead.z * foe.radius * 0.8);
  const size = Math.min(FIST.most, FIST.size * power * (1 + FIST.stack * heat));
  rocked(foe, way, power);
  strikeMark({ form: 'crush', at, way, colour: heatOf(heat), size, dust: 0, on: foe.model.joints?.chest ?? foe.obj });
}

/** how far a foe's body gives under a fist (a weapon's cut 1): the least, and more by the blow's power; the contact held (s) */
const GIVES = tunable('fistGives', { least: 1, power: 0.45, hold: 0.03, high: 0.75, down: 0.45, folds: 0.5 });

/** The body of the one he hit gives the way the fist went, its head and shoulders first, as under a weapon (`Enemy.reel`): round
 *  with a hook, back from a straight, down under an overhand. (None did: they flashed and went on standing.) */
export function rocked(foe: Enemy, way: Vec3, power: number): void {
  if (!foe.alive || foe.invulnerable || foe.meter || foe.standIn || foe.boss || foe.def.dummy) return;
  const flat = Math.hypot(way.x, way.z);
  if (flat < 1e-3) return;
  // (from above, less: folded as far as it was thrown back, its head went down past his hip)
  const down = way.y < -GIVES.down, weight = (GIVES.least + GIVES.power * power) * (down ? GIVES.folds : 1);
  foe.reel(weight, { x: way.x / flat, z: way.z / flat },
    { at: G.time, hold: GIVES.hold, down, height: GIVES.high, rise: way.y }, null);
}

/** A heavy blow of his bare hands knocks the foe off its feet, as a Power Strike's does, out from him to the side it stood on: whether it went down
 *  (from an adversarial review: they burst over foes who went on standing, where a weapon's threw them down). */
export function fistFells(player: Player, foe: Enemy, way: { x: number; z: number }): boolean {
  if (!foe.alive || foe.boss) return false;
  const x = foe.pos.x - player.pos.x, z = foe.pos.z - player.pos.z, far = Math.hypot(x, z) || 1;
  const out = { x: way.x + x / far, z: way.z + z / far }, long = Math.hypot(out.x, out.z);
  return knockDown(player, foe, long > 0.1 ? { x: out.x / long, z: out.z / long } : way);
}

/** a punch charged to the full: how far ahead of him the ground breaks (m), under the one he hit, and how wide (m) */
const DRIVEN = tunable('fistDriven', { ahead: 1.2, cracks: 2.2, dust: 0.5 });

/** The ground under a fully charged punch, broken where the one it hit was driven into it, and the light of it. (A lane burnt on
 *  past him, as a thrust's: seen from behind, straight away from the eye, it stood up between the two of them as a flame.) */
export function fistDriven(player: Player, way: { x: number; z: number }): void {
  const at = { x: player.pos.x + way.x * DRIVEN.ahead, y: 0, z: player.pos.z + way.z * DRIVEN.ahead };
  crackDecal(at, { size: DRIVEN.cracks, color: 0xffb060, intensity: player.eyes ? 0.8 : 1.3, life: 1.6 });
  groundStruck(at.x, at.z, DRIVEN.dust);
  flash({ color: 0xffc070, intensity: player.eyes ? 3 : 11, distance: 7, life: 0.3, pos: { x: at.x, y: 1.3, z: at.z } });
}
