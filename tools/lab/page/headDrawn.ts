// Where one of the village's folk's head hangs as it's drawn: on his own
// body's head (src/entities/models/person/worn.ts),
// his hat on it too, or on the rig's head joint till that has come.
import type { Node } from './sceneApi.ts';
import type { Worn } from '../../../src/entities/models/person/worn';

/** What his head's pieces hang on: `joint`, the rig's, till he's grown. */
export const headDrawn = (joint: Node, worn: Worn | undefined): Node => (worn?.real?.body ? worn.real.root : joint);
