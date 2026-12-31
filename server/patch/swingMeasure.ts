// One real tap, with the room's Player and unposed combat bodies. Advance
// the hero alone so a target cannot walk out of cover or into his blade.
import { beginWaves, fightState, openFight } from '../../src/headless/fight';
import { Vec3 } from '../../src/engine/api/index.ts';
import { CLASSES } from '../../src/data/classes';
import { BrainKeys } from '../../src/entities/heroKeys';
import { Player } from '../../src/entities/player';
import { spawnEnemy } from '../../src/entities/spawner';
import { makeItem } from '../../src/loot/items';

export function swingTrace(covered: boolean) {
  const random = Math.random;
  try {
    openFight('crypt', 5, []);
    beginWaves(1);
    const g = fightState(), keys = new BrainKeys();
    const weapon = makeItem({ slot: 'weapon', base: 'Sword', cls: CLASSES.warrior });
    const hero = new Player('warrior', { weapon }, false);
    g.players = [hero];
    hero.reset();
    hero.show(true);
    const at = (x: number, z: number) => new Vec3(-14 + x, 0, 12 + z);
    hero.place(at(0, 0), 0);
    let fired = 0;
    hero.driveBy({ keys, tell(a) { if (a.t === 'fire') fired++; } });
    const target = (x: number, z: number) => spawnEnemy('husk', at(x, z), { wave: 30, staged: true });
    const front = target(0, 1.5);
    const foes = [front, target(0, -1.5), target(0, 5), target(1, 1.3)];
    // Staging skips the rise, including the frame that makes them vulnerable.
    for (const foe of foes) foe.invulnerable = false;
    if (covered) g.arena.obstacles.push({ x: -13.5, z: 12.65, r: 0.2, h: 2 });
    const hits = foes.map(() => 0), life = foes.map(e => e.life);
    keys.aimAt(front.pos, front);
    for (let frame = 0; frame < 120; frame++) {
      if (frame === 30) keys.hold('mouse0');
      g.dt = 1 / 60;
      g.time += g.dt;
      hero.update(g.dt, true);
      keys.letGo('mouse0');
      keys.frameDone();
      foes.forEach((e, i) => {
        if (e.life < life[i]) hits[i]++;
        life[i] = e.life;
      });
    }
    return { posed: !!hero.model.swung, fired, hits };
  } finally {
    for (const foe of fightState().enemies.splice(0)) foe.dispose();
    Math.random = random;
  }
}
