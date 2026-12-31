// The warrior's Colossus Form as the game plays it (combat/colossusState.ts, docs/agents/colossus-form.md): cast by
// its key, he grows to his size over its time and no faster, blows hurt him less and nothing stuns him, his blows are
// slams that reach further, each step he walks throws a foe at his feet off it (within its reach), and at its end
// everything is as it was before it: his model's scale, his blows, the camera, what a blow takes, the stun. No
// pipeline is first asked for in it. Every warrior skill there was before it is still his, on the keys it was.
import { Vec3 } from './sceneApi.ts';
import { armsLens } from './inFrame';
import type { Lab, Pictured, Report } from './lab';
import type { Fixture } from './lab';
import { G } from '../../../src/state';
import { COLOSSUS } from '../../../src/data/colossusForm';
import { FORM } from '../../../src/combat/colossusState';
import { hitMost } from '../../../src/combat/hitMost';
import type { Enemy } from '../../../src/entities/enemy';
import { boomScaleNow } from '../../../src/core/renderer';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { defaultLoadout } from '../../../src/loot/loadout';
import type { Player } from '../../../src/entities/player';
import type { SkillKey } from '../../../src/types';
import { YARD } from '../../../src/data/village';
import { toggleMenuStowed } from '../../../src/ui/menus';
import { earnTrialSkill } from './cast';
import { buildHotbar } from '../../../src/ui/hud';

/** `fixture`: the set-up's options from the command line; `pictures`: the moments pictured as the player sees them;
 *  `canary`: `size`, his size left a tenth over his own at the end, or `bound`, his hits held to the slams' bound
 *  out of the form too (as every warrior's was before the review); each must be caught. */
export interface ColossusFormOptions {
  fixture: Fixture;
  film?: boolean;
  pictures: boolean;
  canary: 'size' | 'bound' | null;
}

type Check = (condition: boolean, message: string) => void;

/** the key it's bound to (data/classes/warrior.ts) and the key whose blow is read as a slam (Rending Cleave) */
const KEY: SkillKey = '4';
const BLOW_KEY: SkillKey = '3';
/** every warrior skill there was before it (main's, f69d11487): none may be taken away */
const BEFORE = [
  'cleave', 'raiseShield', 'crescent', 'twinFangs', 'tempest', 'bullRush', 'powerStrike', 'ironBellow', 'potion',
  'savageFists', 'pounce', 'rampage', 'bloodrush', 'wrath', 'unchained',
];
/** each key's default before it, as the armed and bare-handed loadouts had them */
const DEFAULTS: Partial<Record<SkillKey, string>> = {
  '1': 'tempest',
  '2': 'bullRush',
  '3': 'powerStrike',
  '4': 'ironBellow',
};
/** frames of the lab's clock a second */
const FPS = 60;
/** s walked each way, forward and back */
const WALK_EACH_WAY = 1.25;
/** frames the lab's reads' floating words (Stunned, Block) are left to fade before a picture */
const FADE_FRAMES = 90;
/** a blow read through the hero's own `takeDamage`, its share in the form against out of it */
const BLOW = 200;

/** What reaches him of a blow of `BLOW` now, compared with the same blow out of the form: taken, blocked and warded
 *  together (a shield's block is a chance a hit, which would make two reads differ), struck from behind him (no
 *  fists' guard). */
function blowTaken(hero: Player): number {
  hero.guardUntil = 0;
  hero.life = hero.stats.maxLife;
  const behind = hero.pos.clone().add(new Vec3(-Math.sin(hero.facing) * 2, 0, -Math.cos(hero.facing) * 2));
  const hit = hero.takeDamage(BLOW, 'physical', behind);
  hero.life = hero.stats.maxLife;
  return hit ? hit.taken + hit.blocked + hit.absorbed : 0;
}

/** Whether a stun of a second takes now (cleared after). */
function stuns(hero: Player): boolean {
  hero.stun(1);
  const stunned = hero.stunned;
  hero.stunnedUntil = 0;
  return stunned;
}

