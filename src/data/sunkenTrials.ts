// The Trials (from Kenneth's design, .tmp/trials-plan.md): pure data, no behaviour. Old broken ruins stand in the
// ground behind the hall of heroes, from the first visit, a broad stair sunk among them going down into the hill;
// once a hero has reached wave 15 on a battleground, Brother Hollis asks him to find what lies under them
// (game/trialsQuest.ts), and only then is the fallen stone choking the stair cleared, into the stone chamber: a great
// cavern under the village, an island over a deep drop with a magic stone at its middle (world/houses/trials.ts).
// Using the stone shows the trial of the class played, and its Begin wakes the guardians (part 2, game/trialFight.ts).
// x is east, z south, as data/village.ts has it; this file imports nothing, so the village's places and its houses
// both read it without a loop.

/** The ruins behind the hall (the middle of the ground they stand on, x and z: between its back wall and the palisade,
 *  reached round either side of the hall), and the way down among them, the sunken stair (`CRACK`, its old name
 *  kept: the crack in a boulder it was, from Kenneth, "redo it, make entry wider"): the middle of its top step's edge
 *  (x, z on the ground, on the hall's middle line, clear of its back wall) and the way it opens (rad about y: 0
 *  faces +z), toward the hall, its steps going down away from it, into the hill under the palisade. */
export const RUINS = { x: -1.5, z: -39.5 };
export const CRACK = { x: -1.5, z: -37.6, facing: 0 };
/** how far out of the stair's top a hero stands to use it, and comes out of the cave (m) */
export const CRACK_OUT = 1.3;
/** The sunken stair: the half width of its steps (m: 3.6 m wide, from Kenneth, "make entry wider"), how thick its
 *  walls are, how many steps, each one's rise and tread, and the landing at its foot before the door into the hill. */
export const STAIR = { half: 1.8, wall: 0.5, steps: 13, rise: 0.24, tread: 0.36, landing: 1.3 } as const;
/** The ground cut out for the stair (x0, z0, x1, z1: the village's ground has a hole there, world/groundDisk.ts). */
export function stairHole(): [number, number, number, number] {
  // (cut a little inside the walls' outer faces, so the ground meets their tops with no seam of the sky between)
  const run = STAIR.steps * STAIR.tread + STAIR.landing + STAIR.wall - 0.12, side = STAIR.half + STAIR.wall - 0.12;
  return [CRACK.x - side, CRACK.z - run, CRACK.x + side, CRACK.z];
}
/** The ground behind the hall the ruins take (x0, z0, x1, z1), and the ways round either side of it: no tree grows
 *  there and nothing stands across them (`builtAt`, world/villagePlan.ts). From Kenneth: "make sure accessible from
 *  both sides". */
export const BACK_GROUND = { x0: -14.5, z0: -48, x1: 12.5, z1: -33.5 } as const;
export const BACK_WAYS = { west: [-13, -9.4], east: [6.4, 11.5], z0: -37, z1: -24 } as const;
/** The old paths round either side of the hall to the stair (x, z corners, from the grass beside the terrace to the
 *  court before the stair): flagstones laid along them (world/places/ruins.ts), the grass trodden over them. */
export const BACK_PATHS: readonly (readonly (readonly [number, number])[])[] = [
  [[-12.8, -24], [-10.9, -28], [-10.7, -34], [-9.2, -36.1], [-6.4, -36.5]],
  [[9.8, -24], [8.3, -28], [8.1, -34], [6.6, -36.1], [3.4, -36.5]],
];
/** The yard behind the hall (x0, z0, x1, z1): the ruins' ground and the ways round to it, palisade to palisade, from
 *  where those ways begin behind the terrace. The open ruins' waiting song is heard in it (game/ruinsWake.ts), and let
 *  go `HEARD_PAST` m out of it, so a walk along its edge doesn't swap the tunes back and forth. It was a circle round
 *  the stair, 28 m let go at 32, which reached through the hall to the stash, the chronicle and the terrace's steps
 *  (from the owner: "standing near stash plays guardian deep music", "should be a better fitted shape"). */
export const RUINS_YARD = [BACK_GROUND.x0, BACK_GROUND.z0, BACK_GROUND.x1, BACK_WAYS.z1] as const;
export const HEARD_PAST = 3;
/** Whether the ruins' song is for a hero at (x, z), who hears it already or not (`heard`). */
export function ruinsHeard(x: number, z: number, heard: boolean): boolean {
  const [x0, z0, x1, z1] = RUINS_YARD;
  const out = Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0));
  return out <= (heard ? HEARD_PAST : 0);
}
/** The ground the ruins leave bare or thin (x0, z0, x1, z1, the share of its grass left): the paved court before the
 *  stair, and the ruins' ground, trodden. */
export const RUINS_BARE: readonly (readonly [number, number, number, number, number])[] = [
  [-6.6, -37.9, 3.6, -34.1, 0.12], [-13, -45.5, 11, -37.9, 0.6],
];
/** Points every `step` m along `line` (its corners joined straight), its first corner the first. */
export function alongPath(line: readonly (readonly [number, number])[], step: number): [number, number][] {
  const points: [number, number][] = [];
  let carried = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], long = Math.hypot(bx - ax, bz - az);
    for (let d = carried; d < long; d += step) points.push([ax + ((bx - ax) * d) / long, az + ((bz - az) * d) / long]);
    carried = (((carried - long) % step) + step) % step;
  }
  return points;
}

