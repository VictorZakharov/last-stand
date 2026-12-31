// Full Auto (`rattlebox`, its first name, kept as its id): the crossbow's own skill on Briarflight's key (Victor's review of #1685: "Maybe other skills too"; a volley
// sent up high to split into a shower is a bow's). A box of bolts snapped onto the crossbow: held, it fires them one at
// a time, `rate` a second, flat and straight at the aim, which may sweep across the pack, the hero walking slowly.
// The first bolts fly true; held on, they stray wider, their widest after `strays.over` s (combat/shotSpread.ts).
// Each bolt flies and strikes as Nockshot's does; every game fires its own copy's, the archer's judging the hits.
import { crossbowSounds } from '../../core/sounds/crossbow';
import { G } from '../../state';
import { TAU } from '../../util';
import { smokePuff } from '../../fx/particles';
import { strayAt, strayOn, strayShare } from '../shotSpread';
import { bowShot, looseArrow, loosing, previewShot, type BowDef } from './ranger';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import type { ChannelSkill, Needs } from './types';

type Def = BowDef & Needs<'rate' | 'strays'>;

/** a bolt's light: warm steel, and as little of a single shot's as a stream of five a second wants */
const STEEL = 0xffd9a8, FIRE = 0.35;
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
  hits: (def) => [{ per: 'bolt', base: (def as Def).damage, rate: (def as Def).rate, type: 'physical', note: `to the first foe in its way, straying wider till ${(def as Def).strays.over} s of firing` }],
  start() {
    crossbowSounds.snap();
    return { t: 0, wait: SNAP, shots: 0, judged: new Set() };
  },
  tick(player, rawDef, dt, s) {
    const def = rawDef as Def;
    s.t += dt;
    s.wait -= dt;
    player.nocked = 1;
    const strays = { least: def.spread, most: def.strays.most, over: def.strays.over };
    // (the box snapped on fires nothing yet: the stray grows from the first bolt)
    if (s.shots) strayOn(player, strays, dt, G.time);
    previewShot(player, def, 1, 0.22, false);
    // (as many as a slow frame owes, two at the most: a stall never looses a burst)
    for (let n = 0; s.wait <= 0 && n < 2; n++) {
      s.wait += gap(player, def);
      s.shots++;
      const from = loosing(player, def, player.shotAim, 1);
      // (anywhere in the round the crosshair shows)
      const a = Math.random() * TAU, off = Math.max(def.spread, strayAt(player, G.time)) * Math.sqrt(Math.random());
      looseArrow(player, def, { ...from, yaw: from.yaw + off * Math.cos(a) / Math.max(0.3, Math.cos(from.pitch)), pitch: from.pitch + off * Math.sin(a) },
        def.damage, def.knock ?? 0, 0.6, s.judged, { tint: STEEL, trail: null, fire: FIRE });
      // (the box smokes as it heats)
      const heat = strayShare(player, G.time);
      if (heat > 0.4) smokePuff(from.origin, { count: 1, color: 0x9a948c, alpha: 0.12 + 0.1 * heat, size: 0.14, sizeEnd: 0.7, life: 0.9, speed: 0.2, rise: 0.8 });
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
