// The AI heroes of a Versus run played by the room's own server: the game's heroes (`Player`), their brains and what
// they say to the group (game/aiHeroes.ts), as the game that simulates a run without a server plays them. The native
// worker has none of it: there a player's game plays them.
import { AI_HERO } from '../../src/data/aiHeroes';
import { CLASSES } from '../../src/data/classes/index';
import { aiHeroes, aiHeroesFrame, aiHeroesLeave, startAiHeroes, type AiHeroSpec } from '../../src/game/aiHeroes';
import type { AiParty } from '../../src/headless/fightPeer';
import { gearOf } from '../../src/loot/items';
import { legalGear } from '../../src/loot/legal';
import { defaultLoadout } from '../../src/loot/loadoutFit';
import { playsHere } from './skills.ts';

function playable(spec: Partial<AiHeroSpec> | null): boolean {
  const cls = spec && typeof spec.cls === 'string' && Object.hasOwn(CLASSES, spec.cls) ? CLASSES[spec.cls] : null;
  if (!cls || !spec?.eq || typeof spec.eq !== 'object') return false;
  return playsHere(Object.values(defaultLoadout(cls, gearOf(cls, spec.eq))));
}

export const aiParty: AiParty = {
  takes: (specs, room): specs is AiHeroSpec[] => Array.isArray(specs) && specs.length > 0 && specs.length <= Math.min(room, AI_HERO.most)
    && specs.every(playable),
  begin(specs, level, slot, seed, wave, stand) {
    for (const { eq } of specs) legalGear(eq, wave);
    startAiHeroes(specs, level, slot, seed, true);
    for (const hero of aiHeroes()) stand(hero.slot, hero.spawn);
  },
  step(dt) {
    aiHeroesFrame(dt);
    // (posed each step: a cast leaves the hand, the staff or the bow where the pose has it)
    for (const hero of aiHeroes()) hero.update(dt, true);
  },
  leave: () => void aiHeroesLeave(),
};
