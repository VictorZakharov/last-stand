// The game's sound effects rendered to WAV files (tools/lab `sound`): a scene of a skill as the player hears it (a
// bolt cast again and again as a held button casts it, each bursting on a foe; a channel's charge, its hold and its
// release), played into an OfflineAudioContext as the game plays it (`playInto` in src/core/audio.ts: the same
// master, compressor and hall), each call at its moment. Each is measured: its peak and any sample not a number, its
// loudest half second against the other heroes' sounds, its level every tenth of a second, the share of it above the
// bass a laptop can't play, its most tonal peak (a note standing over its noise, which the music hears as a second
// tune: #413's "the background music gets duplicated"), the nodes it made and its silence once it's over.
import type { Report } from './lab';
import { effectsOutput, playClip, playInto, sfx } from '../../../src/core/audio';
import { playSpinet } from '../../../src/furniture/game/spinet';
import { HOLLIS_STEMS } from '../../../src/core/hollisScore';
import { HEARTH } from '../../../src/game/hearthHandoff';
import { KEY_AT, KEY_SCENE } from '../../../src/game/keyScene';
import { DOVE_CUES } from '../../../src/core/sounds/dove';
import { songTimes } from '../../../src/core/sounds/birds';
import { rainPreview } from './rainPreview';
import { Clip } from '../../../src/core/clips';
import {
  centroidOf, decibels, levelsOf, loudestOf, mono, peakOf, shareAbove, spectrumOf, tonalPeak, wavBytes,
} from './soundMeasure';

/** Effects and capture settings for rendering sound files. */
export interface SoundOptions {
  /** the scenes rendered, by name (`SCENES`), or any sound of the game's played once */
  sounds: string[];
  /** plant faults the measures must catch: a note under the first scene, held and never stopped */
  canary: boolean;
  /** the owner's recorded clips fetched first, as a hero with their skill has them (false: their stand-ins) */
  clips: boolean;
}

/** A call at a moment of a scene: the first of `sound`'s names the game has (a sound renamed since), with `args`;
 *  what it returns (a held sound's stop) kept as `keep`. Or a kept stop called. `optional`: a sound an older game
 *  (the other side of an `--ab`) didn't have and played nothing for, skipped there quietly, as its stop is. */
interface Cue {
  at: number;
  sound?: string[];
  args?: unknown[];
  keep?: string;
  stop?: string;
  optional?: boolean;
}

/** A scene: its cues, and the stretch its spectrum is taken over (a channel's hold). It renders until the hall's
 *  ring after its last cue has died away (`RING`). */
interface Scene {
  what: string;
  cues: Cue[];
  duration?: number;
  score?: (ctx: OfflineAudioContext) => Promise<void>;
  held?: [number, number];
  /** the loudest its loudest half second may be (dB), where a sound must stay under the music */
  most?: number;
}

/** Splintering Bolt's cast pace (s, `castTime`), and its bolt's flight to a foe a few metres off and its splits' */
const BOLT_PACE = 0.34;
const BOLT_FLIGHT = 0.3;
const SPLIT_FLIGHT = 0.25;
/** Void Lance's portal (s, `opening`) and how long the scene holds the beam out */
const LANCE_OPENS = 0.75;
/** the Deepstone Guardian's beam's warning (s: its `telegraphs.beam.warn` in src/data/foes/deepstone.ts) */
const DEEPSTONE_WARN = 1.9;
const LANCE_HELD = 4;
/** Cinderburst's cast pace (s, `castTime`) and its orb's flight to a foe */
const CINDER_PACE = 1.02;
const CINDER_FLIGHT = 0.4;
/** Stormcall's time to a full charge (s, `draw`), its arc's flight, and a tap's charge */
const STORM_CHARGES = 3;
const STORM_FLIGHT = 0.3;
const STORM_TAP = 0.03;
/** a tapped Stormcall's pace (s: its least draw and its cast's time) */
const STORM_TAP_PACE = 0.45;
/** how long the scene holds Lifethread's beam (s) */
const THREAD_HELD = 5;

/** A bolt's cues: cast at `at`, bursting on a foe and splitting, each split bursting on another (`hits` false: it
 *  flies to its range and is gone). */
function boltCues(at: number, hits: boolean): Cue[] {
  const cast: Cue = { at, sound: ['bolt'] };
  if (!hits) return [cast];
  const burst = at + BOLT_FLIGHT;
  return [
    cast,
    { at: burst, sound: ['boltBurst', 'boltHit'], args: [true] },
    { at: burst + SPLIT_FLIGHT, sound: ['boltBurst', 'boltHit'], args: [false] },
    { at: burst + SPLIT_FLIGHT + 0.04, sound: ['boltBurst', 'boltHit'], args: [false] },
  ];
}

/** The warrior's paces (s): Rending Cleave's swing with a shield, a great weapon and a blade in each hand (its
 *  `castTime`, the blow `FIRES` of the way in), Steel Tempest's turns a second with one and with a great weapon
 *  (`spin` over a turn), Bull Rush's brace and run, Power Strike's gathering, Twin Fangs' cuts. */
const FIRES = 0.55;
const CLEAVE_PACE = [0.3, 0.42, 0.6];
const TEMPEST_TURNS = [15 / (Math.PI * 2), 15 / (Math.PI * 2), 10.5 / (Math.PI * 2)];
const TEMPEST_HELD = 3;
const RUSH = { brace: 0.16, run: 0.42 };
const STRIKE_GATHERS = 1.35;
const FANGS = { first: 0.2, apart: 0.15 };
/** his fists' paces (s): Savage Fists' punch and the share of it the fist lands at (its `castTime`, `fireAt`) */
const PUNCH = { pace: 0.24, fires: 0.5 };

/** Rending Cleave held: three swings at a weapon's pace (`heft`: 0 a blade in each hand, 1 a one-hander, 2 a great
 *  weapon), each biting. */
function cleaveCues(heft: number): Cue[] {
  const pace = CLEAVE_PACE[heft];
  return [0, 1, 2].flatMap((swing) => [
    { at: swing * pace, sound: ['cleave'], args: [pace * FIRES, heft, swing % 2 ? -1 : 1] },
    { at: swing * pace + pace * FIRES, sound: ['cleaveBite'], args: [heft] },
  ]);
}

/** Steel Tempest held `TEMPEST_HELD` s and let go, its blades biting every 0.4 s. */
function tempestCues(heft: number): Cue[] {
  const bites = Array.from({ length: 6 }, (_, bite) => ({
    at: 0.4 + bite * 0.4,
    sound: ['tempestBite'],
    args: [heft],
  }));
  return [
    { at: 0, sound: ['tempest'], args: [TEMPEST_TURNS[heft], heft], keep: 'spin' },
    ...bites,
    { at: TEMPEST_HELD, stop: 'spin' },
  ];
}

