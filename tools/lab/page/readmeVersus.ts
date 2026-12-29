// tools/lab readme: the README's picture of a Versus room, as a player of its foes' side sees it: he plays the Elder
// Thornheart in the Thornwood, seen over its shoulder with its moves on his bar, its slam marked round it and four
// heroes in front of it. The page is its own mob team (`ownMobTeam`), so the game gives him the boss, begins its
// Versus HUD and shows its own banner; the heroes are the game's own AI heroes, named as four friends, and what
// they cast is theirs. Everyone but the boss is kept where they stand, or they crowd behind it. One page and no room:
// it shows how a foe is played and says nothing of the link.
import { Vec3 } from './sceneApi.ts';
import { faceCamera } from '../../../src/core/renderer';
import type { EnemyId } from '../../../src/data/enemies';
import { forgetBeats } from '../../../src/entities/bossKit';
import { clearEnemies } from '../../../src/entities/enemy';
import { aiHeroes, aiHeroSpecs, endAiHeroes, startAiHeroes } from '../../../src/game/aiHeroes';
import { pressMove } from '../../../src/game/versus';
import {
  askPossess, cannotPossess, letGo, possessedHere, refusedWhy, setVersusNet, versusNetNow,
} from '../../../src/net/versus';
import { G } from '../../../src/state';
import { sideLane } from './bossStag';
import type { Lab, Pictured } from './lab';
import { standIn } from './light';
import { heroHudShown, ownMobTeam } from './versusViews';

/** the wave it's had on, and the spare heroes' level and dice */
const WAVE = 15;
const LEVEL = 'expert';
const DICE = 5;
/** where the page's own hero waits, unseen (x, z) */
const HERO_AWAY: [number, number] = [14, -22];
/** the four heroes, and where each stands from the boss: to its right, and ahead of it (m). The mage is past his
 *  frost's reach of its side: nearer, he cast it, and they stood white */
const HEROES: { cls: string; tag: string; across: number; ahead: number }[] = [
  { cls: 'warrior', tag: 'Brandt', across: 2.4, ahead: 5.6 },
  { cls: 'ranger', tag: 'Corin', across: 3.6, ahead: 8.6 },
  { cls: 'mage', tag: 'Dunya', across: 5.6, ahead: 9.6 },
  { cls: 'warrior', tag: 'Ilse', across: 7.8, ahead: 5.8 },
];
/** the rest of its side, by the same measure: beside it, clear of what the mage calls down */
const BESIDE: [kind: EnemyId, across: number, ahead: number][] = [
  ['sporecaller', 6.4, 0.8], ['thornling', 8.4, 2.2], ['thornling', 4.9, 2.2], ['mossback', -4.5, 3],
];
/** how far the camera is turned from the boss's way to the heroes' side (rad), the boss at the picture's left */
const TURNED = 0.1;
/** the most frames the foes' rise may take, and those from the slam's press to the picture: its ring whole, the
 *  world's colour back, and the heroes not yet behind the mage's fire */
const RISE_FRAMES = 1200;
const PRESSED = 13;
/** the least of their life the heroes and the foes are held at (share of it whole): no card at its end */
const HELD_LIFE = 0.7;

/** A foe's or a hero's body as `held` needs it. */
interface Body { pos: Vec3; life: number }

/** The four heroes made and driven by the game, each of `HEROES` at its spot facing the boss. */
function fourHeroes(at: (across: number, ahead: number) => Vec3, boss: Vec3): void {
  const specs = HEROES.map(({ cls, tag }, index) => {
    const spec = aiHeroSpecs(4, WAVE, LEVEL, DICE + index).find((made) => made.cls === cls);
    if (!spec) throw new Error(`lab: readme: the game made no ${cls} for the Versus picture`);
    return { ...spec, tag };
  });
  startAiHeroes(specs, LEVEL, 1, DICE, true);
  aiHeroes().forEach((hero, index) => {
    const spot = at(HEROES[index].across, HEROES[index].ahead);
    hero.place(spot, Math.atan2(boss.x - spot.x, boss.z - spot.z));
  });
}

/** A Versus room's boss played against four heroes. */
export async function versus(lab: Lab): Promise<Pictured> {
  await standIn(lab, { biome: 'forest', view: 'top', facing: 0, at: HERO_AWAY });
  const own = G.player;
  own.obj.visible = false;
  clearEnemies();
  forgetBeats();
  const run = G.run!;
  lab.letWavesCome();
  Object.assign(run, { wave: WAVE, queue: [], phase: 'fighting' });

  // (its lane's side: the way that's clear furthest, the wood behind the heroes)
  const lane = sideLane();
  const ahead = new Vec3(-lane.way.z, 0, lane.way.x);
  const right = new Vec3(-ahead.z, 0, ahead.x);
  const at = (across: number, along: number): Vec3 =>
    lane.stag.clone().addScaledVector(right, across).addScaledVector(ahead, along);
  const boss = lab.spawnFoe('thornheart', at(0, 0), { wave: WAVE });
  const beside = BESIDE.map(([kind, across, along]) => lab.spawnFoe(kind, at(across, along), { wave: WAVE }));
  const alive = (): void => {
    own.life = own.stats.maxLife;
    for (const foe of [boss, ...beside]) foe.life = Math.max(foe.life, foe.maxLife * HELD_LIFE);
    for (const hero of aiHeroes()) hero.life = Math.max(hero.life, hero.stats.maxLife * HELD_LIFE);
  };
  await lab.until(() => ![boss, ...beside].some((foe) => cannotPossess(foe)), RISE_FRAMES,
    'the Versus picture\'s foes never rose', () => {
      alive();
      return {};
    });

  const net = versusNetNow();
  fourHeroes(at, boss.pos);
  const standing: { body: Body; spot: Vec3 }[] = [...aiHeroes(), ...beside]
    .map((body) => ({ body, spot: body.pos.clone() }));
  const facing = Math.atan2(ahead.x, ahead.z) + TURNED;
  const held = (): Record<string, never> => {
    alive();
    for (const { body, spot } of standing) {
      body.pos.x = spot.x;
      body.pos.z = spot.z;
    }
    boss.facing = facing;
    faceCamera(facing);
    return {};
  };
  ownMobTeam();
  heroHudShown(false);
  try {
    await lab.step(1, held);
    askPossess(boss);
    await lab.step(2, held);
    if (possessedHere() !== boss) throw new Error(`lab: readme: the boss was never his: ${refusedWhy()}`);
    await lab.useView('third');
    pressMove(0);
    await lab.step(PRESSED, held);
    return await lab.screen('versus', ['the Elder Thornheart played against four heroes, its slam marked']);
  } finally {
    // (the fight's own things put away, and the page's hero back in the run as he was)
    letGo();
    endAiHeroes();
    clearEnemies();
    setVersusNet(net);
    heroHudShown(true);
    own.obj.visible = true;
    await lab.step(2);
  }
}