/** What's read of him out of the form, to hold its end to: `bound` the most a co-op host deals of his reported hit on
 *  `foe` (`hitMost`). */
interface Plain {
  scale: number; range: number | undefined; damage: number | undefined; castTime: number; taken: number; boom: number;
  bound: number;
}

function readPlain(hero: Player, foe: Enemy): Plain {
  const blow = hero.skillAt(BLOW_KEY)!;
  return {
    scale: hero.model.root.scale.x, range: blow.def.range, damage: blow.def.damage, castTime: blow.def.castTime,
    taken: blowTaken(hero), boom: boomScaleNow(), bound: hitMost(hero, foe),
  };
}

/** A foe far off his steps and slams, whose bound on his hits is read (`hitMost` reads its weak spot alone). */
async function boundFoe(lab: Lab, hero: Player): Promise<Enemy> {
  const foe = lab.spawnFoe('husk', hero.pos.clone().add(new Vec3(-9, 0, -9)));
  await lab.until(() => !foe.spawning, 300, 'the far husk never rose');
  return foe;
}

/** Every warrior skill there was is still his, and each key's default is as it was. */
function checkSkillsKept(hero: Player, check: Check): string {
  const impls = new Set(hero.cls.skills.map((s) => s.impl));
  for (const impl of BEFORE) check(impls.has(impl), `the warrior lost ${impl}`);
  check(impls.has('colossusForm'), 'the warrior has no Colossus Form');
  const loadout = defaultLoadout(hero.cls);
  for (const [key, impl] of Object.entries(DEFAULTS)) {
    check(loadout[key as SkillKey] === impl, `key ${key}'s default is ${loadout[key as SkillKey]}, not ${impl}`);
  }
  return `${BEFORE.length} skills kept, defaults on 1 to 4 as they were`;
}

/** Binds it on its key and casts it (its cost and cooldown cleared first): the warrior's Trial skill, earned for the
 *  page first where it's locked (data/trialRewards.ts; `lab trialreward` reads the lock). */
function cast(hero: Player, check: Check): void {
  if (hero.locked('colossusForm')) earnTrialSkill('colossusForm');
  hero.loadout[KEY] = 'colossusForm';
  hero.cooldowns.delete('colossusForm');
  hero.energy = hero.stats.maxEnergy;
  const form = hero.skillAt(KEY);
  if (form?.def.impl !== 'colossusForm') throw new Error(`no Colossus Form on ${KEY}: ${form?.def.impl}`);
  check(hero.tryCast(form, KEY, hero.pos.clone().add(new Vec3(0, 0, 3))), `Colossus Form refused (${hero.refused})`);
}

/** The foe a step throws: a husk at his feet, its place before the step and the most it moved after. */
async function stepOnHusk(lab: Lab, hero: Player, check: Check): Promise<string> {
  const at = hero.pos.clone().add(new Vec3(1.2, 0, 0.6));
  const husk = lab.spawnFoe('husk', at);
  await lab.until(() => !husk.spawning, 300, 'the husk never rose');
  const life = husk.life;
  const from = husk.pos.clone();
  const f = hero.colossus!;
  // (a step as his walk would take it: the stride walked, the last step long ago)
  f.walked = FORM.stride;
  f.stepAt = -Infinity;
  let most = 0;
  await lab.step(Math.round(0.5 * FPS), () => ({}), () => {
    most = Math.max(most, Math.hypot(husk.pos.x - from.x, husk.pos.z - from.z));
  });
  const dealt = life - husk.life;
  check(dealt > 0 || !husk.alive, 'a step struck nothing of a husk at his feet');
  check(most > 0.2, `a step moved a husk at his feet ${most.toFixed(2)} m`);
  // (thrown its knock and no more: a metre over it at most, for its own walk)
  check(most < COLOSSUS.stepKnock + 1, `a step threw a husk ${most.toFixed(2)} m`);
  return `a step: ${dealt.toFixed(0)} dealt to a husk at his feet, thrown ${most.toFixed(2)} m`;
}