/** Savage Fists' pace at full Frenzy against none: 5% quicker a stack (`FRENZY.haste`) */
const HOT_HASTE = 1.5;

const WARRIOR: Record<string, Scene> = {
  cleave: { what: 'Rending Cleave held with a one-hander: three swings, each biting', cues: cleaveCues(1) },
  cleaveGreat: { what: 'Rending Cleave held with a great weapon: three swings, each biting', cues: cleaveCues(2) },
  cleaveDual: { what: 'Rending Cleave held with a blade in each hand: three swings, each biting', cues: cleaveCues(0) },
  fangs: {
    what: 'Twin Fangs: the lunge and its two cuts, each biting',
    cues: [
      { at: 0, sound: ['fangs'], args: [FANGS.first, FANGS.apart] },
      { at: FANGS.first, sound: ['fangBite'], args: [0] },
      { at: FANGS.first + FANGS.apart, sound: ['fangBite'], args: [1] },
    ],
  },
  crescent: {
    what: 'Thunder Crescent: the swing down, the strike into the ground, its lightning on two foes',
    cues: [
      { at: 0, sound: ['crescentSwing'], args: [0.33] },
      { at: 0.33, sound: ['crescent'] },
      { at: 0.55, sound: ['crescentArc'] },
      { at: 0.75, sound: ['crescentArc'] },
    ],
  },
  shield: {
    what: 'Raise Shield: two blows caught on the raised shield (raised, it plays nothing), then the guard broken',
    cues: [
      { at: 0.6, sound: ['shieldBlock'] },
      { at: 1.3, sound: ['shieldBlock'] },
      { at: 2.1, sound: ['guardBreak'] },
    ],
  },
  tempest: {
    what: `Steel Tempest held ${TEMPEST_HELD} s with a one-hander, biting, and let go`,
    cues: tempestCues(1),
    held: [1, TEMPEST_HELD],
  },
  tempestGreat: {
    what: `Steel Tempest held ${TEMPEST_HELD} s with a great weapon, biting, and let go`,
    cues: tempestCues(2),
    held: [1, TEMPEST_HELD],
  },
  bullRush: {
    what: 'Bull Rush: the brace, the push-off, two footfalls, a foe met, the stop',
    cues: [
      { at: 0, sound: ['bullRush'], args: [RUSH.brace, RUSH.run] },
      { at: RUSH.brace, sound: ['bullLaunch'] },
      { at: RUSH.brace + RUSH.run / 3, sound: ['bullStep'], args: [1] },
      { at: RUSH.brace + RUSH.run / 2, sound: ['bullHit'] },
      { at: RUSH.brace + RUSH.run * 2 / 3, sound: ['bullStep'], args: [-1] },
      { at: RUSH.brace + RUSH.run, sound: ['bullLand'] },
    ],
  },
  powerStrike: {
    what: `Power Strike: gathered ${STRIKE_GATHERS} s, landed`,
    cues: [
      { at: 0, sound: ['strikeCharge'], args: [STRIKE_GATHERS], keep: 'gather' },
      { at: STRIKE_GATHERS, sound: ['strike'], args: [1] },
    ],
  },
  powerStrikeEarly: {
    what: 'Power Strike cut short as it gathers',
    cues: [
      { at: 0, sound: ['strikeCharge'], args: [STRIKE_GATHERS], keep: 'gather' },
      { at: 0.7, stop: 'gather' },
    ],
  },
  bellow: {
    what: 'Iron Bellow: the cry, then two blows taken on its shields',
    cues: [{ at: 0, sound: ['bellow'] }, { at: 1.6, sound: ['wardHit'] }, { at: 2.2, sound: ['wardHit'] }],
  },
  draught: { what: 'Healing Draught drunk', cues: [{ at: 0, sound: ['draught'] }] },
  // (both hands empty, #400: his fists' skills)
  fists: {
    what: 'Savage Fists held: six punches at its pace, the left then the right, each landing',
    cues: [0, 1, 2, 3, 4, 5].flatMap((punch) => [
      { at: punch * PUNCH.pace, sound: ['punch'], args: [PUNCH.pace * PUNCH.fires, punch % 2 ? 1 : -1] },
      { at: punch * PUNCH.pace + PUNCH.pace * PUNCH.fires, sound: ['punchLand'], args: [punch % 2 ? 1 : -1] },
    ]),
  },
  fistsHot: {
    what: 'Savage Fists at full Frenzy: six punches at its quicker pace, the third and sixth with a grunt',
    cues: [0, 1, 2, 3, 4, 5].flatMap((punch) => {
      const pace = PUNCH.pace / HOT_HASTE, way = punch % 2 ? 1 : -1, grunts = punch % 3 === 2;
      const lands = punch * pace + pace * PUNCH.fires;
      return [
        { at: punch * pace, sound: ['punch'], args: [pace * PUNCH.fires, way] },
        { at: lands, sound: ['punchLand'], args: [way, 1] },
        ...(grunts ? [{ at: lands, sound: ['grunt'], args: [1] }] : []),
      ];
    }),
  },
  wrath: {
    what: 'Wrath\'s slam: the fists brought down, his breath forced out',
    cues: [{ at: 0, sound: ['pound'], args: [0] }, { at: 0, sound: ['grunt'], args: [1.2] }],
  },
  bloodrush: { what: 'Bloodrush from brace to impact', cues: [
    { at: 0, sound: ['bloodrush'], args: [0.1, 0.27] }, { at: 0.29, sound: ['punchLand'], args: [0, 1] },
  ] },
  pounce: { what: 'Pounce takeoff and landing', cues: [
    { at: 0, sound: ['pounce'], args: [true] }, { at: 0.54, sound: ['pounce'], args: [false] },
  ] },
  unchained: { what: 'Unchained: his roar', cues: [{ at: 0, sound: ['roar'] }] },
  frenzyFull: { what: 'Frenzy come to its full: his heart', cues: [{ at: 0, sound: ['frenzyFull'] }] },
};

/** The ranger's paces (s, `data/classes/ranger.ts`): each drawn shot's time to full draw and what follows its
 *  release, an arrow's flight to a foe some 15 m off, Hailfletch's volley (its draw, what follows, its arrow's rise
 *  to the split and its shower's fall), the Strawman's rise, stand and sinking. */
