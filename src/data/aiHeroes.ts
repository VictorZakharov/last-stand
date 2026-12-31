// AI heroes: heroes the game plays itself, for a Versus room's mob players to fight (from the owner: "should be
// possible to play as mobs against AI playing characters, and choose difficulty level of how smart/accurate AI
// plays... Easy, Medium, Hard, Expert", "and choose how many AI characters are playing, should be possible to put 4
// human mob players against 1 AI controlled character"). What each level does differently is here, as numbers; the
// brain that reads them is entities/heroBrain.ts, the heroes the run brings game/aiHeroes.ts.
import type { RarityId } from '../types';

export type AiLevelId = 'easy' | 'medium' | 'hard' | 'expert';

/** How one level of AI hero plays. */
export interface AiLevel {
  label: string;
  /** a line for the create page's choice */
  says: string;
  /** seconds between its decisions: what to strike, where to stand, which skill (a player's reaction) */
  think: number;
  /** metres its aim misses by at 10 m, at random each decision (spread more with the distance) */
  miss: number;
  /** the share of its arrows it aims at the head, whose hits are always criticals (0: every one at the body) */
  heads: number;
  /** the share of a foe's way it leads a shot by (0: shoots where the foe stands) */
  lead: number;
  /** how quickly its aim follows a moving target (a share of the way a second) */
  track: number;
  /** the share of its decisions it uses a skill beyond the left button's, when one is ready and fits */
  skills: number;
  /** whether a ranged hero dashes off from a foe near him (each walks back from one, at every level) */
  spacing: boolean;
  /** the share of the time a hero up close steps out of a crowd on him, to have it all before him (0: he stands in it) */
  crowd: number;
  /** whether it steps aside while it fights, harder to strike (strafing) */
  strafe: boolean;
  /** whether a ranged hero keeps out of the dangers he sees: marks and fires on the floor, shots in flight before him */
  dodges: boolean;
  /** its share of Health under which it breaks off, gets away and drinks a draught (0: never) */
  heals: number;
  /** how far its loose of a drawn shot wanders from the full draw, a share of the draw (early: a weaker shot; late:
   *  time lost), as a player's timing does */
  timing: number;
  /** whether it raises a partner who's down */
  raises: boolean;
  /** whether it aims an arrow where it does the most: down a line of foes, a fan at a pack */
  lines: boolean;
  /** whether it goes for the weakest foe in reach and a player's foe over the rest */
  picks: boolean;
  /** the rarity of the gear it fights in, its item level the run's wave */
  gear: RarityId;
}

// (by name; the order they're offered in is `AI_LEVEL_ORDER`)
export const AI_LEVELS: Record<AiLevelId, AiLevel> = {
  easy: {
    label: 'Easy', says: 'Slow to react, often misses', think: 0.6, miss: 1.5, heads: 0.1, lead: 0.3, track: 4, skills: 0.25,
    spacing: false, crowd: 0, strafe: false, dodges: false, heals: 0.35, timing: 0.35, raises: false, lines: false, picks: false, gear: 'common',
  },
  expert: {
    label: 'Expert', says: 'Quick, deadly, uses everything', think: 0.12, miss: 0.15, heads: 1, lead: 1, track: 14, skills: 0.85,
    spacing: true, crowd: 1, strafe: true, dodges: true, heals: 0.5, timing: 0.03, raises: true, lines: true, picks: true, gear: 'epic',
  },
  hard: {
    label: 'Hard', says: 'Keeps its distance, rarely misses', think: 0.3, miss: 0.7, heads: 0.5, lead: 0.8, track: 8, skills: 0.55,
    spacing: true, crowd: 0.5, strafe: true, dodges: true, heals: 0.45, timing: 0.1, raises: true, lines: true, picks: true, gear: 'rare',
  },
  medium: {
    label: 'Medium', says: 'A fair fight', think: 0.35, miss: 0.9, heads: 0.3, lead: 0.6, track: 6, skills: 0.65,
    spacing: true, crowd: 0, strafe: false, dodges: false, heals: 0.4, timing: 0.2, raises: false, lines: true, picks: false, gear: 'magic',
  },
};

/** the levels in the order they're offered */
export const AI_LEVEL_ORDER: AiLevelId[] = ['easy', 'medium', 'hard', 'expert'];

