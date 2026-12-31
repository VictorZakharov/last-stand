// Global tuning knobs. Class/enemy/item specifics live in their own data files.
import type { DamageType } from '../types';

export const CAMERA = {
  fov: 38,
  distance: 30,        // units from focus point
  pitch: 1.08,         // radians above the horizon at zoom 1 and beyond
  closePitch: 0.62,    // pitch when fully zoomed in (more cinematic)
  follow: 7,           // follow stiffness
  minZoom: 0.22,
  runZoom: 0.8,        // start a run about two wheel steps closer than zoom 1
  lobbyZoom: 0.45,     // closer view while in the lobby
  maxZoom: 1.7,
  zoomStep: 1.12,      // multiplicative zoom per mouse-wheel notch
  orbitSpeed: 0.006,   // radians of camera yaw per pixel of middle-drag
  // the close views (V cycles top-down, third person, first person): mouse look, aim at the crosshair
  lookSpeed: 0.0025,   // radians per pixel of mouse movement
  third: { fov: 55, boom: 4.6, minBoom: 2.4, maxBoom: 8, side: 0.55, pitch: 0.28, minPitch: -0.45, maxPitch: 1.2 },
  first: { fov: 66, pitch: 0.1, minPitch: -1.2, maxPitch: 1.3 },
  switchTime: 0.45,    // seconds to glide from one view to the next
  aimRange: 24,        // how far ahead the crosshair aims when it points above the floor
};

export const ARENA = {
  radius: 26.6,        // walkable radius (wall inner face is at ~28.3)
  daisHalf: 5.2,       // half-size of the raised central dais
  daisHeight: 0.35,
};

// Damage type colors used by VFX and floating numbers.
export const DAMAGE_COLORS: Record<DamageType, number> = {
  arcane: 0x5dffa8,
  cold: 0x8fd8ff,
  fire: 0xff8a3c,
  lightning: 0x9fb2ff,
  physical: 0xffffff,
  vitality: 0xd060ff,
};
/** A hit's number by its type: arcane is the mage's plain damage, white as the others' physical is (green, his
 *  numbers read as something other than a hit); the elements keep their colours. */
export const NUMBER_COLORS: Record<DamageType, number> = { ...DAMAGE_COLORS, arcane: 0xffffff };

export const RUN = {
  countdown: 3.5,             // seconds before each wave starts
  healOnContinue: 1.0,        // fraction of max health restored when continuing (every cooldown ends too)
  energyOnContinue: 1.0,      // fraction of max energy restored when continuing
  stores: { inventory: 40, stash: 40 }, // what the hero carries (I), and the village chest's stash
  scorePerKill: 10,
  multiplierMax: 5,
  multiplierDecay: 4.5,       // seconds without a kill before the multiplier drops a step
  killsPerMultiplier: 12,
};

/** Shield block: after a block the shield needs `recovery` seconds before it can block again.
 *  Raised, it blocks every hit within `arc` radians of the facing with no recovery, until a hit
 *  bigger than it can hold breaks the guard: the character staggers for `guardBreak` seconds, able
 *  to move but not to block, attack or cast. */
/** a drawn shot counts as drawn to full from this share of its draw's time: its arrowhead glints, the crosshair is
 *  bold, and Lancewood Shot strikes harder */
export const FULL_DRAW = 0.98;

export const BLOCK = { recovery: 0.7, arc: 1.4, guardBreak: 1.5 };

/** Co-op: party size, reviving a downed teammate, and how much more the arena throws at a party. */
/** how far round his middle a hero's body keeps off what's round it (m) */
export const HERO_RADIUS = 0.45;

/** How the foes in a hero's way slow him (entities/crowdDrag.ts), every class alike, as he walks, casts or holds a
 *  channel (a skill made to tear through a crowd, `SkillDef.ripsThrough`, passes it by): each foe within `reach` (m) of
 *  his body's edge presses on him by how close it is (all of it touching) and how far it lies ahead of the way he
 *  goes (`side` of it beside him, none behind), times its bulk, the area of its body against a `body` m foe's (a
 *  husk or an imp 1, a thornling 0.7, a mossback 3.4, a brute 7.1), `most` at the most (a boss). Their load takes his
 *  speed down towards `least` of it (a pack never holds him still), by e^-(`per` load): a husk ahead leaves him 0.73
 *  of his speed, a brute 0.37 (`lab drag`). His drag eases to what the crowd asks in `ease` s, as a body leans into a
 *  press, never snapping. */
