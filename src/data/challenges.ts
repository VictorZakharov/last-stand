// The war table's challenges (#995 at the table, #981's list: "Add Challenge Modifiers to Game Mode"): a gauntlet run
// (data/trials.ts, waves 1 to `TRIAL.gauntlet.waves` back to back against the clock) under one rule that makes it harder,
// each with its own board of fastest clears on every battleground. #981's twelfth, the Survival Challenge, is the
// table's Survival mode; its third, random gear, is left for later (a run's gear is the hero's own, kept and saved).
// What each rule does is read where it acts: the foes' size, life, speed and armour (entities/enemy.ts), the hero's
// start, healing and skills (game/run.ts, entities/player.ts), a wave's time (game/run.ts) and what the screen shows
// (ui/challengeVeil.ts). game/warTable.ts holds the one picked; ui/warTable.ts offers them.

/** A challenge's id. Not one of data/trials.ts `TRIAL_IDS`: a board is kept under either. */
export type ChallengeId =
  | 'weak' | 'noheal' | 'giants' | 'swift' | 'basic' | 'timed' | 'dark' | 'unseen' | 'armoured' | 'sight';
export const CHALLENGE_IDS: readonly ChallengeId[] = ['weak', 'noheal', 'giants', 'swift', 'basic', 'timed', 'dark', 'unseen', 'armoured', 'sight'];

/** What a challenge changes, each unset where it leaves the run as the gauntlet has it. */
export interface ChallengeRules {
  /** the share of his Health each hero begins the run with */
  startLife?: number;
  /** no Health comes back: heals, potions and regeneration give nothing (a partner raised still rises) */
  noHeal?: true;
  /** the foes' size, Health, speed, and the share of a blow they take (armour) */
  size?: number;
  life?: number;
  speed?: number;
  taken?: number;
  /** only the basic attack (the left mouse button's skill) can be used */
  basicOnly?: true;
  /** each wave must be cleared within this many seconds: wave `w`'s is `base + per * w`, a boss wave's `boss` more */
  waveLimit?: { base: number; per: number; boss: number };
  /** the field drawn darker (how dark: 0 none, 1 black) */
  dark?: number;
  /** foes come as faint shades, the training ghosts' look */
  unseen?: true;
  /** the hero sees this far around him (m), the rest black */
  sight?: number;
}

export interface ChallengeDef {
  name: string;
  /** a line under its name on its chip */
  line: string;
  /** what it changes, a line each, shown before the gauntlet's own lines */
  how: readonly string[];
  rules: ChallengeRules;
}

export const CHALLENGES: Record<ChallengeId, ChallengeDef> = {
  weak: {
    name: 'Weak Start', line: 'Begin at half Health',
    how: ['Every hero begins the run at half their Health.'],
    rules: { startLife: 0.5 },
  },
  noheal: {
    name: 'No Healing', line: 'No Health comes back',
    how: ['Heals, potions and regeneration give nothing. A fallen partner can still be raised.'],
    rules: { noHeal: true },
  },
  giants: {
    name: 'Giant Foes', line: 'Bigger, with twice the Health',
    how: ['Every foe is half again as big, with twice its Health.'],
    rules: { size: 1.5, life: 2 },
  },
  swift: {
    name: 'Fast Foes', line: 'Foes move much faster',
    how: ['Every foe moves half again as fast.'],
    rules: { speed: 1.5 },
  },
  basic: {
    name: 'No Abilities', line: 'Basic attacks only',
    how: ['Only your basic attack (left click) works. Your other skills are locked.'],
    rules: { basicOnly: true },
  },
  timed: {
    name: 'Time Limit', line: 'Beat each wave\'s clock',
    how: ['Each wave has its own time limit, shown over the field. Run out and the challenge ends.'],
    rules: { waveLimit: { base: 50, per: 10, boss: 60 } },
  },
  dark: {
    name: 'Darkness', line: 'The field goes dark',
    how: ['The battleground is much darker. Foes are hard to see until they are close.'],
    rules: { dark: 0.62 },
  },
  unseen: {
    name: 'Invisible Threat', line: 'Foes are half seen',
    how: ['Foes come as faint shades, hard to make out against the field.'],
    rules: { unseen: true },
  },
  armoured: {
    name: 'Armoured Foes', line: 'Foes shrug off blows',
    how: ['Every foe takes 40% less damage from your blows.'],
    rules: { taken: 0.6 },
  },
  sight: {
    name: 'Limited Vision', line: 'See only a few metres',
    how: ['You see only about 3 m around you. Everything past that is black.'],
    rules: { sight: 3 },
  },
};

/** Wave `wave`'s time limit under `rules` (s), or none. */
export function waveLimitOf(rules: ChallengeRules | null, wave: number, boss: boolean): number | null {
  const l = rules?.waveLimit;
  return l ? l.base + l.per * wave + (boss ? l.boss : 0) : null;
}

/** Whether `id` names a challenge (as told over the link, or kept on a profile). */
export const isChallenge = (id: unknown): id is ChallengeId => CHALLENGE_IDS.includes(id as ChallengeId);
