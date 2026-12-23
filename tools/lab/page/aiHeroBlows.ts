// `lab aiheroes --blows`: the bosses' attacks reach an AI hero (Versus). An AI hero is a `Player` this game drives
// (`Player.bot`) that isn't its own hero, so an attack judged on `G.player` alone passed through him unhurt: the
// Deepstone's smite, the Rootmother's thorns and eruptions, her cage's crush, the Twins' chain, the Stag's fire and
// embers. Each attack is played at an AI hero stood clear of this game's own (`APART` m off), and must take his Health
// and none of the other's. His brain presses nothing (`BrainKeys` left idle), so he stands where he's put.
// `--canary` takes the AI hero's driver away (`bot` none: a partner's copy, judged on his own game), so no attack
// must reach him here, and the check must fail.
import type { Lab, Report } from './lab';
import { Player } from '../../../src/entities/player';
import { BrainKeys } from '../../../src/entities/heroKeys';
import { G } from '../../../src/state';
import { smiteAt } from '../../../src/entities/deepstone';
import { eruptAt, thornsAt } from '../../../src/entities/rootmother';
import { crushAt } from '../../../src/entities/rootCage';
import { chainSnapped } from '../../../src/entities/twins';
import { emberAt, fireAt } from '../../../src/entities/stag';

/** how far the AI hero stands from this game's own (m): past every attack's reach played at him */
const APART = 14;
/** the damage each attack is played with: under a bare hero's Health, so none fells him */
const DAMAGE = 30;
/** the frames an attack is given to land (its ticks, an ember's fall) */
const LANDS_IN = 90;
/** no foe's: each attack is played as its fx plays it on a game with no copy of its foe */
const NO_FOE = -1;

/** An attack played at (x, z), where the AI hero stands. */
interface Blow { name: string; play(x: number, z: number): void }

const BLOWS: Blow[] = [
  { name: 'the Deepstone\'s smite', play: (x, z) => smiteAt(NO_FOE, x, z, DAMAGE) },
  { name: 'the Rootmother\'s eruption', play: (x, z) => eruptAt(NO_FOE, x, z, 2, DAMAGE) },
  { name: 'the Rootmother\'s thorns', play: (x, z) => thornsAt(NO_FOE, x, z, 3, 1, DAMAGE) },
  { name: 'the root cage\'s crush', play: (x, z) => crushAt(NO_FOE, x, z, x + 1, z, DAMAGE) },
  { name: 'the Twins\' chain', play: (x, z) => chainSnapped(NO_FOE, x - 3, z, x + 3, z, DAMAGE) },
  { name: 'the Stag\'s fire', play: (x, z) => fireAt(NO_FOE, x - 2, z, x + 2, z, 1, DAMAGE) },
  { name: 'the Stag\'s ember', play: (x, z) => emberAt(NO_FOE, x, z, 0.5, DAMAGE) },
];

/** What the command asks of the page. */
export interface AiHeroBlowsOptions {
  canary: boolean;
}

/** An AI hero of this game's hero's class, bare, stood `APART` m beside him and driven by idle keys. */
function standAiHero(lab: Lab, canary: boolean): Player {
  const own = lab.player;
  const hero = new Player(own.cls.id, {}, false);
  hero.slot = G.players.length;
  hero.tag = 'Blows (AI)';
  if (!canary) hero.driveBy({ keys: new BrainKeys(), tell: () => {} });
  hero.reset();
  hero.show(true);
  hero.pos.set(own.pos.x + APART, own.pos.y, own.pos.z);
  G.players.push(hero);
  return hero;
}

/** The AI hero let go of. */
function letGo(hero: Player): void {
  const at = G.players.indexOf(hero);
  if (at >= 0) G.players.splice(at, 1);
  hero.dispose();
}

/** Each attack played at the AI hero, his Health and this game's own hero's read before and after. */
export async function aiHeroBlows(lab: Lab, options: AiHeroBlowsOptions): Promise<Report> {
  await lab.setup({});
  const own = lab.player;
  const hero = standAiHero(lab, options.canary);
  const lines: string[] = [];
  const problems: string[] = [];
  try {
    for (const blow of BLOWS) {
      hero.life = hero.stats.maxLife;
      own.life = own.stats.maxLife;
      const x = hero.pos.x;
      const z = hero.pos.z;
      blow.play(x, z);
      await lab.step(LANDS_IN);
      const took = hero.stats.maxLife - hero.life;
      const ownTook = own.stats.maxLife - own.life;
      lines.push(`${blow.name}: the AI hero lost ${took.toFixed(1)} Health, this game's own ${ownTook.toFixed(1)}`);
      if (took <= 0) problems.push(`${blow.name} passed through the AI hero unhurt`);
      if (ownTook > 0) problems.push(`${blow.name} hurt this game's own hero ${APART} m off`);
    }
  } finally {
    letGo(hero);
  }
  if (!options.canary) return { text: lines.join('\n'), problems };
  const missed = BLOWS.length - problems.length;
  if (missed > 0) {
    return { text: lines.join('\n'), problems: [`canary: ${missed} attacks hurt a hero this game doesn't drive`] };
  }
  lines.push('canary caught: no attack reached a hero this game doesn\'t drive');
  return { text: lines.join('\n'), problems: [] };
}