export const CROWD_DRAG = { reach: 0.5, side: 0.3, body: 0.3, most: 8, per: 0.55, least: 0.35, ease: 0.15 };

/** A small foe's blow follows its hero (entities/enemyAI.ts `melee`): one `upTo` m round its middle or less (a husk,
 *  an imp, a thornling, a mossback, an elite of theirs; not a brute's 0.8 or a hulk's 0.75, planted for their blows)
 *  walks on after him through its swing at `pace` of its speed, while he's past `keep` of its reach, so only a hero who
 *  outruns it gets out of the blow. Stood still for its swing, a hero walking or spinning past was out of reach by the
 *  time it landed. */
export const STRIKE_MOVING = { upTo: 0.6, pace: 0.85, keep: 0.7 };

/** Foes keep their own room (world/collision.ts `separateEnemies`, entities/enemyAI.ts `seek`; from the owner:
 *  "enemies should not be able to group up in a blob... faster enemies should run around bigger enemies towards the
 *  player"): their bodies pushed apart `passes` times a frame, so a pack pressing on one spot stands as a ring of
 *  bodies, not a heap; and a foe goes round one ahead of it within `look` m that isn't getting out of its way (going
 *  its way at under `gives` of its own speed: a brute, a foe striking, one held up), on the side it already leans to,
 *  `margin` m clear, as round a prop: a pack comes round the front ones and closes on the hero from the sides. */
export const FOE_SPACE = { passes: 3, look: 3, gives: 0.7, margin: 0.1 };

/** The lone Sword keeps a foe this much further off than its body (m): chest to chest, there was no room to swing it, and
 *  a skeleton's ribs stood inside his. */
export const SWORD_ROOM = 0.65;

/** Foes' fire is friendly to no one (entities/enemyAI.ts; from the owner: "enemy friendly fire on... this includes
 *  bosses"): a foe's bolt that meets another foe on its way strikes it, and a slam strikes every other foe in its
 *  ring, for `share` of what it would deal a hero; dealt where the fight is simulated. A shooter fires only with its
 *  line to the hero clear of other foes by `clear` m past both bodies (and of props, as ever), and with no clear line
 *  steps aside to find one: strafing `reposition` s one way before it tries the other. A co-op room's host may set
 *  another share before opening it (`least` to `most`, in `step`s; from the owner: "add enemy friendly fire slider
 *  too... will default to 100%"; combat/foeFire.ts): at none, foes' fire passes each other by. */
export const FRIENDLY_FIRE = { share: 1, least: 0, most: 1, step: 0.05, clear: 0.1, reposition: 1.2 };

/** Heroes' fire in a co-op run (game/friendlyFire.ts; from the owner: "lets add friendly fire for players too... on
 *  by default", "a slider.... default to 50%... min 0 (no damage), max 100%"): a hero's skill that meets a partner
 *  deals him `share` of its damage unless the room's host set another before opening it (`least` to `most`, in
 *  `step`s), his armour, block and ward as against any blow, and nothing else (no daze, freeze, knock or carry).
 *  A hit is held to `PVP.hitMost` of his life and a second's to twice that, and lost where he stood `PVP.dodged` m
 *  from where its striker saw him, as a duel's. */
export const HERO_FIRE = { share: 0.5, least: 0, most: 1, step: 0.05 };

/** What vines rooting a body do to it (the ranger's Snarebloom Arrow, `SnareDef`): a rooted foe takes `taken` more
 *  from every hit (from the owner's design, #1056: "+25% damage from every source"); a partner rooted in co-op takes
 *  that times the room's friendly fire share more from the foes' (from the owner: "increase damage taken from foes as
 *  a fraction of 25%"). */
export const ROOTED = {
  taken: 0.25,
  /** the longest a partner's word may root the local hero for (s), whatever it says: a full draw's */
  longest: 2.5,
};