/** Steps he walks: never two within `stepEvery`, and some as he walks. */
async function walkSteps(lab: Lab, hero: Player, check: Check): Promise<string> {
  const times: number[] = [];
  let last = hero.colossus!.stepAt;
  const noteStep = (): void => {
    const at = hero.colossus?.stepAt ?? last;
    if (at !== last) {
      times.push(at);
      last = at;
    }
  };
  // (there and back, so he ends where he stood, out in the open for the slam's picture)
  await lab.step(Math.round(WALK_EACH_WAY * FPS), () => ({ keys: ['w'] }), noteStep);
  await lab.step(Math.round(WALK_EACH_WAY * FPS), () => ({ keys: ['s'] }), noteStep);
  check(times.length >= 1, `2.5 s walked in the form took ${times.length} steps`);
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  check(
    gaps.every(g => g >= COLOSSUS.stepEvery - 1e-6),
    `steps came ${gaps.map(g => g.toFixed(2)).join(', ')} s apart`
  );
  return `walked 2.5 s: ${times.length} steps, ${gaps.length ? Math.min(...gaps).toFixed(2) : '-'} s apart at least`;
}

/** The moment pictured as the player sees it, when asked. */
async function shoot(
  lab: Lab,
  options: ColossusFormOptions,
  moments: Pictured[],
  label: string,
  notes: string[] = []
): Promise<void> {
  if (options.pictures) moments.push(await lab.screen(label, notes));
}