const NOCK = { draw: 1.1, after: 0.9 };
const BRIAR = { draw: 1.3, after: 0.95 };
const LANCEWOOD = { draw: 1.5, after: 0.95 };
const ARROW_FLIGHT = 0.25;
const HAIL = { draw: 0.9, after: 0.8, rise: 0.4, fall: 0.47, arrows: 24, spread: 0.12 };
const STRAW = { rise: 0.3, stands: 3, sink: 0.45 };
/** the share of what follows a shot at which the next arrow is on the string (`RELOADED_AT` in skills/ranger.ts) */
const RELOADED = 0.7;

/** A drawn shot's cues from `at`: the bow drawn `draw` s (`heavy`: a sheaf or a lancewood shaft) and held `held` s
 *  more at full (its glint as it comes there), then `loose` played and the next arrow nocked. An older game drew in
 *  silence and nocked in silence. Returns the cues and when it's loosed. */
function drawnShot(
  at: number,
  pace: { draw: number; after: number },
  heavy: number,
  held: number,
  loose: Cue
): { cues: Cue[]; loosed: number } {
  const loosed = at + pace.draw + held;
  const cues: Cue[] = [
    { at, sound: ['bowDraw'], args: [pace.draw, heavy], keep: `draw${at}`, optional: true },
    { at: at + pace.draw * 0.97, sound: ['bowReady'] },
    { at: loosed, stop: `draw${at}`, optional: true },
    { ...loose, at: loosed },
    { at: loosed, sound: ['nock'], args: [pace.after * RELOADED], optional: true },
  ];
  return { cues, loosed };
}

/** Nockshot held to full and let go three times: into a foe twice, then into the ground. */
function nockshotCues(): Cue[] {
  return [0, 1, 2].flatMap(shot => {
    const { cues, loosed } = drawnShot(shot * (NOCK.draw + 0.3 + NOCK.after), NOCK, 0, 0.3, {
      at: 0,
      sound: ['bow'],
      args: [1],
    });
    const lands: Cue =
      shot < 2
        ? { at: loosed + ARROW_FLIGHT, sound: ['arrowHit', 'boltHit'], args: [1] }
        : { at: loosed + ARROW_FLIGHT * 1.6, sound: ['arrowLand'], args: ['earth'], optional: true };
    return [...cues, lands];
  });
}

/** Nockshot loosed as soon as it can be, four times (its least draw, half of full): into the ground, a foe, a log,
 *  and off a stone. */
function nockshotQuickCues(): Cue[] {
  const draw = NOCK.draw * 0.5, pace = draw + NOCK.after;
  const lands: Cue[] = [
    { at: 0, sound: ['arrowLand'], args: ['earth'], optional: true },
    { at: 0, sound: ['arrowHit', 'boltHit'], args: [0.75] },
    { at: 0, sound: ['arrowLand'], args: ['wood'], optional: true },
    { at: 0, sound: ['ricochet'] },
  ];
  return lands.flatMap((land, shot): Cue[] => [
    { at: shot * pace, sound: ['bowDraw'], args: [NOCK.draw, 0], keep: `quick${shot}`, optional: true },
    { at: shot * pace + draw, stop: `quick${shot}`, optional: true },
    { at: shot * pace + draw, sound: ['bow'], args: [0.55] },
    { at: shot * pace + draw, sound: ['nock'], args: [NOCK.after * RELOADED], optional: true },
    { ...land, at: shot * pace + draw + ARROW_FLIGHT * 1.4 },
  ]);
}

/** A Hailfletch volley's cues from `at`: drawn, loosed, split over the field, and its shower's arrows down one
 *  after another over its spread, a third of them into foes, one into a log and the rest into the ground (an older
 *  game played a thud for three in ten that missed). */
function volleyCues(at: number): Cue[] {
  const loosed = at + HAIL.draw, split = loosed + HAIL.rise, down = split + HAIL.fall - HAIL.spread / 2;
  const shower = Array.from({ length: HAIL.arrows }, (_, arrow): Cue => {
    const lands = down + (arrow / HAIL.arrows) * HAIL.spread;
    if (arrow % 3 === 0) return { at: lands, sound: ['arrowHit', 'boltHit'], args: [0.8] };
    const into = arrow === 10 ? 'wood' : 'earth';
    return arrow % 3 === 1 && arrow % 2 === 0
      ? { at: lands, sound: ['arrowLand', 'thud'], args: [into] }
      : { at: lands, sound: ['arrowLand'], args: [into], optional: true };
  });
  return [
    { at, sound: ['bowDraw'], args: [HAIL.draw, 0], keep: `volley${at}`, optional: true },
    { at: loosed, stop: `volley${at}`, optional: true },
    { at: loosed, sound: ['volley', 'bow'] },
    { at: loosed, sound: ['nock'], args: [HAIL.after * RELOADED], optional: true },
    { at: split, sound: ['split'], args: [HAIL.fall] },
    ...shower,
  ];
}

const HAIL_PACE = HAIL.draw + HAIL.after;