export const COOP = {
  /** the most a room holds, all in the village at once; past `steadyPlayers` its host is told it's experimental (from
   *  the owner: "make it possible to create rooms for up to 64 players, but anything above 8 will say experimental") */
  villagePlayers: 64,
  /** the most a room holds as played and measured: a room opened for more is said to be experimental */
  steadyPlayers: 8,
  /** the most in one home at once, its owner and his guests */
  homePlayers: 8,
  maxPlayers: 4,
  /** the longest the host's countdown holds for a guest still readying its run (s): from play, "readying the fight for
   *  slower device takes forever, and first wave already launched, we should display waiting for player instead.. and
   *  dont deploy the wave" */
  waitForGuests: 120,
  /** seconds a downed player lasts before bleeding out (the clock stops while a teammate raises them), and a
   *  teammate's hold (E) to raise them */
  bleedOut: 25,
  reviveTime: 2.3,
  /** how close the teammate must stand (m), the health they get back, and a moment untouchable */
  reviveRange: 2.4,
  reviveLife: 0.35,
  reviveGuard: 1.5,
  /** state updates sent per second */
  sendRate: 20,
};

/** Trading banked gear between two players of a room, in the lobby (net/trade.ts, ui/trade.ts). */
export const TRADE = {
  /** the most items a side may put in an offer (the window shows them all without scrolling) */
  most: 12,
  /** how long an ask waits for its answer before it's let go (s) */
  askFor: 20,
};

/** A duel, hero against hero (game/duel.ts; #406). */
export const PVP = {
  /** the share of a skill's damage a hero takes from it: the skills are tuned for foes of many times a hero's life,
   *  and at their full worth most killed a hero in a blow or two; the same for everyone, its damage over time too. Half
   *  (#854, from play: "players currently deal too little damage to each other and have too much health, making fights
   *  last too long": at a quarter every duel took twice as long; no single hit takes more than `hitMost` of his life) */
  damage: 0.5,
  /** the share of a freeze's, a daze's or a carry's time a hero is held for, and how long after it ends before he can
   *  be held again (s), so one hero is never held from one hold into the next */
  hold: 0.5,
  holdRest: 2.5,
  /** how fast a charge shoves a hero it meets (m/s, dying away as a knock does): shoved, never carried */
  shove: 9,
  /** a chilled hero's pace, as a chilled foe's */
  chill: 0.6,
  /** a round: the count before it (s), its longest (s: then the side with more of its life left takes it), the pause
   *  after it (s), and how long a fall waits for the other side's before the round is judged (s: both down is a draw) */
  countdown: 3,
  roundTime: 120,
  between: 3.5,
  trade: 0.4,
  /** how long the match's result stands, counted down on it, before every game goes back to the village (s) */
  result: 10,
  /** where a side stands as a round begins: this far in from its gate (m), two of a side this far apart */
  fromGate: 4,
  apart: 2.2,
  /** what a hit is held to where it lands, whatever its sender says: at most this share of the struck hero's life,
   *  at most this many hits a second from one hero (a channel's ticks are the most a skill sends), and none from a
   *  hero shown further than this from where the struck hero stands on his own screen (m: he blinked or dashed away) */
  hitMost: 0.6,
  hitsPerSecond: 40,
  dodged: 5,
  /** Healing Draughts a hero may drink in a round */
  draughts: 1,
};

/** Co-op pings (game/ping.ts): what a player shows the party, and for how long. */
export const PING = {
  /** how long a ping shows (s), fading in and out over its ends */
  life: 6,
  fadeIn: 0.15,
  fadeOut: 1,
  /** the least time between a player's pings (s): a new one replaces the last */
  gap: 0.4,
  /** every ping's ring (m), a spot's or a foe's alike, whatever the foe's size (from play: "do not increase radius,
   *  just have same size for all, do not have the option to change size of radius when pinging") */
  radius: 0.9,
  /** a foe pinged when the aim is this near its body (m), on the minimap this near its middle */
  foeNear: 1.2,
  mapFoeNear: 1.6,
  /** a touch held this long on the minimap shows the ping it would make (s), placed as the finger moves and made as it
   *  lifts; moved this far before then (css px), it's no long press */
  longPress: 0.5,
  pressSlop: 12,
  /** the ripple running out over a ping's ring, once this often (s: slower than 1.5 a second, never a flash) */
  ripple: 1.2,
};

