// Staveswipe (#904): the ranger's bow swung backhand across the foes too close to draw on, no arrow: a quick, light
// blow on every foe within `range` and `arc` before him, knocking each back a step (`knock`). Its pose is the ranger
// model's (`LASH` in `entities/models/ranger.ts`: the bow taken back across his chest and swung out to his left, its
// upper limb leading), its mark the trail that limb leaves (`Model.swung`, fx/swingTrail.ts). Its blow is Rending
// Cleave's sweep (`sweep` in `cleave.ts`): each hit through `hitEnemy` with `by`, so in co-op it deals damage only where
// `dealsDamage` says, and the props in reach take it as any swing. Nothing of its own to draw: no `warm` hook.
import { sfx } from '../../core/audio';
import { staveSwipeSounds } from '../../core/sounds/staveSwipe';
import { addShake } from '../../core/renderer';
import { debris } from '../../fx/particles';
import { sweep } from './cleave';
import type { InstantSkill, Needs } from './types';

type Def = Needs<'damage' | 'range' | 'arc' | 'knock'>;

/** casts whose swing is already heard (its air peaks as the blow lands) */
const swung = new WeakSet<object>();

const skill: InstantSkill = {
  anim: 'swipe',
  hits: (def) => [{ per: 'foe', base: (def as Def).damage, type: 'physical' }],
  // (the pose's blow lands as the cast does: `ActionState.hit`, its share of the cast)
  pose(player, _def, action) {
    const c = player.casting;
    if (c) action.hit = c.fireAt / Math.max(1e-3, c.dur);
  },
  charging(player) {
    const c = player.casting;
    // (backhand, from his right to his left: the way Rending Cleave's +1 sweeps; a light blade's air)
    if (c && !swung.has(c)) { swung.add(c); sfx.cleave(c.fireAt - c.t, 0, 1); }
  },
  cast(player, rawDef) {
    const def = rawDef as Def;
    // (a wooden knock and a few chips of bark where the limb lands, in place of a blade's sparks)
    const hits = sweep(player, def, player.facing, {
      knock: def.knock, swing: 1, lift: 0.2,
      mark: (e) => debris({ x: e.pos.x, y: e.height * 0.55, z: e.pos.z }, { count: 5, color: 0x6b4a2a, speed: 3, size: 0.06, life: 0.5 }),
    });
    if (hits) { staveSwipeSounds.knock(); addShake(0.04); }
  },
};

export default skill;