const RANGER: Record<string, Scene> = {
  nockshot: {
    what: 'Nockshot held to full and let go three times: two into a foe, one into the ground',
    cues: nockshotCues(),
  },
  nockshotQuick: {
    what: 'Nockshot loosed at its least draw four times: into the ground, a foe, a log, off a stone',
    cues: nockshotQuickCues(),
  },
  nockshotHeld: {
    what: 'Nockshot drawn and held at full for 4 s, then loosed into a foe',
    cues: [
      ...drawnShot(0, NOCK, 0, 4, { at: 0, sound: ['bow'], args: [1] }).cues,
      { at: NOCK.draw + 4 + ARROW_FLIGHT, sound: ['arrowHit', 'boltHit'], args: [1] },
    ],
    held: [NOCK.draw + 0.5, NOCK.draw + 4],
  },
  briar: {
    what: 'Briarflight drawn to full and loosed: five arrows, three into foes and two into the ground',
    cues: (() => {
      const { cues, loosed } = drawnShot(0, BRIAR, 1, 0.3, { at: 0, sound: ['fan', 'bow'], args: [1] });
      const lands = loosed + ARROW_FLIGHT;
      return [
        ...cues,
        { at: lands, sound: ['arrowHit', 'boltHit'], args: [1] },
        { at: lands + 0.03, sound: ['arrowHit', 'boltHit'], args: [1] },
        { at: lands + 0.07, sound: ['arrowHit', 'boltHit'], args: [1] },
        { at: lands + 0.16, sound: ['arrowLand'], args: ['earth'], optional: true },
        { at: lands + 0.2, sound: ['arrowLand'], args: ['earth'], optional: true },
      ];
    })(),
  },
  lancewood: {
    what: 'Lancewood Shot drawn to full and loosed: through three foes and into a tree',
    cues: (() => {
      const { cues, loosed } = drawnShot(0, LANCEWOOD, 1, 0.3, {
        at: 0,
        sound: ['lancewood', 'pierce'],
        args: [1, true],
      });
      return [
        ...cues,
        { at: loosed + 0.14, sound: ['arrowHit', 'boltHit'], args: [1.3, true] },
        { at: loosed + 0.2, sound: ['arrowHit', 'boltHit'], args: [1.3, true] },
        { at: loosed + 0.27, sound: ['arrowHit', 'boltHit'], args: [1.3, true] },
        { at: loosed + 0.42, sound: ['arrowLand'], args: ['wood'], optional: true },
      ];
    })(),
  },
  lancewoodShort: {
    what: 'Lancewood Shot loosed at half its draw: through a foe and into the ground',
    cues: [
      { at: 0, sound: ['bowDraw'], args: [LANCEWOOD.draw, 1], keep: 'draw', optional: true },
      { at: LANCEWOOD.draw * 0.5, stop: 'draw', optional: true },
      { at: LANCEWOOD.draw * 0.5, sound: ['lancewood', 'bow'], args: [0.6, false] },
      { at: LANCEWOOD.draw * 0.5 + 0.2, sound: ['arrowHit', 'boltHit'], args: [0.94, true] },
      { at: LANCEWOOD.draw * 0.5 + 0.5, sound: ['arrowLand'], args: ['earth'], optional: true },
    ],
  },
  hail: {
    what: 'Hailfletch held for three volleys, each splitting into its shower of 24 over a pack',
    cues: [0, 1, 2].flatMap((volley) => volleyCues(volley * HAIL_PACE)),
  },
  rangerMany: {
    what: 'the loudest a ranger gets: two in co-op, one holding Hailfletch as the other looses Briarflight and ' +
      'a full Lancewood Shot into the same pack',
    cues: [
      ...[0, 1].flatMap((volley) => volleyCues(volley * HAIL_PACE)),
      { at: HAIL.draw + HAIL.rise + HAIL.fall - 0.25, sound: ['fan', 'bow'], args: [1] },
      { at: HAIL.draw + HAIL.rise + HAIL.fall + 0.02, sound: ['arrowHit', 'boltHit'], args: [1] },
      { at: HAIL.draw + HAIL.rise + HAIL.fall - 0.1, sound: ['lancewood', 'pierce'], args: [1, true] },
      { at: HAIL.draw + HAIL.rise + HAIL.fall + 0.06, sound: ['arrowHit', 'boltHit'], args: [1.3, true] },
    ],
  },
  quarry: {
    what: 'Quarry Mark set on a foe, then the marked foe killed and the cooldowns back',
    cues: [{ at: 0, sound: ['mark'] }, { at: 1.4, sound: ['refresh'] }],
  },
  strawman: {
    what: `the Strawman raised, struck by a pack for ${STRAW.stands} s, and sinking back`,
    cues: [
      { at: 0, sound: ['straw'], args: [STRAW.rise] },
      ...Array.from(
        { length: 11 },
        (_, blow): Cue => ({ at: 0.7 + blow * 0.21 + (blow % 3) * 0.04, sound: ['strawHit', 'thud'] })
      ),
      { at: STRAW.stands, sound: ['strawSink'], args: [STRAW.sink], optional: true },
    ],
  },
  moonleap: {
    what: 'Moonleap\'s spring and float, stopped as she lands 4 s on, and the landing',
    cues: [
      { at: 0, sound: ['moonleap.rise'], args: [4], keep: 'float' },
      { at: 4, stop: 'float' },
      { at: 4, sound: ['moonleap.land'] },
    ],
    held: [1.5, 3.5],
  },
  glance: {
    what: 'three arrows glancing off stone',
    cues: [0, 0.6, 1.2].map((at): Cue => ({ at, sound: ['ricochet'] })),
  },
  arrowLands: {
    what: 'an arrow into the ground, into wood and into water, each twice',
    cues: ['earth', 'earth', 'wood', 'wood', 'water', 'water'].map(
      (into, i): Cue => ({ at: i * 0.6, sound: ['arrowLand'], args: [into], optional: true })
    ),
  },
};

/** the least time between two denied sounds as the player plays them (s, `DENIED_EVERY` in src/entities/player.ts) */
const DENIED_EVERY = 0.3;

/** A press refused (#572), once and mashed at the most the player lets it sound. */
const DENIED: Record<string, Scene> = {
  deniedCooldown: {
    what: 'a press refused while its skill cools: the knock',
    cues: [{ at: 0, sound: ['denied'], args: ['cooldown'] }],
  },
  deniedEnergy: {
    what: 'a press refused short of energy: the fizzle',
    cues: [{ at: 0, sound: ['denied'], args: ['energy'] }],
  },
  deniedMashed: {
    what: `a cooling skill's key mashed: a knock every ${DENIED_EVERY} s, four times`,
    cues: [0, 1, 2, 3].map((press) => ({ at: press * DENIED_EVERY, sound: ['denied'], args: ['cooldown'] })),
  },
};

/** the Guardian's stride as he walks (s: a footfall every half of his walk's cycle) */
const GUARDIAN_STRIDE = 0.55;
/** The Guardian walking eight strides, every footfall as the game asks for it (round 23: under the boss music). */
const GUARDIAN_WALK: Scene = {
  what: 'the Deepstone Guardian walking, eight strides (round 23: a quarter the gain, eased in, one stride in two)',
  cues: Array.from({ length: 8 }, (_v, k) => ({ at: k * GUARDIAN_STRIDE, sound: ['guardian.step'], args: [1] })),
  most: -40,
};

// The same quarter-second lead as furnitureLanternFilm, including its early recall.
function lantern(returnAt: number): Scene {
  return {
    what: 'Fireflies released, gathering at ' + returnAt + ' s, latch closing',
    cues: [
      { at: .25, sound: ['fireflies.open'], keep: 'swarm' },
      { at: returnAt, sound: ['fireflies.gather'] },
      { at: returnAt + 2.8, stop: 'swarm' },
    ],
    held: [1, returnAt], most: -38,
  };
}

// Let the room return decay after the mechanism has stopped. Use starts at frame 12 of its film.
function winding(id: string): Scene {
  return {
    what: 'Homestead ' + id,
    cues: [{ at: .4, sound: ['clockwork.' + id], keep: id }, { at: 4, stop: id }],
  };
}