/** In and out of the form in the third view: its growth, what it changes, its steps and slams, and its end. */
async function checkForm(lab: Lab, options: ColossusFormOptions, check: Check, moments: Pictured[]): Promise<string[]> {
  // Leave room for the full-length front view between the warrior and the arena wall.
  await lab.setup({ at: [12, 16], ...options.fixture, view: options.fixture.view ?? 'third' });
  const hero = lab.player;
  const foe = await boundFoe(lab, hero);
  // (the old bound: every warrior's hits held to the slams', in the form or not)
  if (options.canary === 'bound') hero.slamsUntil = Infinity;
  const plain = readPlain(hero, foe);
  check(stuns(hero), 'a stun out of the form never took');
  await lab.step(FADE_FRAMES);
  const late = PIPELINES.late;
  cast(hero, check);
  // (the cast's own time before the form: it starts as the cast fires)
  await lab.until(() => !!hero.colossus, 120, 'the form never started');
  const f = hero.colossus!;
  if (options.canary === 'size') f.base *= 1.1;
  const base = options.canary === 'size' ? plain.scale : f.base;
  // (its growth: never past its size, and there within its time and a frame)
  const growth: number[] = [];
  await lab.step(
    Math.round((COLOSSUS.grow + 0.1) * FPS),
    () => ({}),
    () => growth.push(hero.model.root.scale.x / base)
  );
  const grown = hero.model.root.scale.x / base;
  check(Math.abs(grown - COLOSSUS.scale) < 1e-3, `grown ${grown.toFixed(3)} times his size, not ${COLOSSUS.scale}`);
  const halfway = growth[Math.round((COLOSSUS.grow * FPS) / 2) - 1];
  check(
    halfway > 1.2 && halfway < COLOSSUS.scale - 0.2,
    `halfway through its growth he was ${halfway.toFixed(2)} times`
  );
  check(
    growth.every((g, i) => i === 0 || g >= growth[i - 1] - 1e-9),
    'his size fell as he grew'
  );
  // (the camera's boom eased out after him)
  await shoot(lab, options, moments, 'eruption');
  await lab.step(45);
  await shoot(lab, options, moments, 'grown: third person', [`${grown.toFixed(2)} times his size`]);
  if (options.pictures) {
    moments.push(
      lab.picture('grown armour', ['front', 'left', 'back'], ['the whole form'], { focus: 'hips', distance: 9.4 })
    );
    moments.push(
      lab.picture('grown helm', ['front', 'leftHigh'], ['the visor and shoulders'], {
        focus: 'neck',
        distance: 4.6,
      })
    );
  }
  // (what it changes)
  check(hero.healthCap === hero.stats.maxLife * 2 && f.health === hero.stats.maxLife, 'missing extra Health bar');
  const taken = blowTaken(hero);
  check(
    Math.abs(taken / plain.taken - COLOSSUS.taken) < 0.02,
    `a blow took ${(taken / plain.taken).toFixed(2)} of it out of the form`
  );
  check(!stuns(hero), 'a stun took in the form');
  const blow = hero.skillAt(BLOW_KEY)!;
  check(
    blow.def.range === (plain.range ?? 0) * COLOSSUS.slamReach || plain.range === undefined,
    `its blow reached ${blow.def.range}`
  );
  check(
    blow.def.damage === (plain.damage ?? 0) * COLOSSUS.slamDamage || plain.damage === undefined,
    `its blow dealt ${blow.def.damage}`
  );
  const boundIn = hitMost(hero, foe);
  check(
    Math.abs(boundIn / plain.bound - COLOSSUS.slamDamage) < 1e-9,
    `a host's bound on his hits ${(boundIn / plain.bound).toFixed(3)} times his own in the form, not ` +
    `${COLOSSUS.slamDamage}`
  );
  await lab.step(FADE_FRAMES);
  check(boomScaleNow() > 1.5, `the camera's boom ${boomScaleNow().toFixed(2)} times its own in the form`);
  const step = await stepOnHusk(lab, hero, check);
  await shoot(lab, options, moments, 'a step: third person');
  const walked = await walkSteps(lab, hero, check);
  // (a slam: his blow cast at the ground ahead)
  hero.energy = hero.stats.maxEnergy;
  hero.tryCast(hero.skillAt('mouse2')!, 'mouse2', hero.pos.clone().add(new Vec3(0, 0, 2)));
  await lab.until(() => !!hero.casting?.fired, 3 * FPS, 'the slam never landed');
  await lab.step(6);
  await shoot(lab, options, moments, 'a slam: third person');
  // (its end: the shell falling, then nothing of it left)
  const ends = f.until;
  await lab.until(() => G.time >= ends + COLOSSUS.shrink * 0.4, 12 * FPS, 'the form never ended');
  await shoot(lab, options, moments, 'its end: third person', ['the shell falling off him']);
  await lab.until(() => !hero.colossus, 2 * FPS, 'the form never finished ending');
  const lasted = G.time - f.from;
  check(hero.healthCap === hero.stats.maxLife && hero.healthNow === hero.life, 'temporary Health survived the form');
  // (a host still takes his hits as slams' a moment after: reported from his game, they come a little late)
  const heard = hitMost(hero, foe);
  check(heard === boundIn, `a host's bound on his hits as the form ended ${heard}, not the slams' ${boundIn}`);
  await lab.until(() => G.time >= hero.slamsUntil, (COLOSSUS.heardFor + 1) * FPS, 'his hits stayed slams\' after it');
  await lab.step(1);
  const after = readPlain(hero, foe);
  check(after.scale === plain.scale, `his size after it ${after.scale} against ${plain.scale} before`);
  check(
    after.range === plain.range && after.damage === plain.damage && after.castTime === plain.castTime,
    `his blow after it ${after.range} m, ${after.damage}, ${after.castTime} s; before ${plain.range}, ` +
    `${plain.damage}, ${plain.castTime}`
  );
  check(after.taken === plain.taken, `a blow after it took ${after.taken}, before ${plain.taken}`);
  check(after.boom === plain.boom, `the boom's scale after it ${after.boom}`);
  check(after.bound === plain.bound, `a host's bound on his hits after it ${after.bound}, before ${plain.bound}`);
  check(stuns(hero), 'a stun after it never took');
  const late2 = PIPELINES.late - late;
  check(late2 === 0, `${late2} pipelines first asked for in the form`);
  return [
    `grown ${grown.toFixed(2)}x in ${COLOSSUS.grow} s (halfway ${halfway.toFixed(2)}x); a blow taken x` +
    `${(taken / plain.taken).toFixed(2)}; ` +
      `no stun; its blow ${blow.def.range ?? '-'} m, ${blow.def.damage ?? '-'}`,
    `a host's bound on his hits: ${(boundIn / plain.bound).toFixed(2)}x his own in the form, his own before and ` +
      `${COLOSSUS.heardFor} s after`,
    step,
    walked,
    `lasted ${
      lasted.toFixed(2)
    } s to its last crumb; after it: size, blow, blow taken, camera and stun as before; late pipelines ${
      late2
    }`,
  ];
}