/** Co-op text chat (net/chat.ts, ui/chat.ts). */
export const CHAT = {
  /** the most characters a message holds (the relay takes 64 KB a message: far more), and the most lines (Shift+Enter
   *  breaks one: from play, "we need multiline support for this") */
  most: 200,
  lines: 6,
  /** the lines kept, and how many show at once while the box is shut */
  keep: 50,
  shownShut: 6,
  /** how long the chat shows after the last thing happened in it (a line came, the box was opened or typed in), and
   *  how long it then takes to fade (s): all of it at once (from play: "make it disappear after some time if no
   *  activity... you don't type, and no one else sends a new message") */
  idle: 10,
  fade: 0.8,
  /** a player's messages: at most `burst` within `per` s, the rest dropped (on its own game and on every other's,
   *  the relay's caps, 400 messages and 1 MB a second a socket, far over it) */
  burst: 5,
  per: 5,
};

/**
 * What a party of 1 to `COOP.maxPlayers` meets, against one hero alone: the foes in a wave (`foes`), the life on each
 * (`life`, a boss's summons too) and on a boss (`boss`), and the foes that may stand at once (`alive`, added to the
 * wave's own most, `WAVES.maxAlive`, never past its cap). A wave's whole life is `foes * life`, a share more for each
 * hero than one alone meets (1.08 for two, as it was; 1.12 for three, 1.13 for four), as the others are there to
 * raise one who falls; the count grows slower than the heroes and the life faster, so four meet 2.5 times the foes
 * and the frame stays within the crowd's budget (`WAVES.maxAlive`'s cap). A boss is one foe each hero strikes, so its
 * life follows the heroes closer: 0.68 to 0.75 of each one's share. Four by the old rule per player (0.6 more foes,
 * 0.35 more life) met 5.7 times one hero's wave, 1.4 times each one's share.
 */
export const PARTY = {
  foes: [1, 1.6, 2.1, 2.5],
  life: [1, 1.35, 1.6, 1.8],
  boss: [1, 1.5, 2.1, 2.7],
  alive: [0, 4, 7, 10],
};

/** What a party of `n` heroes meets (`PARTY`'s row for it, one hero's below one, four's above four). */
export function partyScale(n: number): { foes: number; life: number; boss: number; alive: number } {
  const i = Math.max(0, Math.min(PARTY.foes.length - 1, Math.round(n) - 1));
  return { foes: PARTY.foes[i], life: PARTY.life[i], boss: PARTY.boss[i], alive: PARTY.alive[i] };
}

/** How a kill throws its body (combat/fling.ts): the speed any kill gives it (m/s, enough to topple it) and the most
 *  the overkill adds, at an overkill of `full` times its life, rising by its share to the power `curve` (the first
 *  share of a life adds the most); a foe's `knockbackResist` takes `stand` of it away and a boss keeps `boss` of it;
 *  how much of the drive goes up, and where on the body a blow lands (0 the feet, 1 the top), when a skill doesn't say. */
export const FLING = { base: 1.6, most: 10, full: 1.5, curve: 0.6, stand: 0.6, boss: 0.35, lift: 0.3, at: 0.6 };

/** A foe killed ducked into the ground (entities/evade.ts) falls limp at once only if it was sunk no deeper than
 *  `limpUpTo` (m): deeper, it comes up out of the ground as a duck's end brings it (`rises`), then goes limp
 *  (entities/corpse.ts). Let fall limp from under the floor, the floor pushed every point up out of it at once, and in
 *  verlet a push is a speed: a Sporecaller shot as it ducked flew 6.8 m up (from play: "it will fly high up, it should
 *  not (he's not a charged spring)"); left to fall in the ground, it tipped over out of sight ("now mushroom
 *  disappears completely when killed in its mushroom form"). `lab evade`'s last line; its canary sets each. */
export const DUCKED_DEATH = { limpUpTo: 0.1, rises: true };