const SCENES: Record<string, Scene> = {
  windApothecary: winding('apothecary'),
  windBeacon: winding('beacon'),
  windClock: winding('clock'),
  windHarp: winding('harp'),
  windMusic: winding('music'),
  windOrrery: winding('orrery'),
  windTelescope: winding('telescope'),
  windTideGlobe: winding('tideGlobe'),
  windVoyager: winding('voyager'),
  windWheel: winding('wheel'),
  lantern: lantern(9.25),
  lanternRecall: lantern(4.9),
  ...Object.fromEntries(Object.entries(songTimes).map(([id, at]) => [id, {
    what: id + ' at the perch through the Effects mix',
    cues: [{ at, sound: ['birds.' + id] }], most: -38,
  }])),
  pavilion: {
    what: 'Dove pavilion at arm’s length, through the Effects mix',
    cues: [{ at: DOVE_CUES.coo, sound: ['dove.coo'] }, { at: DOVE_CUES.flutter, sound: ['dove.flutter'] }],
    // Measure noise colour on the wing beats. The coo itself is naturally pitched.
    // Peak, loudness, clipping and tail checks cover the entire recording.
    held: [DOVE_CUES.flutter, DOVE_CUES.flutter + 1.15],
    most: -38,
  },
  answers: {
    what: 'Yes takes 2 and 4 twice, then all four No takes',
    most: -31,
    cues: Array.from({ length: 8 }, (_, i) => [
      { at: i * 1.65 + .425, sound: [i < 4 ? 'emotes.nod' : 'emotes.shake'], args: [1, i < 4 ? i % 2 : i - 4] },
      { at: i * 1.65 + .48, sound: ['emotes.cloth'], args: [.32] },
    ]).flat(),
  },
  greetings: {
    what: 'Wave with a sleeve rustle and Hello takes 2, 3, 2',
    most: -31,
    cues: [0, 1, 0].flatMap((take, i) => [
      { at: i * 2 + .12, sound: ['emotes.cloth'], args: [.45] },
      { at: i * 2 + .24, sound: ['emotes.wave'], args: [1, take] },
    ]),
  },
  reactions: {
    what: 'Three solo cheers, four thoughtful hums and seven recorded palm contacts at the table',
    most: -29,
    cues: [
      { at: .12, sound: ['emotes.cloth'] },
      { at: .3, sound: ['emotes.cheer'] },
      { at: 2.1, sound: ['emotes.cheer'], args: [1, 1] },
      { at: 3.9, sound: ['emotes.cheer'], args: [1, 2] },
      ...Array.from({ length: 4 }, (_, i) => ({ at: 5.7 + i * 1.6, sound: ['emotes.think'], args: [1, i] })),
      ...Array.from({ length: 7 }, (_, i) => ({ at: 12.1 + i * .4, sound: ['emotes.clap'], args: [1, i] })),
    ],
    held: [12.1, 14.75],
  },
  guardianWalk: GUARDIAN_WALK,
  bolt: {
    what: 'Splintering Bolt held: four casts, each bursting on a foe and its two splits on two others',
    cues: [0, 1, 2, 3].flatMap((cast) => boltCues(cast * BOLT_PACE, true)),
  },
  boltMiss: {
    what: 'Splintering Bolt cast once, striking nothing',
    cues: boltCues(0, false),
  },
  lance: {
    what: `Void Lance: its portal drawn (${LANCE_OPENS} s), the beam held ${LANCE_HELD} s, let go`,
    cues: [
      { at: 0, sound: ['lanceCharge'], args: [LANCE_OPENS], keep: 'charge' },
      { at: LANCE_OPENS, stop: 'charge' },
      { at: LANCE_OPENS, sound: ['lance'], keep: 'beam' },
      { at: LANCE_OPENS + LANCE_HELD, stop: 'beam' },
    ],
    held: [LANCE_OPENS + 1, LANCE_OPENS + LANCE_HELD],
  },
  deepstoneBeam: {
    what: `the Deepstone Guardian's beam: its light gathered ${DEEPSTONE_WARN} s, let go as it fires`,
    cues: [
      { at: 0, sound: ['deepstone.charge'], args: [DEEPSTONE_WARN], keep: 'charge' },
      { at: DEEPSTONE_WARN, stop: 'charge' },
      { at: DEEPSTONE_WARN, sound: ['starfallImpact'] },
      { at: DEEPSTONE_WARN, sound: ['nova'] },
    ],
  },
  deepstoneCut: {
    what: 'the Deepstone Guardian\'s gathering cut off halfway (it fell, or the trial was left)',
    cues: [
      { at: 0, sound: ['deepstone.charge'], args: [DEEPSTONE_WARN], keep: 'charge' },
      { at: DEEPSTONE_WARN / 2, stop: 'charge' },
    ],
  },
  deepstoneLeft: {
    what: "the Deepstone Guardian's gathering never stopped: it must end by itself (the Void Lance's it took " +
      "never did)",
    cues: [
      { at: 0, sound: ['deepstone.charge'], args: [DEEPSTONE_WARN], keep: 'charge' },
      { at: DEEPSTONE_WARN, stop: 'never kept', optional: true },
    ],
  },
  cinder: {
    what: 'Cinderburst held: three orbs a second apart, each bursting on a foe',
    cues: [0, 1, 2].flatMap((cast): Cue[] => [
      { at: cast * CINDER_PACE, sound: ['cinder'] },
      { at: cast * CINDER_PACE + CINDER_FLIGHT, sound: ['cinderBurst'] },
    ]),
  },
  storm: {
    what: `Stormcall charged ${STORM_CHARGES} s and held a second, let go, its strike landing; then a tap`,
    cues: [
      { at: 0, sound: ['stormCharge'], args: [STORM_CHARGES], keep: 'charge' },
      { at: STORM_CHARGES + 1, stop: 'charge' },
      { at: STORM_CHARGES + 1, sound: ['storm'], args: [1] },
      { at: STORM_CHARGES + 1 + STORM_FLIGHT, sound: ['stormStrike'], args: [1] },
      { at: STORM_CHARGES + 4, sound: ['storm'], args: [STORM_TAP] },
      { at: STORM_CHARGES + 4 + STORM_FLIGHT, sound: ['stormStrike'], args: [STORM_TAP] },
    ],
    held: [1, STORM_CHARGES + 1],
  },
  stormTaps: {
    what: 'Stormcall tapped four times, each spark striking',
    cues: [0, 1, 2, 3].flatMap((tap): Cue[] => [
      { at: tap * STORM_TAP_PACE, sound: ['stormCharge'], args: [STORM_CHARGES], keep: `charge${tap}` },
      { at: tap * STORM_TAP_PACE + 0.1, stop: `charge${tap}` },
      { at: tap * STORM_TAP_PACE + 0.1, sound: ['storm'], args: [STORM_TAP] },
      { at: tap * STORM_TAP_PACE + 0.1 + STORM_FLIGHT, sound: ['stormStrike'], args: [STORM_TAP] },
    ]),
  },
  thread: {
    what: `Lifethread held ${THREAD_HELD} s and let go`,
    cues: [{ at: 0, sound: ['thread'], keep: 'beam' }, { at: THREAD_HELD, stop: 'beam' }],
    held: [1, THREAD_HELD],
  },
  medallion: {
    what: 'All ten stones lighting in sequence under Hollis’s voice, effects alone',
    cues: Array.from({ length: 10 }, (_, i) => ({ at: i * 0.42, sound: ['medallion.light'], args: [i] })),
  },
  maelstrom: {
    what: 'Maelstrom rising, revolving and sinking',
    cues: [{ at: 0, sound: ['maelstrom'], args: [4.5], keep: 'spin' }, { at: 4.5, stop: 'spin' }],
    held: [0.5, 3.5],
  },
  starfall: {
    what: 'Starfall, all three crystals falling and striking',
    cues: [{ at: 0, sound: ['starfallCall'] },
      ...[0, 1, 2].map(i => ({ at: 0.38 + i * 0.14, sound: ['starfallImpact'] }))],
  },
  veilstep: {
    what: 'Veilstep across nine metres, leaving and reforming',
    cues: [{ at: 0, sound: ['veilstep'], args: [0.3] }],
  },
  ...WARRIOR,
  ...RANGER,
  ...DENIED,
  lanceEarly: {
    what: 'Void Lance let go as its portal is drawn, before the beam',
    cues: [
      { at: 0, sound: ['lanceCharge'], args: [LANCE_OPENS], keep: 'charge' },
      { at: 0.4, stop: 'charge' },
    ],
  },
};