/** What every level shares. */
export const AI_HERO = {
  /** a stare that takes whoever looks at it (combat/stares.ts): he turns his back this long before it (s), and forgets
   *  to by this share of how far his aim strays */
  stare: { turns: 0.5, forgets: 0.3 },
  /** the most AI heroes a Versus run brings, with the human heroes (`VERSUS.heroes`) */
  most: 4,
  /** the level a room opens with */
  level: 'medium' as AiLevelId,
  /** how far a foe is seen from (m): further off, the hero walks to the fight's middle */
  sees: 40,
  /** how far a melee hero stands from its foe as it strikes, as a share of its reach */
  closeTo: 0.75,
  /** the range a ranged hero keeps from the foes (m), and how near one may come before it backs off */
  keeps: 9,
  tooNear: 6,
  /** a ranged hero backing off at a level that picks: of this many ways round him, the one whose spot this far on (m)
   *  leaves the nearest foe farthest, the way he's going kept unless another leaves this much more (m) */
  backOff: { ways: 12, look: 4, keep: 0.7 },
  /** a hero low on Health (under his level's `heals`) breaks off till he has this much more of it (a share of his
   *  most; `most`: never past this share). He goes the way that leaves him the most room over the next `looks` m, the
   *  way he's going kept unless another leaves `keep` m more, and stops once no foe is within `room` m; one
   *  within `caught` m has caught him, and is fought as he goes */
  retreat: { back: 0.25, most: 0.8, looks: [3, 8], keep: 1, room: 14, caught: 2.5 },
  /** a boss who looses volleys from afar and slams up close is fought at a level that picks from `stand` m, where it
   *  slams, its ring marked first, and backed off from within `tooNear` m: from
   *  further off its fans are too wide to step aside of */
  slammer: { stand: 5, tooNear: 3.4 },
  /** the share of his pace he walks at in a cast (`Player.handleInput`) */
  castPace: 0.45,
  /** the same in a channel, where its skill says none (`SkillDef.moveMult`) */
  channelPace: 0.4,
  /** what a hero who dodges looks at (entities/heroDangers.ts): the next `ahead` s (a slam's whole warning), `step` s at
   *  a time, `ways` round him, a danger's edge `margin` m wider than it is. Against a blow (1) a boss's costs
   *  `bossBlow`, a second on fire `burns`, ending `beside` a foe or against the `wall` those; `keep` holds him to the
   *  way he took or wanted. A channel is let go for `letsGo` or more, never for a small foe's one blow */
  dodge: { ahead: 1.3, step: 0.1, ways: 12, margin: 0.15, burns: 1.5, bossBlow: 2, letsGo: 1.4, beside: 0.4, wall: 0.5, keep: 0.05 },
  /** a hero held where it is for this long (s), going nowhere, steps aside a while */
  stuckAfter: 0.8,
  stepAside: 0.7,
  /** a skill's key is pressed again no sooner than this after it was last (s): a cast refused isn't tried on and on */
  retryAfter: 2,
  /** a foe whose attack reaches further than this (m) shoots: its attack is no blow a guard is raised for */
  swingReach: 4,
  /** how far either side of where he faces he sees a blow coming (rad) */
  sight: Math.PI / 3,
  /** the longest a strike is held to be a Power Strike (s): let go before, as it becomes one */
  gatherFor: 3.5,
  /** how long a guard is held for a blow seen coming (s) */
  guardFor: 0.5,
  /** a guard is raised only under this share of his Health: higher, a blow blocked cost a blow struck */
  guardBelow: 0.6,
  /** how long a channel is held past its opening (s, give or take a fifth) */
  channelFor: 1.2,
  /** the least foes an area attack must take, or a beam pass through, for a level that picks to use it (Void Lance
   *  deals each foe in it 129 a second, its opening counted, and drinks Energy; bolts and their splinters deal 233
   *  among three foes for none) */
  areaFor: 3,
  /** the same for what goes out along his aim, a beam or a storm that rolls */
  beamFor: 4,
  /** a boss counts as this many foes to them: it stands alone, and a mage who kept them for crowds fought it with his
   *  bolts alone */
  bossWorth: 4,
  /** how many foes more than a blow would strike a spin must take, for the same: it deals each no more a second than a
   *  blow does, comes up to speed first, and he loses more Health in it (one more was no better than his blows) */
  spinFor: 2,
  /** a melee hero at a level that picks swings where his blow strikes the most foes, his own among them: this many
   *  `turns` tried either side of his foe's way, out to this share of half the blow's arc (`most`: at its very edge an
   *  aim a little off missed his own, and he no longer saw that foe's blow coming) */
  swing: { turns: 5, most: 0.7 },
  /** how much better (m nearer, or its worth in a level's picking) another foe must be to be fought instead */
  keepFoe: 4,
  /** how much more for its time than his first skill's shot another must do to be loosed (times): it costs Energy, more
   *  arrows are longer in the taking, and some stray */
  shotOver: 1.6,
  /** a beam that still strikes `beamFor` foes is held on while none is nearer than `from` m (he walks slowly in it) and
   *  he has `leaves` Energy for his other skills */
  beam: { from: 4, leaves: 90 },
  /** how long the key of a skill that lands where it's let go is held for his aim to come to its place: `eased` over the
   *  level's `track`, `most` s of it */
  aimFor: { eased: 2.5, most: 0.45 },
  /** how much better for its time a drawn shot must be aimed at another foe to be turned to it (times) */
  keepMark: 1.4,
  /** a crowd a hero up close steps out of: this many foes or more within `near` m of him */
  crowd: { most: 3, near: 3 },
  /** whether a hero minds what stands between him and his foe (off: `lab aifights --cover --canary`) */
  coverSeen: true as boolean,
  /** a shot is clear with no prop within `pad` m of its line (it leaves his hand or his bow, beside his middle), those
   *  under `high` m flown over (an arrow leaves at `bow` m); he goes where it's clear by `room` m more: for that he looks
   *  `ways` round him, `looks` m on, the way he's going kept unless another is `keep` m nearer; a foe behind a prop is
   *  `behind` m further off to him as he picks one; a drawn shot whose way is shut as it's due is held `holds` s on */
  cover: { pad: 0.1, room: 0.7, high: 1.1, bow: 1.4, ways: 16, looks: [1, 2, 3.5, 5], keep: 1, behind: 2, holds: 1.2 },
  /** the names AI heroes take, in turn */
  names: ['Aldric', 'Brenna', 'Corwin', 'Daria', 'Edmar', 'Faye', 'Garrick', 'Hesper'],
} as const;

/** a level's id as a message or a save says it: one of the four, else the room's default */
export const aiLevelOf = (v: unknown): AiLevelId =>
  (typeof v === 'string' && v in AI_LEVELS ? (v as AiLevelId) : AI_HERO.level);
