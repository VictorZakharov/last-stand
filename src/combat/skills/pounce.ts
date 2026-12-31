// Pounce: the warrior with both hands empty (#400). A leap onto the foe aimed at while its key is held, from `POUNCE.near` up to
// `range` m off, his way through the air and all it does shown meanwhile (`showLeap`), landing
// at arm's length from it with his weight, which knocks down the small foes before him, stuns a bigger one for `POUNCE.pin`
// and breaks off what a boss was doing after a long leap (`fellBefore`), and striking it as he lands with both fists swung in from his two sides: one blow, a stack of Frenzy if it
// lands, and he's free at once for whatever he casts next. (It pinned the foe under four blows after the landing,
// taken out: from play, "lets change pounce to only jump, this allows stacking it with other attacks naturally", then
// "lets change pounce strike to attack with both hands from two opposite sides" and "no, pounce does damage".)
import { Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { dazeEnemy, hitEnemy, interruptEnemy } from '../damage';
import { gainFrenzy } from '../frenzy';
import { crackDecal, groundFlash } from '../../fx/effects';
import { flash } from '../../fx/lights';
import { fistsBurn, landingBreaks, springBreaks } from '../../fx/pounceBreaks';
import { groundStruck } from '../../fx/strikeMark';
import { rushWake } from '../../fx/rushWake';
import { warBurst } from '../../fx/warriorLight';
import { scorchMark } from '../../fx/marks';
import { particles, col, smokePuff, debris } from '../../fx/particles';
import { rand } from '../../util';
import { addShake, kickFov, liftView, soarView, tipView } from '../../core/renderer';
import { sfx } from '../../core/audio';
import { FRENZY, POUNCE } from '../../data/balance';
import { fistMark, rocked } from '../fistMark';
import { isLight, throwAside } from '../powerStrike';
import { punchSharp } from './savageFists';
import { DashPreview, wayTo } from './dashPreview';
import type { InstantSkill, Needs } from './types';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import { leapGround, wedgeGround } from '../../fx/strikeGround';
import { propTopAt } from '../../world/collision';
import { queryFoeRadius } from '../../world/foeGrid';
import { groundHeight } from '../../world/ground';

const _pounceFoes: Enemy[] = [];

type Def = Needs<'damage' | 'range'>;
/** his fists reach a foe this far from him past its size as he lands (m): one that slipped further off is missed */
const REACH = 1.6;

/** where he lands: this far short of the foe's body (m, past both sizes), at arm's length, where a punch thrown next
 *  lands clean (0.4 short, his forearms went into a husk's body as they came down) */
const SHORT = 0.75;
/** a foe within this of the aim's point is the one meant, where the aim isn't on a body (m) */
const NEAR_AIM = 2.5;
/**
 * The leap through his own eyes: the view rises and falls with it (`rise` of the leap's own height: the body's lift
 * left the eyes on the ground, and the leap was a slide forward, from play: "1 skill is underwhelming in 1st person
 * ... it really needs to feel like pounce"), widens with its speed (`fov`, degrees at its middle), tips down onto
 * what he comes down on over its second half (`tip`, rad), and gives under the landing (`give`, m, and `giveFor`,
 * s), the tip let go with it. From outside the camera goes up with him by `follows` of it, so he's seen to rise and stays in view.
 */
const EYES = { rise: 1, fov: 9, tip: 0.2, give: 0.18, giveFor: 0.16, follows: 0.45 };

/** His own view through the leap at `k` of it (0..1) and `landed` s after it came down (`EYES`). */
function leapView(k: number, landed: number, lift: number, eyes: boolean): void {
  if (landed <= 0) {
    if (!eyes) soarView(EYES.follows * lift * 4 * k * (1 - k), 0);
    liftView(EYES.rise * lift * 4 * k * (1 - k));
    kickFov(EYES.fov * Math.sin(Math.PI * k));
    const down = Math.max(0, (k - 0.45) / 0.55);
    tipView(EYES.tip * down * down * (3 - 2 * down));
    return;
  }
  const settle = Math.exp(-landed / EYES.giveFor);
  if (settle < 0.03) return;
  // (down into his knees as his weight lands, and up out of them)
  liftView(-EYES.give * settle * Math.min(1, landed / 0.03));
  tipView(EYES.tip * settle);
}

const DUST = 0x2a241c, EARTH = 0xd8b890;
/** how long his ribbons hang once he is down (s): Bloodrush's own time, they stood in the air over a man who had landed */
const WAKE_HANGS = 0.12;
/** the light of the ground breaking under him: a strike's gold */
const LANDS = 0xffb060;

/** each player's last leap: the share of a full one's length it went, and game time its speed is behind him until */
const leaps = new WeakMap<Player, { share: number; until: number }>();

/** How much of a full leap's speed is behind a blow of his now (0..1): in the air, and for `POUNCE.carry` s after
 *  he lands. Wrath cast then lands harder by it (`POUNCE.slam`). */
/** A dash of his whose speed is behind his next blow: `share` of a full leap's, until game time `until`. */
export function carrySpeed(player: Player, share: number, until: number): void { leaps.set(player, { share, until }); }

export function leapSpeed(player: Player): number {
  const leap = leaps.get(player);
  return leap && G.time <= leap.until ? leap.share : 0;
}

/** The spring off the ground, seen from outside: the floor kicked out behind him. */
function springOff(at: Vec3, dir: Vec3): void {
  groundStruck(at.x, at.z, 0.6);
  smokePuff({ x: at.x - dir.x * 0.3, y: 0, z: at.z - dir.z * 0.3 }, { count: 7, color: DUST, alpha: 0.5, size: 0.6, sizeEnd: 1.9, speed: 2.2, life: 0.9 });
  debris({ x: at.x, y: 0, z: at.z }, { count: 8, speed: 4.5 });
  scorchMark(at, { size: 1.4, life: 2.5, opacity: 0.35 });
}

/** His way through the air at `high` m over the floor: streaks of air torn off him and dust carried up after him, so
 *  the leap reads as an arc from above and over the shoulder (through the eyes the view itself rises and falls). */
function airTrail(p: Vec3, dir: Vec3, high: number, speed: number): void {
  for (let i = 0; i < 3; i++) {
    const side = rand(-0.35, 0.35), up = high + rand(0.5, 1.5);
    particles.glow.spawn({
      x: p.x - dir.z * side - dir.x * 0.3, y: up, z: p.z + dir.x * side - dir.z * 0.3,
      vx: -dir.x * speed * 0.25, vy: rand(-0.3, 0.3), vz: -dir.z * speed * 0.25,
      life: rand(0.18, 0.3), size: rand(0.05, 0.09), sizeEnd: 0, color: col(EARTH, 0.45), colorEnd: col(0x5a4a3a, 0.1),
      gravity: 0, drag: 2,
    });
  }
  smokePuff({ x: p.x - dir.x * 0.4, y: high + 0.6, z: p.z - dir.z * 0.4 }, { count: 1, color: DUST, alpha: 0.15, size: 0.3, sizeEnd: 0.8, life: 0.5, speed: 0.4, rise: 0.1 });
}

/** The landing, his weight coming down from `high` m: the floor cracked under him and thrown out in a ring. (A long leap's floor breaks
 *  before him instead, `landingBreaks`: both, the flat ring of cracks hid which way it went.) */
function comeDown(at: Vec3, dir: Vec3, high: number): void {
  const hard = Math.min(1, 0.4 + high / POUNCE.top * 0.6);
  groundStruck(at.x, at.z, 0.6 + 0.6 * hard);
  const hop = high < POUNCE.top * 0.3;
  if (hop) warBurst('quake', at, LANDS, 2.4 * hard);
  // (before him: under him it bleached his own back)
  flash({ color: LANDS, intensity: 7 * hard, distance: 7, life: 0.3, pos: { x: at.x + dir.x * 1.3, y: 0.6, z: at.z + dir.z * 1.3 } });
  if (hop) groundFlash(at, { color: LANDS, intensity: 1.2 * hard, radius: 2.2 * hard, life: 0.3 });
  if (hop) crackDecal(at, { size: 1.4 + 1.2 * hard, color: LANDS, intensity: 1.2, life: 2.5 });
  smokePuff(at, { count: 12, color: DUST, alpha: 0.55, size: 0.8, sizeEnd: 2.4, speed: 3.2, life: 1 });
  debris({ x: at.x, y: 0, z: at.z }, { count: Math.round(8 + 10 * hard), speed: 4 + 3 * hard });
  scorchMark(at, { size: 2 + 1.2 * hard, life: 3, opacity: 0.45 });
}

/** The foe it would leap onto for the aim at `target`: the one the aim is on, else the nearest the aim's point, within
 *  `range` of him. */
function quarry(player: Player, def: Def, target: Vec3): Enemy | null {
  const within = (e: Enemy) => e.alive && !e.spawning && e.foeOf(player)
    && Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) <= def.range + e.radius;
  const on = player.local ? player.aimFoe : null;
  if (on && within(on)) return on;
  let best: Enemy | null = null, bd = NEAR_AIM;
  queryFoeRadius(target.x, target.z, NEAR_AIM, _pounceFoes);
  for (let i = 0; i < _pounceFoes.length; i++) {
    const e = _pounceFoes[i];
    if (!within(e)) continue;
    const d = Math.hypot(e.pos.x - target.x, e.pos.z - target.z) - e.radius;
    if (d < bd) { bd = d; best = e; }
  }
  _pounceFoes.length = 0;
  return best;
}