/** how long a scene renders past its last cue (s): its sound's own end, and the hall's ring of 2.6 s after it */
const RING = 3.5;
/** the render's sample rate */
const RATE = 44100;
/** the stretch the loudness is the loudest of (s), and the level's step over time (s) */
const LOUDEST_SPAN = 0.5;
const LEVEL_STEP = 0.1;
/** where a sound turns bright, then piercing (Hz): its share over it said beside its centroid */
const BRIGHT_HZ = 2000;
/** a tonal peak standing this far over its neighbours (dB) is a note */
const TONAL_LIMIT = 15;
/** the last stretch of a render (s), which must be silent: under this level (dB) */
const TAIL = 0.25;
const SILENT = -60;
/** the canary's held note (Hz) and its level (a fraction of full scale, into the master) */
const CANARY_HZ = 440;
const CANARY_LEVEL = 0.04;

type Play = (...args: unknown[]) => unknown;

/** A scene by its name: one of `SCENES`, or a sound of the game's played once. */
function sceneFor(name: string): Scene {
  if (name === 'rain') return {
    what: 'Wardenhollow from drizzle to downpour, clearing, then leaving shelter in heavy rain',
    cues: [],
    duration: 18,
    most: -28,
    held: [6.5, 9.5],
    score: rainPreview,
  };
  if (name === 'hearthfinch')
    return {
      what: 'Pip calling one metre left, one metre right, four metres away and beyond earshot, then hopping',
      most: -32,
      cues: [
        { at: 0, sound: ['hearthfinch.sing'], args: ['chirp', 1, -1] },
        { at: 0.6, sound: ['hearthfinch.sing'], args: ['chirp', 1, 1] },
        { at: 1.2, sound: ['hearthfinch.sing'], args: ['chirp', 4, 4] },
        { at: 1.8, sound: ['hearthfinch.sing'], args: ['chirp', 7, 7] },
        { at: 2.4, sound: ['hearthfinch.sing'], args: ['wings', 0.75, -0.28] },
        { at: 2.72, sound: ['hearthfinch.sing'], args: ['feet', 0.75, -0.16] },
        { at: 3.35, sound: ['hearthfinch.sing'], args: ['chirp', 0.9, 0.22, 1460, 0.138, 0.79] },
        { at: 3.59, sound: ['hearthfinch.sing'], args: ['chirp', 0.9, 0.22, 1580, 0.155, 1.32] },
        { at: 3.84, sound: ['hearthfinch.sing'], args: ['chirp', 0.9, 0.22, 1670, 0.175, 0.83] },
      ],
    };
  if (name === 'spinet')
    return {
      what: 'Für Elise, first phrase on the Homestead spinet',
      cues: [],
      duration: 17,
      async score(c) {
        playSpinet(c, c.destination).advance(14.5);
      },
    };
  if (name === 'hollis')
    return {
      what: 'Hollis, the Sunken Key and the library strings',
      cues: [
        { at: HEARTH.click, sound: ['trialScenes.latch'] },
        { at: HEARTH.opens, sound: ['rubble.shut'] },
        { at: HEARTH.lifts, sound: ['trialScenes.keyRise'] },
        { at: KEY_AT.drifts[1], sound: ['trialScenes.keySettle'] },
      ],
      async score(c) {
        for (const stem of HOLLIS_STEMS) {
          const buffer = await c.decodeAudioData(await (await fetch(stem.url)).arrayBuffer());
          if (stem.output === effectsOutput) {
            playClip(buffer, { gain: stem.gain, wet: 0 });
            continue;
          }
          const source = c.createBufferSource(),
            level = c.createGain();
          source.buffer = buffer;
          level.gain.value = stem.gain;
          source.connect(level).connect(c.destination);
          source.start(0);
        }
      },
    };
  return SCENES[name] ?? { what: `${name} played once`, cues: [{ at: 0, sound: [name] }] };
}

/** How long a scene renders (s): to the hall's ring's end after its last cue. */
function lengthOf(scene: Scene): number {
  if (scene.score) return scene.duration ?? KEY_SCENE.for;
  return Math.max(...scene.cues.map((cue) => cue.at)) + RING;
}

/** The nodes `c` makes from now on, counted by kind, as the game asks for them. */
function countNodes(c: BaseAudioContext): Map<string, number> {
  const made = new Map<string, number>();
  const methods = Object.getOwnPropertyNames(BaseAudioContext.prototype).filter((name) => name.startsWith('create'));
  for (const method of methods) {
    if (method === 'createBuffer' || method === 'createPeriodicWave') continue;
    const original = (c as unknown as Record<string, Play>)[method].bind(c);
    (c as unknown as Record<string, Play>)[method] = (...args: unknown[]) => {
      made.set(method, (made.get(method) ?? 0) + 1);
      return original(...args);
    };
  }
  return made;
}