/** The wave a hero must have reached on a battleground (the crypt or the Thornwood) before Hollis asks. */
export const TRIALS_WAVE = 15;

/** Hollis's quest, as the tracker and his talk name it. */
export const TRIALS_QUEST = {
  id: 'trials-under-ruins',
  title: 'What Lies Beneath',
  giver: 'Brother Hollis',
  blurb: 'Something sleeps under the old ruins behind the hall of heroes. Find a way down and see it.',
  /** the first step, while the sealed door is still to be opened by the key Hollis gives (round 20) */
  unlock: 'Unlock the Sunken Door with the Sunken Key',
  unlockHint: 'The door at the foot of the sunken stair, in the ruins behind the hall of heroes',
  /** the step, while it's to do and once it's done */
  step: 'Descend the sunken stair in the ruins behind the hall of heroes',
  stepDone: 'You found the Stone Chamber',
  /** what's next once the chamber is found: the trial's fight */
  next: 'Touch the stone in the chamber and outlast its guardians',
} as const;

/** The key Hollis gives with his quest (round 20, Kenneth: "when you go to Hollis and you use the key, small cutscene
 *  of the ruins starting to form"): its name, what it says, and what the sealed door says to a hero who has it. Kept
 *  once the door is open, a keepsake: the door stays open for that hero for good, so nothing is left to spend it on, and
 *  a key turned once and kept is the story's (the guide names it). */
export const RUINS_KEY = {
  name: 'Sunken Key',
  line: 'An old key of dark bronze, cold in the hand. Its bit is cut in the shape of a rune that glows when it nears the sunken door.',
  /** the door's prompt to a hero with the key (held, as a door's is) */
  verb: 'Unlock with Sunken Key',
  /** the door's prompt to a hero without it */
  tryIt: 'Try',
  door: 'Sunken Door',
  /** the stair's name while the ruins show awake (discovered with another hero) and this hero's way is still shut */
  way: 'The way down',
  /** its say's title then: the door looks open, so it never says the door is sealed (round 25) */
  sealedToYou: 'sealed to you',
  /** the door's line to a hero without it (the quest not begun) */
  sealed: 'The Sunken Door is sealed. Speak to Brother Hollis in the library',
  /** the door's say to a hero who has reached the wave and not taken the quest up (ui/sealedDoorMark.ts) */
  askHollis: 'Speak to Brother Hollis in the library',
  /** the door's say to a hero who hasn't reached the wave yet */
  notYet: (wave: number): string => `First beat wave ${wave} on a battleground`,
} as const;

/** Floor crystal clusters in build order, and the order in which their lights catch from the camera's side. */
export const RIM_CRYSTALS = [-1.62, -0.92, 1.4, 2.45] as const;
export const RIM_ORDER = [2, 3, 0, 1] as const;

/** The stone chamber: its name, the light of its stone and what its stone says when used. */
export const CHAMBER = {
  name: 'The Stone Chamber',
  stoneName: 'Waking Stone',
  stoneVerb: 'Touch the stone',
  /** the line the stair says while the quest hasn't begun (its door sealed and fallen stone at its foot till then) */
  locked: RUINS_KEY.sealed,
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
    guardian: 'the Deepstone Guardian and its sentinels',
    says: 'Pull enemies into a black hole. Only small, non-elite foes are swallowed.',
  },
  ranger: {
    title: 'The Trial of the Patient Eye',
    guardian: 'the Deepstone Guardian and its sentinels',
    says: 'Aim at your first foe. The arrow seeks the rest.',
  },
  warrior: {
    title: 'The Trial of the Unbroken Line',
    guardian: 'the Deepstone Guardian and its sentinels',
    says: 'Become a giant. Throw weak enemies, punch stronger ones and slam the ground.',
  },
};
/** a class with no trial of its own written yet */
export const TRIAL_ANY: TrialOf = {
  title: 'The Trial of the Stone',
  guardian: 'the Deepstone Guardian and its sentinels',
  says: 'The stone waits. Whoever outlasts its guardians earns a power of their own.',
};

/** Where the Trial is fought on the Guardian's Deep's island (data/houses/trialsDeep.ts), as angles round the Waking
 * Stone (rad: 0 toward the way in, +z) and reaches from it (m): the broken columns (the beam's cover), the sentinels'
 * plinths, and where the Deepstone Guardian comes in, behind the stone from the way in (world/trials/ruins.ts,
 * game/trialFight.ts). */
export const TRIAL_ARENA = {
  columns: [0.7, -0.7, 1.75, -1.75, 2.65, -2.65],
  columnReach: 11,
  sentinels: [1.2, -1.2, 2.2, -2.2],
  sentinelReach: 15.5,
  deepstone: Math.PI,
  deepstoneReach: 15,
} as const;
