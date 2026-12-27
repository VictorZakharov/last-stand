// Colossus Form: the warrior's (docs/agents/colossus-form.md). A short cast (his roar as the stone climbs him), and for
// `duration` s he's a giant of stone and iron: the form itself is `combat/colossusState.ts`, stepped on every game.
// Here: the cast's own burst (dust thrown off him, a ring of his weight through the floor, a rumble), its warm-up and
// what its tooltip says it deals.
import { Vec3 } from '../../engine/api/index.ts';
import { addShake } from '../../core/renderer';
import { crackDecal } from '../../fx/effects';
import { eruption, eruptionMesh } from '../../fx/colossus';
import { debris, smokePuff } from '../../fx/particles';
import { flash } from '../../fx/lights';
import { COLOSSUS_GLOW, prepareShell } from '../../entities/models/colossusShell';
import { FORM, formSamples, startForm } from '../colossusState';
import type { InstantSkill, Needs } from './types';

type Def = Needs<'duration'>;

const skill: InstantSkill = {
  anim: 'buff',
  // (what each of his steps deals; his slams are his other skills' own blows, harder: their tooltips while it lasts)
  hits: () => [{ per: 'step', base: FORM.stepDamage, type: 'physical', tags: ['physical'], note: `every step, ${FORM.stepRadius} m round` }],
  prepareWarm: prepareShell,
  warm: () => [...formSamples(), eruptionMesh()],
  cast(player, rawDef) {
    if (!player.armed) return;
    const def = rawDef as Def;
    const leaving = player.colossus?.practice && !player.colossus.ending;
    const c = player.pos;
    const y = player.obj.position.y;
    startForm(player, def, def.duration);
    if (leaving) return;
    eruption({ x: c.x, y, z: c.z }, 4.5);
    crackDecal(c, { size: 3, color: COLOSSUS_GLOW, intensity: 1.1, life: 2 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      smokePuff({ x: c.x + Math.cos(a) * 2, y, z: c.z + Math.sin(a) * 2 }, { count: 1, color: 0x754134, alpha: 0.26, size: 0.9, sizeEnd: 1.8, life: 0.9, speed: 0.8 });
    }
    debris({ x: c.x, y, z: c.z }, { count: 18, color: 0x4a443c, speed: 5 });
    flash({ color: COLOSSUS_GLOW, intensity: 6, distance: 7, life: 0.5, pos: player.eyes ? player.lightAhead(new Vec3()) : { x: c.x, y: y + 2.2, z: c.z } });
    if (player.local) addShake(0.35);
  },
};

export default skill;