/** The canary's fault, planted in `c` at its start: a note held, never stopped. */
function plantCanary(c: BaseAudioContext): void {
  const note = c.createOscillator();
  note.frequency.value = CANARY_HZ;
  const level = c.createGain();
  level.gain.value = CANARY_LEVEL;
  note.connect(level).connect(c.destination);
  note.start(0);
}

/** The sounds of the modules in src/core/sounds (a foe's, a skill's, a quest's own), by `<module>.<name>`
 *  (`parchment.pickup`): each module exports objects of its sounds, read as they load. */
function moduleSounds(): Record<string, Play> {
  const modules = import.meta.glob('../../../src/core/sounds/*.ts', { eager: true });
  const found: Record<string, Play> = {};
  for (const [path, module] of Object.entries(modules)) {
    const file = path.split('/').pop()!.replace(/[.]ts$/, '');
    for (const value of Object.values(module as Record<string, unknown>)) {
      if (!value || typeof value !== 'object') continue;
      for (const [name, sound] of Object.entries(value as Record<string, unknown>)) {
        if (typeof sound === 'function') found[`${file}.${name}`] = sound as Play;
      }
    }
  }
  return found;
}

/** Every recorded clip the sound modules keep (each module's exported objects of `Clip`s), fetched and decoded. */
async function clipsFetched(): Promise<void> {
  const modules = import.meta.glob('../../../src/core/sounds/*.ts', { eager: true });
  const clips: Clip[] = [];
  for (const module of Object.values(modules)) {
    for (const value of Object.values(module as Record<string, unknown>)) {
      if (!value || typeof value !== 'object') continue;
      clips.push(
        ...Object.values(value as Record<string, unknown>).filter((each): each is Clip => each instanceof Clip)
      );
    }
  }
  await Promise.all(clips.map((clip) => clip.want()));
}

/** A cue played: the first of its sounds the game has, called; or a kept stop called. Returns what it couldn't do. */
function playCue(cue: Cue, kept: Map<string, Play>): string | null {
  if (cue.stop) {
    const stop = kept.get(cue.stop);
    if (!stop) return cue.optional ? null : `no ${cue.stop} to stop at ${cue.at} s`;
    stop();
    return null;
  }
  const sounds = { ...moduleSounds(), ...(sfx as unknown as Record<string, Play | undefined>) };
  const name = cue.sound?.find((sound) => sounds[sound]);
  if (!name) return cue.optional ? null : `the game has no ${cue.sound?.join(' or ')}`;
  const result = sounds[name]!(...(cue.args ?? []));
  if (cue.keep) {
    if (typeof result !== 'function') return `${name} returned no stop`;
    kept.set(cue.keep, result as Play);
  }
  return null;
}

/** A scene rendered: its channels, the nodes it made and what it couldn't play. */
async function render(scene: Scene, canary: boolean) {
  const c = new OfflineAudioContext(2, Math.ceil(lengthOf(scene) * RATE), RATE);
  const made = countNodes(c);
  const restore = playInto(c);
  const missed: string[] = [];
  const kept = new Map<string, Play>();
  const playAll = (at: number): void => {
    for (const cue of scene.cues.filter((each) => each.at === at)) {
      const fault = playCue(cue, kept);
      if (fault) missed.push(fault);
    }
  };
  try {
    if (canary) plantCanary(c);
    await scene.score?.(c);
    const moments = [...new Set(scene.cues.map((cue) => cue.at))].sort((a, b) => a - b);
    for (const at of moments.filter((moment) => moment > 0)) {
      void c.suspend(at).then(() => {
        playAll(at);
        return c.resume();
      });
    }
    playAll(0);
    const buffer = await c.startRendering();
    const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
    return { channels, made, missed };
  } finally {
    restore();
  }
}

/** The WAV's bytes as base64, for the report (the node side writes the file). */
export function base64Of(bytes: Uint8Array): string {
  let text = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) text += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(text);
}

/** A number as text to a tenth. */
const tenth = (value: number): string => value.toFixed(1);

