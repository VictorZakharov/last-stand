// Where one of the village's folk's head hangs as it's drawn: on the rig's head joint, or on his own body's head once he
// has one grown with him (`dressed` in src/entities/models/person/worn.ts), his hat on it too.
import type { Node } from './sceneApi.ts';
import type { Worn } from '../../../src/entities/models/person/worn';

/** What his head's pieces hang on: `joint`, the rig's, for one who keeps the body the game built him. */
export const headDrawn = (joint: Node, worn: Worn | undefined): Node => (worn?.dressed ? worn.real!.root : joint);