/** Through his eyes: the view rises by its share alone, and comes back down. */
async function checkEyes(lab: Lab, options: ColossusFormOptions, check: Check, moments: Pictured[]): Promise<string> {
  await lab.setup({ ...options.fixture, view: 'first' });
  const hero = lab.player;
  const before = hero.model.root.scale.x;
  cast(hero, check);
  await lab.until(() => !!hero.colossus, 120, 'the form never started through his eyes');
  await lab.step(Math.round((COLOSSUS.grow + 0.2) * FPS));
  const k = hero.model.root.scale.x / before;
  const wanted = 1 + (COLOSSUS.scale - 1) * COLOSSUS.eyes;
  check(Math.abs(k - wanted) < 1e-3, `through his eyes grown ${k.toFixed(3)}, not ${wanted.toFixed(3)}`);
  await shoot(lab, options, moments, 'grown: first person');
  await lab.step(FPS);
  await shoot(lab, options, moments, 'gauntlets: first person');
  const guard = Object.values(hero.model.hands!).map(hand => {
    const p = hand.f[1].j[0].getWorldPosition(new Vec3()).project(armsLens());
    const position = [p.x, p.y, p.z].map(n => n.toFixed(2)).join(',');
    check(Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1, `guard knuckle off screen at ${position}`);
    return position;
  });
  check(
    hero.tryCast(hero.skillAt('mouse0')!, 'mouse0', hero.pos.clone().add(new Vec3(0, 0, 3))),
    'first person grab refused'
  );
  await lab.step(13);
  await shoot(lab, options, moments, 'grip: first person');
  const ends = hero.colossus!.until;
  await lab.until(() => G.time >= ends + COLOSSUS.shrink * 0.4, 12 * FPS, 'the form never ended');
  await shoot(lab, options, moments, 'its end: first person');
  await lab.until(() => !hero.colossus, 2 * FPS, 'the form never finished ending');
  check(
    hero.model.root.scale.x === before,
    `through his eyes his size after it ${hero.model.root.scale.x} against ${before}`
  );
  return `through his eyes ${k.toFixed(2)}x, guard knuckles at ${guard.join(' and ')}, back to his own`;
}

/** Exercise both temporary bindings against living enemies and check their actual
 * displacement. A hit that merely paints the shockwave cannot pass. */