/** One scene rendered and measured: its lines, its problems and its WAV. */
async function measureScene(name: string, canary: boolean) {
  const scene = sceneFor(name);
  const { channels, made, missed } = await render(scene, canary);
  const problems = missed.map((fault) => `${name}: ${fault}`);
  const mixed = mono(channels);
  const { peak, broken } = peakOf(channels);
  const [from, to] = (scene.held ?? [0, lengthOf(scene)]).map((at) => Math.round(at * RATE));
  const spectrum = spectrumOf(mixed, RATE, from, to);
  const tonal = tonalPeak(spectrum);
  const tail = levelsOf(mixed.subarray(mixed.length - Math.round(TAIL * RATE)), RATE, TAIL)[0];
  const nodes = [...made.values()].reduce((sum, count) => sum + count, 0);
  const kinds = [...made].map(([kind, count]) => `${kind.replace('create', '')} ${count}`).join(', ');
  const levels = levelsOf(mixed, RATE, LEVEL_STEP).map((level) => Math.round(Math.max(level, -99)));
  const loudest = loudestOf(mixed, RATE, LOUDEST_SPAN);
  const span = scene.held ? ` (${scene.held[0]} to ${scene.held[1]} s)` : '';
  const lines = [
    `${name}: ${scene.what}`,
    `  peak ${tenth(decibels(peak))} dB, loudest ${LOUDEST_SPAN} s ${tenth(loudest)} dB`,
    `  above 150 Hz${span}: ${Math.round(shareAbove(spectrum, 150) * 100)}%; most tonal peak: `
      + `${tenth(tonal.over)} dB over its neighbours at ${Math.round(tonal.hz)} Hz`,
    `  brightness: centroid ${Math.round(centroidOf(spectrum))} Hz, `
      + `above ${BRIGHT_HZ} Hz ${Math.round(shareAbove(spectrum, BRIGHT_HZ) * 100)}%`,
    `  nodes made: ${nodes} (${kinds})`,
    `  level every ${LEVEL_STEP} s (dB): ${levels.join(' ')}`,
    `  last ${TAIL} s: ${tenth(tail)} dB`,
  ];
  if (name === 'hearthfinch') {
    const db = (at: number, ear: number) => decibels(peakOf([channels[ear].subarray(
      Math.round(at * RATE), Math.round((at + 0.4) * RATE))]).peak);
    const left = db(0, 0) - db(0, 1), right = db(0.6, 1) - db(0.6, 0);
    const drop = db(0.6, 1) - db(1.2, 1);
    lines.push(`  left and right separation ${tenth(left)}, ${tenth(right)} dB, 1 to 4 m drop ${tenth(drop)} dB`);
    if (!(left > 6 && right > 6 && drop > 12 && db(1.2, 1) > -85)) problems.push('finch stereo or distance lost');
    if (Math.max(db(1.8, 0), db(1.8, 1)) > -80) problems.push('finch audible beyond the room');
    if (!(db(2.4, 0) > -75 && db(2.72, 0) > -75)) problems.push('silent wings or landing');
  }
  if (name === 'lantern' || name === 'lanternRecall') {
    const latch = scene.cues[1].at + 3.5;
    for (let t = .25; t < latch; t += .5) {
      const window = mixed.subarray(Math.round(t * RATE), Math.round((t + .5) * RATE));
      if (loudestOf(window, RATE, .1) < -64) problems.push('Lantern silent at ' + t + ' s');
    }
  }
  if (name === 'rain') {
    const level = (from: number) => loudestOf(mixed.subarray(from * RATE, (from + 1) * RATE), RATE, 0.5);
    const [drizzle, rain, downpour, roof] = [1.5, 4, 7, 12].map(level);
    lines.push('  drizzle, rain, downpour, sheltered (dB) ' + [drizzle, rain, downpour, roof].map(tenth).join(', '));
    if (!(drizzle > -55 && rain > drizzle + 2 && downpour > rain + 1)) problems.push('Rain levels lost');
    if (!(roof < downpour - 6 && roof > -60)) problems.push('Rain under a roof was loud or silent');
    const leaving = loudestOf(mixed.subarray(13 * RATE, Math.floor(13.1 * RATE)), RATE, 0.05);
    const outside = level(15);
    const insideHz = centroidOf(spectrumOf(mixed, RATE, 12 * RATE, 13 * RATE));
    const outsideHz = centroidOf(spectrumOf(mixed, RATE, 15 * RATE, 16 * RATE));
    lines.push('  rain brightness in the house and outside (Hz) ' + [insideHz, outsideHz].map(Math.round).join(', '));
    if (!(insideHz > 260 && insideHz < outsideHz * 0.74)) problems.push('Rain lost its indoor tone');
    lines.push('  first 100 ms out of shelter, then outside (dB) ' + [leaving, outside].map(tenth).join(', '));
    if (!(leaving < outside - 3 && Math.abs(outside - downpour) < 3)) problems.push('Rain jumped or stayed muffled');
    if (level(10) > -60) problems.push('Rain continued under clear skies');
  }
  if (name === 'pavilion') {
    for (const [call, at] of Object.entries(DOVE_CUES)) {
      const section = mixed.subarray(Math.round(at * RATE), Math.round((at + 1.2) * RATE));
      if (loudestOf(section, RATE, LOUDEST_SPAN) < -65) problems.push('Missing dove ' + call);
    }
  }
  if (name === 'spinet') {
    for (const [start, end] of [[.2, .48], [.74, .98], [13.18, 13.4]]) {
      if (loudestOf(mixed.subarray(Math.round(start * RATE), Math.round(end * RATE)), RATE, .1) < -52) {
        problems.push(`Spinet silent at ${start} s`);
      }
    }
  }
  if (broken) problems.push(`${name}: a sample isn't a number`);
  if (peak >= 1) problems.push(`${name}: clipped (peak ${tenth(decibels(peak))} dB)`);
  // (a spell plays no notes over the music; a sound of the game's may ring, as metal on metal does)
  const spell = name in SCENES;
  if (tonal.over > TONAL_LIMIT && (spell || canary)) {
    problems.push(`${name}: a note at ${Math.round(tonal.hz)} Hz stands ${tenth(tonal.over)} dB over its noise`);
  }
  if (tail > SILENT) problems.push(`${name}: still sounding at its end (${tenth(tail)} dB)`);
  if (scene.most !== undefined && loudest > scene.most) {
    problems.push(`${name}: too loud under the music (loudest ${tenth(loudest)} dB, at most ${scene.most})`);
  }
  const wav = { name, base64: base64Of(wavBytes(channels, RATE)) };
  return { lines, problems, wav };
}

/** The Guardian's footfall's switch back to round 22's (where the tree has it: an A/B's other commit may not). */
function guardianStep(): { old: boolean } | undefined {
  const modules = import.meta.glob('../../../src/core/sounds/guardian.ts', { eager: true });
  const module = Object.values(modules)[0] as { GUARDIAN_STEP?: { old: boolean } } | undefined;
  return module?.GUARDIAN_STEP;
}

/** The Guardian walking with round 22's footfall, which must read too loud under the music. */
async function oldStepCanary(lines: string[], problems: string[]): Promise<void> {
  const step = guardianStep();
  if (!step) {
    problems.push('canary: this tree has no switch to the Guardian\'s old footfall');
    return;
  }
  step.old = true;
  const planted = await measureScene('guardianWalk', false).finally(() => {
    step.old = false;
  });
  const caught = planted.problems.some(problem => problem.includes('too loud under the music'));
  lines.push(
    `canary (the Guardian's footfall as round 22's, ${planted.lines[1].trim()}): ${caught ? 'caught' : 'missed'}`
  );
  if (!caught) problems.push("canary: the Guardian's old footfall read as quiet under the music");
}

/** `lab sound`: each scene rendered, measured and written as a WAV; with a canary, the first again with its faults. */
export async function sound(options: SoundOptions): Promise<Report & { wavs: { name: string; base64: string }[] }> {
  const lines: string[] = [];
  const problems: string[] = [];
  const wavs: { name: string; base64: string }[] = [];
  if (options.clips !== false) await clipsFetched();
  for (const name of options.sounds) {
    const measured = await measureScene(name, false);
    lines.push(...measured.lines);
    problems.push(...measured.problems);
    wavs.push(measured.wav);
  }
  if (options.canary) {
    const name = options.sounds[0];
    const planted = await measureScene(name, true);
    const heardNote = planted.problems.some((problem) => problem.includes('a note at'));
    const heardOn = planted.problems.some((problem) => problem.includes('still sounding'));
    lines.push(`canary (${name} under a ${CANARY_HZ} Hz note never stopped): `
      + `the note ${heardNote ? 'caught' : 'missed'}, its sounding on ${heardOn ? 'caught' : 'missed'}`);
    if (!heardNote) problems.push(`canary: a held ${CANARY_HZ} Hz note under ${name} went unseen`);
    if (!heardOn) problems.push(`canary: a note never stopped under ${name} went unheard at its end`);
    if (options.sounds.includes('guardianWalk')) await oldStepCanary(lines, problems);
  }
  return { text: lines.join('\n'), problems, wavs };
}
