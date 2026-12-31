// The Last Wagon. Fought on the road only, never bought by a wave or a War Table draft.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { brigand: true; outlaw: true } }
declare module '../../types' {
  interface EnemyAIKinds { raid: true; highwayBow: true }
  interface EnemyDef { questOnly?: boolean }
}

export const FOES: FoeFile = {
  brigand: {
    def: {
      name: 'Road Brigand', model: 'brigand', ai: 'raid',
      life: 115, damage: 18, damageType: 'physical', speed: 3.7, radius: 0.33,
      range: 1.55, windup: 0.58, recover: 0.68, cooldown: 1.48,
      cost: 1, score: 0, ownsBody: true, questOnly: true,
    },
    note: {
      role: 'Raider',
      does: 'Runs in with a heavy cleaver chop, then circles for another opening. Some go for the wagon.',
      strengths: ['Can wreck the load while you fight his companions.'],
      weaknesses: ['He needs to get close enough to swing.'],
      beat: ['Step across his charge as the blade rises. Strike as he recovers or intercept him at the wagon.'],
    },
  },
  outlaw: {
    def: {
      name: 'Hedgerow Outlaw', model: 'outlaw', ai: 'highwayBow',
      life: 80, damage: 16, damageType: 'physical', speed: 3.8, radius: 0.3,
      range: 13, keepAway: 8, windup: 0.8, recover: 0.95, cooldown: 2.7,
      projectile: { speed: 18, radius: 0.12, color: 0xd3bf8d },
      cost: 1, score: 0, ownsBody: true, questOnly: true,
    },
    note: {
      role: 'Archer',
      does: 'Fires two arrows from a distance, aiming the second ahead of a moving target.',
      strengths: ['Keeps his distance and looks for a clear shot.'],
      weaknesses: ['He stands still to draw and reload.'],
      beat: ['Reverse direction as he draws again, or close the gap to deny him the second shot.'],
    },
  },
};