/** the blow of his landing rolls out over the ground: the nearest is off its feet `first` s after it, one further off `each` s a
 *  metre later, each bending back before it goes (all in one frame, they rose bolt upright in a row) */
const ROLLS = { first: 0.045, each: 0.035 };

/** Everyone before him come down at (`x`, `z`) along `dir`, how far off each is and the way out to it. */
function foesBefore(player: Player, x: number, z: number, dir: Pick<Vec3, 'x' | 'z'>): { foe: Enemy; far: number; out: Vec3 }[] {
  const { reach, arc } = POUNCE.fells, near: Enemy[] = [];
  queryFoeRadius(x, z, reach, near);
  return near.flatMap((foe) => {
    if (!foe.alive || foe.spawning || !foe.struckBy(player)) return [];
    const dx = foe.pos.x - x, dz = foe.pos.z - z, far = Math.hypot(dx, dz) || 1;
    if (far - foe.radius > reach || (dx * dir.x + dz * dir.z) / far < Math.cos(arc / 2)) return [];
    return [{ foe, far, out: new Vec3(dx / far, 0, dz / far) }];
  });
}

/** Everyone before him as he lands at `at`, along `dir`, the way he leapt (`POUNCE.fells`): those he can throw knocked down, each out from
 *  him, a bigger one stunned for `pin` s, and a boss made to drop what it was doing by a `long` leap. */
