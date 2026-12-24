// The switches of his arms' modules, which an A/B's other commit may not have (`tavern --ab` copies the lab's page code
// into its tree, and a named import of what isn't there stops the page loading): each is null, or a stand-in, there.

type Closes = typeof import('../../../src/entities/models/keeperCloses');
type Forearm = typeof import('../../../src/entities/models/keeperForearm');
type Wrist = typeof import('../../../src/entities/models/keeperWrist');
type Grip = typeof import('../../../src/entities/models/stickGrip');

const only = <Module>(found: Record<string, Module>): Module | undefined => Object.values(found)[0];
const closes = only(import.meta.glob<Closes>('../../../src/entities/models/keeperCloses.ts', { eager: true }));
const forearm = only(import.meta.glob<Forearm>('../../../src/entities/models/keeperForearm.ts', { eager: true }));
const wrist = only(import.meta.glob<Wrist>('../../../src/entities/models/keeperWrist.ts', { eager: true }));
const grip = only(import.meta.glob<Grip>('../../../src/entities/models/stickGrip.ts', { eager: true }));

/** whether his bare forearms are one skin with his hands, their rims there to read */
export const ONE_SKIN = !!forearm;
/** his fists brought onto a handle as it lies (`keeperCloses.ts`) */
export const CLOSES: { on: number } = closes?.CLOSES ?? { on: 0 };
/** his forearms' skin taken with his hands' turns (`keeperForearm.ts`) */
export const BARE_FOREARM: { follows: number } = forearm?.BARE_FOREARM ?? { follows: 0 };
/** his wrists' rules (`keeperWrist.ts`) */
export const KEEPER_WRISTS: { on: number; thumbUp: number } = wrist?.KEEPER_WRISTS ?? { on: 0, thumbUp: 0 };
/** his fingers closed on what they hold (`stickGrip.ts`) */
export const STICK: { on: number } = grip?.STICK ?? { on: 0 };
/** the closings solved as he held a thing, not as he was built (`stickGrip.ts`) */
export const SOLVED_LATE: ReadonlySet<string> = grip?.SOLVED_LATE ?? new Set<string>();
