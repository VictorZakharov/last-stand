// The Trials (from Kenneth's design, .tmp/trials-plan.md): pure data, no behaviour. Old broken ruins stand in the
// strip of ground behind the hall of heroes, by its footing, from the first visit, with a natural crack in
// the rock between them; once a hero has reached wave 15 on a battleground, Brother Hollis asks him to find what lies
// under them (game/trialsQuest.ts), and only then does the crack let him through, into the stone chamber: a great
// cavern under the village, an island over a deep drop with a magic stone at its middle (world/houses/trials.ts).
// Using the stone shows the trial of the class played; the fight itself comes later (part 2), so its Begin says it
// isn't open yet.
// x is east, z south, as data/village.ts has it; this file imports nothing, so the village's places and its houses
// both read it without a loop.

/** The ruins behind the hall (the middle of what stands, x and z: in the strip of ground between its back wall and the
 *  palisade), and the crack in the rock between them, against the palisade: where its mouth is (x, z on the ground) and
 *  the way it opens (rad about y: 0 faces +z), toward the hall's back wall. */
export const RUINS = { x: -1.0, z: -36.3 };
export const CRACK = { x: -1.2, z: -37.0, facing: 0.15 };
/** how far out of the crack's mouth a hero stands to use it, and comes out of the cave (m) */
export const CRACK_OUT = 1.5;

/** The wave a hero must have reached on a battleground (the crypt or the Thornwood) before Hollis asks. */
export const TRIALS_WAVE = 15;

/** Hollis's quest, as the tracker and his talk name it. */
export const TRIALS_QUEST = {
  id: 'trials-under-ruins',
  title: 'What Lies Beneath',
  giver: 'Brother Hollis',
  blurb: 'Something sleeps under the old ruins behind the hall of heroes. Find a way down and see it.',
  /** the step, while it's to do and once it's done */
  step: 'Go through the crack in the ruins behind the hall of heroes',
  stepDone: 'You found the Stone Chamber',
  /** what's next once the chamber is found (part 2 brings the fight) */
  next: 'Touch the stone in the chamber: its trial is not yet open',
} as const;

/** The stone chamber: its name, the light of its stone and what its stone says when used. */
export const CHAMBER = {
  name: 'The Stone Chamber',
  stoneName: 'Waking Stone',
  stoneVerb: 'Touch the stone',
  /** the line a used crack says while the quest hasn't begun */
  locked: 'The rocks don’t budge',
  /** the stone's veins of light (hex) and how fast their glow comes and goes (cycles a second: under 1.5) */
  vein: 0x6fd8ff,
  core: 0x9fffe8,
  pulse: 0.22,
} as const;

/** Each class's trial as the stone shows it (part 3 names the skill it earns; for now its name and what waits). */
export interface TrialOf { title: string; guardian: string; says: string }
export const TRIALS: Record<string, TrialOf> = {
  mage: {
    title: 'The Trial of the Kindled Mind',
    guardian: 'the Lantern Warden and its sentinels',
    says: 'The stone hums with the arcane. A mage who outlasts its guardians will carry out a working none of the schools teach.',
  },
  ranger: {
    title: 'The Trial of the Patient Eye',
    guardian: 'the Lantern Warden and its sentinels',
    says: 'The stone is cold and still as a held breath. A ranger who brings its guardians down will learn a shot no bowyer can teach.',
  },
  warrior: {
    title: 'The Trial of the Unbroken Line',
    guardian: 'the Lantern Warden and its sentinels',
    says: 'The stone rings like struck iron. A warrior who stands against its guardians to the last will take up a feat of arms all his own.',
  },
};
/** a class with no trial of its own written yet */
export const TRIAL_ANY: TrialOf = {
  title: 'The Trial of the Stone',
  guardian: 'the Lantern Warden and its sentinels',
  says: 'The stone waits. Whoever outlasts its guardians earns a power of their own.',
};