/** What a charge does with the foes it meets (entities/carry.ts): how far clear of the hero's body it carries each
 *  (m); how fast it throws one on ahead as it stops, along the ground and up (m/s); how far across the charge it
 *  fans them out (a share of the way on) and how far back each tips in the air, and is bent as it is driven (rad; one that can
 *  fall is folded `folded` s into its fall instead, and `leans`, each turned up to `turns` and
 *  rolled up to `rolls` its own way, and one at his side turned `faces` and bent `bends` in to him); how fast (`scoops`, s) and how high (`hoists`, m) it scoops one he can throw off its feet, the one straight
 *  before him the most, one at his side `wings` of that less, and how far it `bobs`; its skid on landing (a share
 *  of its throw) and its daze then (s); and how fast an elite or a boss is shoved on instead (m/s), dazed as long.
 *  The fallen in its way (a body it killed among them) are driven on before it: each part of one as far as `reach`
 *  ahead of the hero's body and `wide` either side of it (m: as wide as what it meets, past the foe's own size), and
 *  as high as `high`, gripped `grip` hard (/s) to go
 *  `ahead` faster than he does (m/s), slowed with him as he skids, and thrown on as the living are as he stops.
 *  A foe rides until the charge stops as its game plays it, or its clock says so, `late` s past that at most. */
export const CARRY = {
  gap: 0.24, throw: 6, lift: 5, fan: 0.55, tilt: 1.1, driven: 0.75, folded: 0.17, uneven: 0.085, leans: 0.14, turns: 0.5, rolls: 0.24, faces: 0.7, bends: 0.45, beat: 21, jolts: 0.2, skid: 0.5, daze: 0.7, shove: 4,
  scoops: 0.14, hoists: 0.5, wings: 0.65, bobs: 0.05,
  reach: 1.1, wide: 1.6, high: 2.4, grip: 30, ahead: 1.5, late: 0.5,
};

/** Rending Cleave's cuts in class data and on the wire. The pose and sound follow the same choice. */
export const CLEAVE = { OPEN: 0, RETURN: 1, DRIVE: 2, WHEEL: 3 } as const;
/** Cleave can break an ordinary foe's attack. Leave time for it to fight back. */
export const CLEAVE_STAGGER = {
  light: 0.22, finish: 0.35, heavy: 0.44,
  lightRecovery: 1.55, heavyRecovery: 3.6,
} as const;

/** A stab from behind (`HitOpts.stab`, the Sword's poke): `damage` times as much, from anywhere within `arc` (radians)
 *  either side of straight behind the foe, whatever it was doing (from the owner: "permanent not specific to a chained
 *  attack, will help in coop"). None on a boss, as no headshot is. */
export const BACKSTAB = { damage: 3, arc: (70 * Math.PI) / 180 };

/** A side cut of the Sword held `held` seconds or more knocks a foe round by `turn` (rad), enough that a poke from where
 *  the hero stands is in its back, throws it `push` times as hard and stuns it for `stun` s. One heavier than he can throw
 *  turns `heavy` as far. Not the same foe again for `again` s. Stabbed in the back while stunned, it's stunned `after` s
 *  more. A poke throws `stab` times as hard as a cut. */
export const OPENED = { held: 0.333, turn: 2.6, stun: 1.2, heavy: 0.5, again: 3.6, push: 3.1, after: 0.7, stab: 2.8 } as const;

/** Turnabout, one weapon and a hand free (combat/skills/turnabout.ts): the step in lasts `steps` s, to `arm` m from the foe's edge
 *  (`step` m with none in reach), the hand has it at `grabs` s if its edge is within `holds` m, and the whole lasts `lasts` s. It's
 *  stunned for `stun` s, one heavier than he can throw `heavy` of that, its back open to one blow of his for `open` s, and once it's turned (`turns` s) it's sent off till its edge is `leaves` m away. */
export const TURNABOUT = { steps: 0.22, step: 0.9, arm: 0.56, aside: 0.4, drags: 0.8, draws: 0.7, grabs: 0.24, holds: 1.35, leaves: 1.05, turns: 0.36, shows: 0.14, lasts: 0.76, stun: 1.5, heavy: 0.55, open: 1.7 };

/** Pressure is a fraction of the defender's poise. A Brute can absorb
 *  two ordinary Mace blows. A Husk can be staggered by an opening cut. */
