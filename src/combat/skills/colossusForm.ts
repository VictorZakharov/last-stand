// Colossus Form: the warrior's (docs/agents/colossus-form.md). A short cast (his roar as the stone climbs him), and for
// `duration` s he's a giant of stone and iron: the form itself is `combat/colossusState.ts`, stepped on every game.
// Here: the cast's own burst (dust thrown off him, a ring of his weight through the floor, a rumble), its warm-up and
// what its tooltip says it deals.
import { Vec3 } from '../../engine/api/index.ts';
import { addShake } from '../../core/renderer';
import { crackDecal, shockwave } from '../../fx/effects';
import { debris, smokePuff } from '../../fx/particles';
import { flash } from '../../fx/lights';
import { COLOSSUS_GLOW } from '../../entities/models/colossusShell';
import { FORM, formSamples, startForm } from '../colossusState';
import type { InstantSkill, Needs } from './types';

type Def = Needs<'duration'>;

const skill: InstantSkill = {
  anim: 'buff',
  // (what each of his steps deals; his slams are his other skills' own blows, harder: their tooltips while it lasts)
  hits: () => [{ per: 'step', base: FORM.stepDamage, type: 'physical', tags: ['physical'], note: `every step, ${FORM.stepRadius} m round` }],
  warm: () => formSamples(),
  cast(player, rawDef) {
    const def = rawDef as Def;
    const c = player.pos;
    const y = player.obj.position.y;
    startForm(player, def, def.duration);
    // (the stone tears up out of the floor round him: dust and stones thrown out, a dull ring and cracks; one glow of
    // light, once, and ahead of the view through his own eyes)
    shockwave(c, { color: 0x7a6a58, intensity: 0.9, from: 0.4, to: 4.5, life: 0.6 });
    crackDecal(c, { size: 3, color: COLOSSUS_GLOW, intensity: 0.5, life: 2 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      smokePuff({ x: c.x + Math.cos(a) * 1, y, z: c.z + Math.sin(a) * 1 }, { count: 1, color: 0x5a5046, alpha: 0.45, size: 0.9, sizeEnd: 2.6, life: 1.2, speed: 0.8 });
    }
    debris({ x: c.x, y, z: c.z }, { count: 18, color: 0x4a443c, speed: 5 });
    flash({ color: COLOSSUS_GLOW, intensity: 6, distance: 7, life: 0.5, pos: player.eyes ? player.lightAhead(new Vec3()) : { x: c.x, y: y + 2.2, z: c.z } });
    if (player.local) addShake(0.35);
  },
};

export default skill;
