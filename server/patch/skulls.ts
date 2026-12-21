// The Ossuary Twins' belt skulls (entities/models/beltSkull.ts) with nothing to draw: their places on the rope and in
// the air are the fight's, their sculpt only the page's. Making it loaded a simplifier that came in when it came in,
// and two rooms of one start no longer held the same things in the same order (freeze.ts numbers them).
import { Geometry, Material } from '../../src/engine/api/index.ts';

const shape = new Geometry(), look = new Material();
const made = { bone: look, iron: look, eyes: { bomb: look, poison: look }, skull: shape, jaw: shape, eye: shape, ring: shape };

export const parts = () => made;
export const readyBeltSkulls = (): Promise<void> => Promise.resolve();
export const skullRest = (): number => 0;