export const POISE = {
  recover: 0.21, light: 0.34, heavy: 1.32, warrior: 1,
  dual: 0.36, blade: 0.42, mace: 0.51, great: 0.57, maul: 0.68,
  finish: 1.65, rear: 1.24, strike: 0.46,
} as const;

/** A slam breaks the chain. Glancing blows cost at most 60 ms of attack
 *  time each. Count recovery from contact so a pack can't chain the effect. */
export const CLEAVE_HURT = {
  interrupt: 0.32, brace: 1.25,
  slow: 0.2, lostPace: 0.6, slowRecovery: 0.52,
} as const;

/** Twin Fangs' timing (s), the skill's (combat/skills/twinFangs: its lunge and its two strikes) and the warrior's cuts
 *  keyed to it (entities/models/warrior): the lunge, the follow-through standing after it (with none, the two cuts
 *  were over before the eye caught them), the right blade's strike from the press and the left's after it. A dual
 *  wielder's basic attack cuts every 0.3 s; the fangs 0.36 s apart, at 0.27 and 0.63 s of 0.9, were the owner's "too
 *  slow": "both hits in a rapid succession", "faster than regular LMB" (`lab hits twinFangs --than cleave`). */
export const FANGS = { lunge: 0.25, hold: 0.35, first: 0.2, apart: 0.15 };

/** Frenzy, the warrior's with both hands empty (#400, combat/frenzy.ts): his fists' hits build it, up to `cap` stacks
 *  (`unchained` under Unchained). Each stack quickens his attacks by `haste` % (his casting speed), heals back `leech`
 *  % of the damage he deals and adds `frail` % to the damage he takes. `wait` s after his last hit landed it decays a
 *  stack every `every` s. Wrath's slam takes from `slam` stacks, its quake from `quake`. First takes, for tuning in
 *  play. */
/** A punch's clean hit: a fist lands hardest at the end of its reach, the arm all but straight, so a foe whose edge is
 *  `from` to `to` m from his middle takes `bonus` more of a punch (Savage Fists', Rampage's); one crowding him, the
 *  arm still bent, or at the reach's edge takes it plain (from play: "we need to add punch damage bonus for optimal
 *  distance") */
/** Rampage building as it's held: `perPunch` more of its damage, and of the Energy it drains, for each of its punches
 *  that has landed on a foe, up to `most` more (20 punches); a punch every `pace` s at its own pace, quicker with his
 *  haste (from play: "lets also change rampage to deal 5% more damage every second and burning 5% more energy as well,
 *  up to 50%"; then "lets increase rampage max damage boost to 100% , and match energy drain +100% too"; then "change
 *  rampage to +5% a punch, not a second", "only landed punches ofc", "and landed on enemy, not on props") */
export const RAMPAGE = { perPunch: 0.05, most: 1, pace: 0.2 };

export const CLEAN_HIT = { from: 0.5, to: 1.0, bonus: 0.3 };

/** What his body puts behind a punch of Savage Fists (from play: "if moving towards target, punch should land
 *  harder, also if swiping from the direction of attack with mouse (stationary) it should hit even harder, those 2
 *  should stack"): `step` more of its damage walking straight at the foe at his full pace, less by how far off that
 *  way or how much slower; `swipe` more with the aim swung `turn` rad or more through the wind-up the way the
 *  punching hand travels (a cross's from his right to his left, a jab's from his left to his right), less for a
 *  smaller swing. Added together, over a clean hit's. A punch is thrown with the hand his turning is behind while
 *  he turns `lead` rad/s or faster as it starts (from play: "warrior should choose to attack with the hand that is
 *  most beneficial for the current momentum, automatically... so he might strike with same hand multiple times"),
 *  else with each in turn. Each of the three also sharpens the punch (from play: "for LMB
 *  performing a technique should increase critical hit chance too"): `crit` points of a hundred more chance of a
 *  critical hit for a clean hit, a full step and a full swing, the step's and the swing's by their shares, added
 *  together. First takes, for tuning in play. */
// (`swipe` 0.75, where 0.4 at first: from play, "lets increase bonus from direction swipe")
export const PUNCH_DRIVE = { step: 0.25, swipe: 0.75, turn: 0.5, lead: 1.2, crit: { clean: 10, step: 10, swipe: 15 } };