function fellBefore(player: Player, at: { x: number; z: number }, dir: Vec3, long: boolean): void {
  for (const { foe, far, out } of foesBefore(player, at.x, at.z, dir)) {
    if (foe.hero) continue;
    if (foe.boss) {
      if (!long) continue;
      interruptEnemy(foe, player);
      // (rocked where it stands, one that can walk: with nothing seen on it, it looked untouched)
      if (foe.def.speed > 0) foe.reel(1.8, out, { at: G.time, hold: 0.05, down: false, height: 0.75, rise: 0 }, null);
    }
    else if (!throwAside(player, foe, out, 'blast', ROLLS.first + ROLLS.each * Math.max(0, far - foe.radius))) {
      dazeEnemy(foe, POUNCE.pin, player);
      rocked(foe, out, 2.4);
    }
  }
}

/** How far off `foe`'s body is from him (m): a leap needs `POUNCE.near` of it, and `POUNCE.far` to break off a boss. */
const awayFrom = (player: Player, foe: Enemy): number => Math.hypot(foe.pos.x - player.pos.x, foe.pos.z - player.pos.z) - foe.radius;

/** The leap onto `foe` from where he stands: its way, how far it goes and how high (m), and its share of a whole one. */
function leapOnto(player: Player, def: Def, foe: Enemy): { dir: Vec3; go: number; lift: number; share: number } {
  const dx = foe.pos.x - player.pos.x, dz = foe.pos.z - player.pos.z, d = Math.hypot(dx, dz);
  const dir = d > 1e-3 ? new Vec3(dx / d, 0, dz / d) : new Vec3(Math.sin(player.facing), 0, Math.cos(player.facing));
  const go = Math.max(0, d - foe.radius - player.radius - SHORT);
  return { dir, go, lift: Math.min(POUNCE.top, go * POUNCE.rise), share: Math.min(1, go / def.range) };
}

const preview = new DashPreview('pounce');
/** half the width of the way shown through the air (m) */
const ARC_HALF = 0.34;