async function checkMoves(lab: Lab, options: ColossusFormOptions, check: Check, moments: Pictured[]): Promise<string> {
  await lab.setup({ ...options.fixture, at: [-10, -9.5], facing: Math.PI / 2, view: 'third' });
  const hero = lab.player;
  const at = (x: number, z: number) => hero.pos.clone().add(new Vec3(x, 0, z));
  const husk = lab.spawnFoe('husk', at(2, 0), { maxLife: 10000 });
  const brute = lab.spawnFoe('brute', at(0, 4), { maxLife: 10000 });
  const other = lab.spawnFoe('husk', at(-2, 0), { maxLife: 10000 });
  const foes = [husk, brute, other];
  await lab.until(() => foes.every(e => !e.spawning), 240, 'giant attack foes never rose');
  for (const e of foes) {
    e.cd = 99;
    e.daze(6);
  }
  cast(hero, check);
  await lab.step(48);
  const grip = hero.skillAt('mouse0')!, quake = hero.skillAt('mouse2')!;
  check(grip.def.impl === 'colossusGrip' && quake.def.impl === 'colossusQuake', 'temporary moves missing');
  for (const s of [grip, quake]) check(!s.def.cooldown && !s.def.cost, 'giant attack costs resources');
  const aim = at(5, 0);
  husk.pos.copy(at(2, 0));
  brute.pos.copy(at(0, 4));
  check(hero.tryCast(grip, 'mouse0', aim), 'grab refused');
  const knuckles = hero.model.hands!.R.f[0].j[0];
  await lab.step(13, () => ({ aim }));
  const open = knuckles.quaternion.clone();
  if (options.pictures)
    moments.push(
      lab.picture('molten reach', ['front', 'right', 'left', 'below'], ['grip opening'], {
        focus: 'handR',
        distance: 3.4,
      })
    );
  await lab.step(14, () => ({ aim }));
  check(open.angleTo(knuckles.quaternion) > 0.35, 'grab never curled the index finger');
  check((husk.carried?.grip?.lift ?? 0) > 0.5, 'small foe never lifted');
  await shoot(lab, options, moments, 'giant grip');
  if (options.pictures)
    moments.push(lab.picture('giant lift', ['left'], ['hand and captive'], { focus: 'hips', distance: 11 }));
  await lab.step(19, () => ({ aim }));
  check(!!husk.tossed && husk.life < husk.maxLife, 'no throw or damage');
  await shoot(lab, options, moments, 'giant throw');
  await lab.step(14);
  brute.pos.copy(at(2, 0));
  check(hero.tryCast(grip, 'mouse0', aim), 'repeat attack refused');
  await lab.step(28, () => ({ aim }));
  check(
    !brute.carried && !brute.tossed && brute.knock.x > 0 && brute.life < brute.maxLife,
    'brute was not punched back'
  );
  await lab.step(28);
  brute.pos.copy(at(0, 6));
  husk.pos.copy(at(0, -6));
  other.pos.copy(at(-2, 0));
  other.dazed = 0;
  check(hero.tryCast(quake, 'mouse2', aim), 'quake refused');
  await lab.step(36, () => ({ aim }));
  if (options.pictures)
    moments.push(
      lab.picture('faultbreaker fists', ['front', 'rightHigh', 'below'], ['closed gauntlets'], {
        focus: 'handR',
        distance: 4.8,
      })
    );
  await lab.step(12, () => ({ aim }));
  await shoot(lab, options, moments, 'molten slam');
  check(!!other.tossed && other.tossed.vx < 0, 'slam did not launch a small foe outwards');
  await lab.until(() => !other.tossed, 90, 'slam never landed');
  check(other.dazed > 0, 'no stun on landing');
  const hp = hero.stats.maxLife;
  hero.guardUntil = 0;
  hero.ward = null;
  hero.blockCd = 1;
  hero.frenzy = 0;
  hero.life = hp;
  const behind = hero.pos.clone().add(new Vec3(-Math.sin(hero.facing) * 2, 0, -Math.cos(hero.facing) * 2));
  hero.takeDamage(hp * 1.5, 'physical', behind);
  check(hero.life === hp && Math.abs(hero.healthNow - hp * 1.1) < 0.01, 'first hit bypassed the armour');
  hero.takeDamage(hp * 0.5, 'physical', behind);
  check(
    hero.alive && hero.healthNow === hero.life && Math.abs(hero.life - hp * 0.8) < 0.01,
    'incorrect damage after armour broke'
  );
  return `small foe thrown, heavy foe punched back, slam launched and stunned. ${hp * 2} raw damage left ` +
    `${hero.healthNow} of ${hp} Health`;
}

async function checkYard(lab: Lab, check: Check): Promise<string> {
  await lab.abandonRun();
  toggleMenuStowed(true);
  const hero = lab.player;
  hero.place(new Vec3(YARD.x, 0, YARD.z), YARD.turn);
  await lab.step(10);
  const base = hero.model.root.scale.x;
  cast(hero, check);
  await lab.step(9 * FPS);
  check(!!hero.colossus?.practice && hero.model.root.scale.x > base * 1.9, 'yard form expired');
  check(hero.tryCast(hero.skillAt(KEY)!, KEY), 'yard toggle refused');
  await lab.step(FPS);
  check(!hero.colossus && hero.model.root.scale.x === base, 'yard toggle did not restore size');
  cast(hero, check);
  await lab.step(FPS);
  check(!!hero.colossus, 'yard form did not restart');
  hero.place(new Vec3(0, 0, 0), 0);
  await lab.step(2);
  check(!hero.colossus && hero.model.root.scale.x === base, 'still a giant outside the yard');
  return 'yard form held beyond 8 s, toggled off, recast, and cleared at the fence';
}

