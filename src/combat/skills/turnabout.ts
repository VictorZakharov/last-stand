// Turnabout: one weapon, the other hand free. A step in at the foe he aims at, the free hand takes hold of it and wrenches it
// round, its back to him and its feet under it no more, open to his next blow (combat/seized.ts). (With one weapon and nothing
// in the other hand his right button did nothing at all: from the owner, "one sword and no weapon in off hand was not
// implemented I think".)
import { Vec3 } from '../../engine/api/index.ts';
import { schedule } from '../../core/timers';
import { addShake, rollView } from '../../core/renderer';
import { sfx } from '../../core/audio';
import { tunable } from '../../core/tuning';
import { TURNABOUT } from '../../data/balance';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import { wrenched } from '../../fx/wrench';
import { queryFoeRadius } from '../../world/foeGrid';
import { hitEnemy, throwOffBalance } from '../damage';
import { fistMark } from '../fistMark';
import { openBack } from '../seized';
import type { InstantSkill, Needs } from './types';

type Def = Needs<'damage' | 'range' | 'arc'>;
tunable('turnabout', TURNABOUT);

const near: Enemy[] = [];
/** The foe his hand would take, `dir` ahead of him: the one nearest that line, within `reach` m of its edge. */
function atHand(player: Player, dir: { x: number; z: number }, reach: number, arc: number): Enemy | undefined {
  let best = Infinity, taken: Enemy | undefined;
  near.length = 0;
  queryFoeRadius(player.pos.x, player.pos.z, reach, near);
  for (const foe of near) {
    const x = foe.pos.x - player.pos.x, z = foe.pos.z - player.pos.z, far = Math.hypot(x, z);
    // (a partner's stand-in is no foe: on his partner's game the hand took hold of the hero's own, standing where he does)
    if (!foe.alive || !foe.foeOf(player) || foe.spawning || foe.buried || foe.invulnerable || foe.concealed || far > reach + foe.radius) continue;
    const off = far < 0.05 ? 0 : Math.abs(Math.atan2(x * dir.z - z * dir.x, x * dir.x + z * dir.z));
    const score = off + 0.12 * far;
    if (off - Math.asin(Math.min(1, foe.radius / Math.max(far, 0.05))) < arc / 2 && score < best) { best = score; taken = foe; }
  }
  return taken;
}

/** Whether a foe can be turned by hand at all. */
const turns = (foe: Enemy): boolean => !(foe.boss || foe.hero || foe.guard || foe.standIn || foe.def.dummy || foe.frozen || foe.tossed || foe.carried);

/** His hand on it, and round it goes. */
function wrench(player: Player, def: Def): void {
  if (!player.alive || player.stunned) return;
  const dir = { x: Math.sin(player.facing), z: Math.cos(player.facing) };
  const foe = atHand(player, dir, TURNABOUT.holds, def.arc);
  if (!foe) return;
  const x = foe.pos.x - player.pos.x, z = foe.pos.z - player.pos.z;
  hitEnemy(foe, def.damage, { by: player, skill: def, tags: def.tags, type: 'physical', from: player.pos, blow: { dir: { x: dir.z, z: -dir.x }, lift: 0.1 } });
  fistMark(player, foe, 0, 0.8, 0.8);
  // (what flies off it as it goes round, not as he takes hold: before the turn, it read as a spell that stunned it)
  schedule(TURNABOUT.shows, () => { if (foe.alive) wrenched(foe, player.eyes ? 0.6 : 1); });
  sfx.punchLand(1);
  addShake(0.14);
  if (player.local) rollView(-0.03);
  if (!foe.alive || !turns(foe)) return;
  const big = (foe.def.heft ?? 1) > (player.cls.knocksUpTo ?? Infinity);
  // (till its back is square to him, always round the one way, his hand's: a big one as far as he can move it)
  // (and dragged round to his right as it turns, he turning with it: straight before him, his own back hid the hand and the pull)
  const drags = player.eyes ? 0 : TURNABOUT.drags * (big ? TURNABOUT.heavy : 1), held = Math.min(Math.hypot(x, z), foe.radius + TURNABOUT.arm) * (drags ? TURNABOUT.draws : 1), ends = Math.atan2(x, z) - drags;
  const to = { x: Math.sin(ends) * held - x, z: Math.cos(ends) * held - z }, pull = Math.hypot(to.x, to.z);
  if (player.dash && drags) player.dash.faces = ends;
  const back = ends - foe.facing, least = Math.atan2(Math.sin(back), Math.cos(back)), round = least < -1.6 ? least + 2 * Math.PI : least;
  // (and sent a step off, to where his weapon is at its best: held against him a Mace came up behind it)
  const far = Math.hypot(x, z), away = far > 0.05 ? { x: Math.sin(ends), z: Math.cos(ends) } : dir;
  const off = Math.max(0, TURNABOUT.leaves - (far - foe.radius)) * (big ? TURNABOUT.heavy : 1);
  // (turned while his hand has it, and only then sent off: sent off as it turned, it was out of his reach at once and span by itself)
  throwOffBalance(foe, pull > 0.05 ? { x: to.x / pull, z: to.z / pull } : away, pull, TURNABOUT.stun * (big ? TURNABOUT.heavy : 1), player, round);
  if (off > 0) schedule(TURNABOUT.turns, () => throwOffBalance(foe, away, off, 0, player));
  openBack(foe, player, TURNABOUT.open);
}

const skill: InstantSkill = {
  anim: 'seize',
  hits: (def) => [{ per: 'foe', base: (def as Def).damage, type: 'physical', note: 'the foe you seize' }],
  cast(player, rawDef, target) {
    const def = rawDef as Def, { pos } = player;
    const dir = new Vec3(target.x - pos.x, 0, target.z - pos.z);
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
    dir.normalize();
    const foe = atHand(player, dir, def.range, def.arc);
    let step: number = TURNABOUT.step, faces: number | undefined;
    if (foe) {
      dir.set(foe.pos.x - pos.x, 0, foe.pos.z - pos.z);
      const far = dir.length();
      if (far < 0.1) dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
      dir.normalize();
      // (in a little to its left, not straight at it: over the shoulder his own back hid the hand, the foe and its turn)
      const holds = foe.radius + TURNABOUT.arm, aside = player.eyes ? 0 : TURNABOUT.aside, along = Math.max(0, far - Math.sqrt(holds * holds - aside * aside));
      faces = Math.atan2(dir.x * (far - along) - dir.z * aside, dir.z * (far - along) + dir.x * aside);
      dir.set(dir.x * along + dir.z * aside, 0, dir.z * along - dir.x * aside);
      step = dir.length();
      if (step > 1e-3) dir.multiplyScalar(1 / step);
    }
    sfx.punch(TURNABOUT.grabs, -1);
    player.startDash(dir, step / TURNABOUT.steps, TURNABOUT.steps, { anim: 'seize', hold: TURNABOUT.lasts - TURNABOUT.steps, grips: foe, faces });
    schedule(TURNABOUT.grabs, () => wrench(player, def));
  },
};

export default skill;