/** Where he would leap for the aim at `target`, everyone he would take down there, and what he does to the big ones. */
function showLeap(player: Player, def: Def, target: Vec3 | null, dt: number): void {
  if (!target) { preview.show(player, def, null, dt); return; }
  const foe = quarry(player, def, target), from = { x: player.pos.x, z: player.pos.z };
  const near = !!foe && awayFrom(player, foe) < POUNCE.near;
  // (nobody there to leap onto: the way to the aim all the same, red)
  const way = wayTo(player, target), aimed = Math.min(def.range, Math.hypot(target.x - from.x, target.z - from.z));
  const { dir, go, lift } = foe ? leapOnto(player, def, foe) : { dir: way, go: aimed, lift: Math.min(POUNCE.top, aimed * POUNCE.rise) };
  const far = Math.max(0.6, go), to = { x: from.x + dir.x * go, z: from.z + dir.z * go };
  const long = !!foe && awayFrom(player, foe) >= POUNCE.far;
  // (as `fellBefore` takes them: an elite stands, and a boss too under a short leap)
  const before = near || !foe ? [] : foesBefore(player, to.x, to.z, dir).map((one) => one.foe)
    .filter((one) => one === foe || (!one.hero && (!one.boss || long)));
  // (said once, over the nearest of them: over each, the words ran into one another)
  const small = before.filter((one) => isLight(player, one)), felled = small.length > 1 ? `Knockdown ×${small.length}` : 'Knockdown';
  preview.show(player, def, {
    ground: wedgeGround(to, Math.atan2(dir.x, dir.z), POUNCE.fells.arc, POUNCE.fells.reach),
    over: leapGround({ from, way: dir, far, half: ARC_HALF }, lift),
    struck: foe && !before.includes(foe) ? [foe, ...before] : before,
    says: (one) => (near ? 'Too close' : one.boss ? (long ? 'Interrupt' : null) : one === small[0] ? felled : one.hero || one.def.dummy || isLight(player, one) ? null : 'Stun'),
    at: { x: to.x, y: groundHeight(to.x, to.z) + 1.1, z: to.z },
    blocked: near || !foe,
  }, dt);
}

/** Whether a leap `go` m long and `lift` m high clears what stands on its way: under his feet he passes over it, and into anything
 *  taller he's stopped as he would be on foot. */
function clears(from: Vec3, dir: Vec3, go: number, lift: number): boolean {
  for (let on = 0.4; on < go; on += 0.4) {
    const k = on / go, x = from.x + dir.x * on, z = from.z + dir.z * on;
    if (propTopAt(x, z) > groundHeight(from.x, from.z) + lift * 4 * k * (1 - k)) return false;
  }
  return true;
}

/** Where he comes down before `foe` along `dir`: as the leap was aimed, not where its last frame carried him (up to 0.3 m on, by the frame
 *  rate, and one at the edge of his reach was struck though the preview left it out), or where he stands if something held him short. */
function landedAt(player: Player, foe: Enemy, dir: Vec3): { x: number; z: number } {
  const short = foe.radius + player.radius + SHORT, x = foe.pos.x - dir.x * short, z = foe.pos.z - dir.z * short;
  return Math.hypot(player.pos.x - x, player.pos.z - z) < 0.7 ? { x, z } : player.pos;
}

/** The rest of the leap aimed `SHORT` from the foe's body where it is now, along the leap's way, never back: aimed at
 *  where it stood as he sprang, he landed inside a foe that walked at him (an adversarial review). */
function steer(dash: { vx: number; vz: number; t: number; dur: number }, player: Player, foe: Enemy, dir: Vec3): void {
  const left = dash.dur - dash.t;
  if (left <= 1e-3) return;
  const gap = Math.hypot(foe.pos.x - player.pos.x, foe.pos.z - player.pos.z) - foe.radius - player.radius - SHORT;
  const speed = Math.max(0, gap) / left;
  dash.vx = dir.x * speed;
  dash.vz = dir.z * speed;
}