/** Savage Fists held (from play: "lets remove autoattack on LMB, hold mouse = charge strike (pull back) (2sec
 *  charge), release = strike (should apply all modifiers previously discussed) 2sec charge is a separate modifier
 *  ..... user should be able to keep clicking too, for short strikes", "2sec charged strike should give 0.5sec stun
 *  on enemies"): a full charge lands `full` times a click's punch, less by how far it was charged, over every other
 *  modifier; charged to the full it dazes what it hits for `stun` s (not an elite or a boss). `swing`: the time a
 *  punch's swing of the aim is read over (s). First takes, for tuning in play. */
export const PUNCH_CHARGE = { full: 4, stun: 0.5, swing: 0.25 };

/** Half the breadth of a Savage Fists punch (m): its line and one this far to either side are tried against a
 *  foe's body as drawn. A punch strikes what its fist meets on the way it's thrown, not what stands in an arc before
 *  him (from play, of a fist thrown past a dummy that stood beside it: "this should be no hit ... and it crits
 *  somehow"). */
export const PUNCH_WIDE = 0.07;

/** His bare fists' guard (from play: "leaving guard on (idle fists) should decrease damage from frontal arc while
 *  held, by 30% (similar to raised shield)", "when player idle in 3rd person he should raise hands if enemies are
 *  attacking him"): up for `after` s after he last struck or was hurt, and while a foe is within `near` m of him;
 *  while it's up and he isn't striking, a blow from his front (`BLOCK.arc`) does `less` less. */
// (`less` 0.5, where 0.3 at first, and `charging` while he holds a punch charged, one fist left in its guard: from
// play, "increase damage block to 50% when fists are in guard mode.... from 30% and make it 25% when charging a
// punch")
export const FIST_GUARD = { less: 0.5, charging: 0.25, after: 4, near: 4 };

// (`regen`: how much more Health Regeneration a full Frenzy gives, `regenUnchained` the most stacks Unchained lets him
// have, 15, while it runs; each times the regeneration his gear gives, from play: "lets also add +100% health regen on
// max frenzy", "health regen bonus should be multiplicative with gear bonuses", "and +200% when unchained and max
// frenzy")
export const FRENZY = {
  cap: 10, unchained: 15, haste: 5, leech: 1, frail: 2, wait: 2, every: 0.5,
  slam: 5, quake: 10, regen: 1, regenUnchained: 2,
};

/** Pounce's timing (s), the skill's (combat/skills/pounce) and the warrior's pose keyed to it
 *  (entities/models/warriorFists): the leap, whatever its length; how long the landing holds him after it, before
 *  his next cast; and how long it staggers what he lands on. How high a leap goes for each metre (m), at most
 *  `top`. */
// (the leap 0.4 s, where 0.3: up to 1.3 m up and down again in 0.3 s he was shot along a rail, from play: "we still
// need to move the jump in 3rd person look more convincing")
// (`slam`: how much harder Wrath lands cast in the leap or within `carry` s of its landing, at a leap of its whole
// reach, less for a shorter one, from play: "it should be possible to cast wrath just before landing after pounce,
// which should increase its damage (from speed)")
// (`leap` is its longest's time, a leap of its whole reach; a shorter one takes less, down to `least`)
// (its reach doubled to 16 m, from the owner: "he needs to leap higher to compensate for increased range". Eight metres still
// take 0.4 s, sixteen 0.64)
// (`fells`: those before him as he lands are knocked down, from the owner: "lets knock down all enemies in 120 degree frontal arc
// with the target, relative to direction of jump": how far from him (m) and how wide (rad).
// One too big to throw is stunned `pin` s and drops what it was doing, a boss drops it with no stun: "big foe like brute should be
// briefly stunned... boss action should also be interrupted, but no stun".
// A boss only by a leap of `far` m or more: "boss should be only interrupted if pounce landed from afar, when its <8 meters he
// should not be interrupted". And none under `near` m: "lets disable pounce if <2m distance". Both to the foe's body.)
export const POUNCE = { leap: 0.64, least: 0.16, after: 0.16, pin: 0.8, near: 2, far: 8, rise: 0.21, top: 3.2, slam: 0.5, carry: 0.35, fells: { reach: 4, arc: (120 * Math.PI) / 180 } };