/** Colossus Form, cast and played out as the player does. */
export async function colossusForm(lab: Lab, options: ColossusFormOptions): Promise<Report> {
  if (lab.player.cls.id !== 'warrior') throw new Error('colossusForm needs --class warrior');
  await lab.reduceMotion(false);
  try { return options.film ? await filmForm(lab, options.fixture) : await playForm(lab, options); }
  finally { await lab.reduceMotion(true); }
}

/** A continuous fight in the game's camera. Keep the pack live so the footage
 * shows real approach, lift, flight, landing and recovery, including the HUD. */
async function filmForm(lab: Lab, fixture: Fixture): Promise<Report> {
  const view = fixture.view ?? 'third';
  await lab.setup({ at: [-10, -9.5], facing: Math.PI / 2, ...fixture, view });
  const hero = lab.player;
  if (hero.locked('colossusForm')) earnTrialSkill('colossusForm');
  hero.loadout[KEY] = 'colossusForm';
  buildHotbar(hero);
  const ahead = (d: number, side: number) => hero.pos.clone().add(new Vec3(
    Math.sin(hero.facing) * d + Math.cos(hero.facing) * side, 0,
    Math.cos(hero.facing) * d - Math.sin(hero.facing) * side));
  const aim = ahead(11, 0);
  const pack = [[8, 0], [11, -2.6], [12, 2.3], [13, 0.6], [11, 4.5], [10, -4.7]]
    .map(([d, side]) => lab.spawnFoe('husk', ahead(d, side), { maxLife: 360 }));
  lab.spawnFoe('brute', ahead(13, -2));
  await lab.until(() => pack.every(e => !e.spawning), 200, 'pack never rose');
  lab.letWavesCome();
  G.run!.phase = 'fighting';
  const moments: Pictured[] = [], problems: string[] = [];
  const moves = new Map<number, SkillKey>([[10, KEY], [48, 'mouse0'], [81, 'mouse2'], [133, 'mouse0']]);
  let lifted = false, thrown = false, slammed = false;
  for (let i = 0; i < 165; i++) {
    const key = moves.get(i);
    if (key && !hero.tryCast(hero.skillAt(key)!, key, aim)) problems.push(`frame ${i}: refused ${key}`);
    await lab.step(1, () => ({
      aim,
      sight: view === 'first' ? aim : undefined,
      keys: i > 110 && i < 145 ? ['w'] : [],
    }));
    // screen advances the second tick of each pair.
    moments.push(await lab.screen(`colossus${view}-${i}`));
    if (i < 81) {
      lifted ||= pack.some(e => !!e.carried?.grip);
      thrown ||= pack.some(e => !!e.tossed);
    } else if (i > 101 && i < 129) slammed ||= pack.filter(e => e.tossed).length >= 2;
  }
  if (!hero.colossus || !lifted || !thrown || !slammed)
    problems.push(`form ${!!hero.colossus}, lift ${lifted}, throw ${thrown}, slam ${slammed}`);
  return { text: `${view} Colossus fight`, problems, moments };
}

async function playForm(lab: Lab, options: ColossusFormOptions): Promise<Report> {
  const problems: string[] = [];
  const check: Check = (condition, message) => { if (!condition) problems.push(message); };
  const moments: Pictured[] = [];
  const kept = checkSkillsKept(lab.player, check);
  const form = await checkForm(lab, options, check, moments);
  const eyes = await checkEyes(lab, options, check, moments);
  const moves = await checkMoves(lab, options, check, moments);
  const yard = await checkYard(lab, check);
  return { text: [kept, ...form, eyes, moves, yard].join('\n'), problems, moments };
}