const skill: InstantSkill = {
  anim: 'pounce',
  dashes: true,
  hits: (def) => [{ per: 'foe', base: (def as Def).damage, type: 'physical', note: 'both fists as he lands' }],
  // (from the owner: "lets disable pounce if <2m distance")
  canCast(player, def, target) {
    const foe = quarry(player, def as Def, target);
    if (foe && awayFrom(player, foe) < POUNCE.near) return 'Too close';
    return foe !== null;
  },
  aim: (player, def, target, dt) => showLeap(player, def as Def, target, dt),
  // (every game leaps onto the one it was let go on)
  settle: (player, def, target) => quarry(player, def as Def, target)?.pos.clone() ?? target,
  cast(player, rawDef, target) {
    const def = rawDef as Def;
    const foe = quarry(player, def, target);
    if (!foe) return;
    const p = player.pos;
    const { dir, go, lift, share: far } = leapOnto(player, def, foe), long = awayFrom(player, foe) >= POUNCE.far;
    // (a short leap takes less time than a long one, `least` s at no way at all up to `leap` at its whole reach: every
    // leap took the long one's time, and a hop onto a foe a step off hung in the air, from play: "pounce time should
    // be shorter if distance is shorter". The landing's hold with it, so the pose's shares of the two stay the same)
    const dur = POUNCE.least + (POUNCE.leap - POUNCE.least) * far, hold = POUNCE.after * dur / POUNCE.leap;
    let down = false, trailed = false;
    // (blood-red ribbons off him along the arc, as Bloodrush's)
    const leaping = (): boolean => !down && player.dash?.anim === 'pounce';
    sfx.pounce(true); sfx.grunt(player.frenzy / FRENZY.cap);
    const high = lift / POUNCE.top;
    springOff(p.clone(), dir);
    springBreaks(player, { x: p.x, z: p.z }, dir, high);
    // (he faces the way he leaps: cast over a punch held charged, the cast kept his body on the way it faced, and he
    // landed with the foe off to his side, his punch let go past it)
    player.facing = Math.atan2(dir.x, dir.z);
    carrySpeed(player, Math.min(1, go / def.range), G.time + dur + POUNCE.carry);
    // (open: his other skills are cast in the air, Wrath above all)
    player.startDash(dir, go / dur, dur, {
      anim: 'pounce', hold, lift, open: true, rips: rawDef.ripsThrough,
      // (over the heads of those between, and over what's lower than his leap: at twice the reach there is often something)
      parts: true, through: clears(p, dir, go, lift),
      step: () => {
        const dash = player.dash;
        if (!trailed) { trailed = true; rushWake(player, dir, leaping, WAKE_HANGS); }
        if (player.local && dash) leapView(Math.min(1, dash.t / dash.dur), dash.t - dash.dur, dash.lift, player.eyes);
        if (dash && dash.t < dash.dur) {
          const k = dash.t / dash.dur;
          airTrail(player.pos, dir, lift * 4 * k * (1 - k), go / dur);
          fistsBurn(player, high * Math.min(1, Math.max(0, (k - 0.35) / 0.3)));
        }
        if (!down && dash && dash.t < dash.dur && foe.alive) steer(dash, player, foe, dir);
        if (down || !dash || dash.t < dash.dur) return;
        // the landing: his weight on it, the dust thrown out round them, and the foe staggered by it
        down = true;
        const came = landedAt(player, foe, dir);
        comeDown(player.pos.clone(), dir, lift);
        landingBreaks(player, { x: player.pos.x, z: player.pos.z }, dir, high);
        if (player.local) addShake(0.34 + 0.2 * high);
        sfx.pounce(false);
        // (his two fists meeting on it from both sides, the model's: a blow into its body, what it kills thrown
        // back off it)
        const dx = foe.pos.x - player.pos.x, dz = foe.pos.z - player.pos.z, far = Math.hypot(dx, dz) || 1;
        if (!foe.alive || far > REACH + foe.radius) { fellBefore(player, came, dir, long); return; }
        const blow = { dir: { x: dx / far, z: dz / far }, lift: 0.15, at: 0.8 };
        const sharp = punchSharp({ step: 0, swipe: 0 })(far - foe.radius);
        const dealt = hitEnemy(foe, def.damage, { by: player, skill: def, sharp, tags: def.tags, type: 'physical', from: player.pos, blow });
        // (one from each side)
        for (const side of [-1, 1]) fistMark(player, foe, Math.max(player.frenzy, FRENZY.slam), 1.5, side * 1.6);
        sfx.punchLand(0, player.frenzy / FRENZY.cap);
        fellBefore(player, came, dir, long);
        if (dealt > 0) gainFrenzy(player, def.frenzy ?? 0);
      },
    });
  },
};

export default skill;
