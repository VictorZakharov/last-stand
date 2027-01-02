// A War Table practice match uses the ordinary duel rules. Only the game that made
// this exact setup can seat bots. No field received over the wire can request them.
import { G } from '../state';
import { isCoop } from '../net/role';
import { aiLevelOf, type AiLevelId } from '../data/aiHeroes';
import { readSetup, registerPractice, type DuelSetup } from './duel';
import { aiHeroSpecs, startAiHeroes, endAiHeroes } from './aiHeroes';
export { isAiDuel } from './duel';

interface Lineup {
  seed: number;
  level: AiLevelId;
  /** In 2v2 the first is our partner. Blank places take a seeded pick. */
  classes?: readonly string[];
}
export type AiDuelOptions = Pick<DuelSetup, 'ground' | 'aSide' | 'wins'> & Lineup & { gear?: boolean };

export function aiDuelSetup(opts: AiDuelOptions): DuelSetup | null {
  if (isCoop() || !G.player || G.players.length !== 1 || G.players[0] !== G.player || G.run) return null;
  const { ground, aSide, wins, gear = false, seed, level, classes } = opts;
  const parts: DuelSetup['parts'] = [[G.player.slot, 0]];
  for (let i = 1; i < 2 * aSide; i++) parts.push([G.player.slot + i, i < aSide ? 0 : 1]);
  const setup = readSetup({ ground, aSide, wins, gear, parts });
  if (setup) {
    const lineup = { seed, level: aiLevelOf(level), classes: classes?.slice() };
    registerPractice(setup, { seat: () => seatDuelBots(setup, lineup), dismiss: endAiHeroes });
  }
  return setup;
}

/** After the arena loads, before the first gear recompute and placement at the gates. */
function seatDuelBots(setup: DuelSetup, picks: Lineup): void {
  if (isCoop() || G.players.length !== 1) return;
  const items = Object.values(G.player.equipped);
  const ilvl = setup.gear && items.length ? Math.round(items.reduce((n, it) => n + it.ilvl, 0) / items.length) : 1;
  const { level, seed, classes } = picks;
  const specs = aiHeroSpecs(setup.aSide * 2 - 1, ilvl, level, seed, classes);
  startAiHeroes(specs, level, setup.parts[1][0], seed, true);
}
