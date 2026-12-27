// The Ranger sweeps the upper limb of his bow from left to right, buying room for a shot.
import { sfx } from '../../core/audio';
import { addShake } from '../../core/renderer';
import { sparks, sweep } from './cleave';
import type { InstantSkill, Needs } from './types';

type Cut = Needs<'damage' | 'range' | 'arc' | 'knock'>;
const heard = new WeakSet<object>();

const limbcut: InstantSkill = {
  anim: 'swing',
  canCast: (player) => !!player.gear.weapon,
  hits: (def) => [{ per: 'foe', base: (def as Cut).damage, type: 'physical' }],
  charging(player) {
    const cast = player.casting;
    if (!cast || heard.has(cast)) return;
    heard.add(cast);
    sfx.punch(cast.fireAt - cast.t, -1);
  },
  cast(player, def) {
    const hits = sweep(player, def as Cut, player.facing, {
      swing: -1, lift: 0.12, knock: def.knock,
      mark: (foe) => sparks(foe.pos.x, foe.obj.position.y + foe.height * 0.55, foe.pos.z, 0x54ecef, 7),
    });
    if (hits) {
      sfx.punchLand(-1);
      if (player.local) addShake(0.04);
    }
  },
};

export default limbcut;
