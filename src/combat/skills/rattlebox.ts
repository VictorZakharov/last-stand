// Rattlebox: the crossbow's own skill on Hailfletch's key (Victor's review of #1685: "Maybe other skills too"; a volley
// sent up high to split into a shower is a bow's). A box of bolts snapped onto the crossbow: held, it fires them one at
// a time, `rate` a second, flat and straight at the aim, which may sweep across the pack, the hero walking slowly.
// Each bolt flies and strikes as Nockshot's does; every game fires its own copy's, the archer's judging the hits.
import { crossbowSounds } from '../../core/sounds/crossbow';
import { rand } from '../../util';
import { bowShot, looseArrow, loosing, previewShot, type BowDef } from './ranger';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import type { ChannelSkill, Needs } from './types';

type Def = BowDef & Needs<'rate'>;

const BRASS = 0xffd23f;
const TRAIL = { color: 0xffe28a, colorEnd: 0x7a5410, intensity: 0.7, size: 0.07, rate: 40, life: 0.14 };
/** the box snapped on before the first bolt (s), and the crossbow brought up to the aim */
const SNAP = 0.4, RAISE = 0.24;

interface State {
  /** since it began, and until the next bolt (s) */
  t: number; wait: number;
  shots: number;
  /** the foes that have seen it coming, each judged once a channel (entities/evade.ts) */
  judged: Set<Enemy>;
}

const gap = (player: Player, def: Def): number => 1 / (def.rate * (1 + player.stats.castSpeed / 100));

const rattlebox: ChannelSkill<State> = {
  channel: true, anim: 'bow', cutsVines: true,
  warm: bowShot.warm,
  hits: (def) => [{ per: 'bolt', base: (def as Def).damage, rate: (def as Def).rate, type: 'physical', note: 'to the first foe in its way' }],
  start() {
    crossbowSounds.snap();
    return { t: 0, wait: SNAP, shots: 0, judged: new Set() };
  },
  tick(player, rawDef, dt, s) {
    const def = rawDef as Def;
    s.t += dt;
    s.wait -= dt;
    player.nocked = 1;
    previewShot(player, def, 1, 0.22, false);
    // (as many as a slow frame owes, two at the most: a stall never looses a burst)
    for (let n = 0; s.wait <= 0 && n < 2; n++) {
      s.wait += gap(player, def);
      s.shots++;
      const from = loosing(player, def, player.shotAim, 1);
      looseArrow(player, def, { ...from, yaw: from.yaw + rand(-def.spread, def.spread) }, def.damage, def.knock ?? 0, 0.6, s.judged,
        { tint: BRASS, trail: TRAIL });
      crossbowSounds.rattle();
    }
    if (s.wait < 0) s.wait = 0;
  },
  stop(player) { player.nocked = 1; },
  pose(player, rawDef, s, action) {
    const def = rawDef as Def;
    action.draw = Math.min(1, s.t / RAISE);
    action.t = 0.55 * action.draw;
    action.pitch = bowShot.pitch!(player, def, 1, player.shotAim);
    action.yaw = player.shotHeading(player.castPoint, player.shotAim);
    action.arrows = 1;
    action.fan = 0;
    // (the bolts away, and how far through the next one's gap: the kick and the string, models/crossbow.ts)
    action.beat = s.shots + Math.min(0.999, Math.max(0, 1 - s.wait / (s.shots ? gap(player, def) : SNAP)));
  },
};

export default rattlebox;
