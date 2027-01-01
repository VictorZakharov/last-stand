// The village forge's work heard (world/places/forge.ts plays these as its smith's hands do them), made of core/audio.ts's
// voices, noise alone: the hammer on the anvil, a blade in the quench tub, the bellows' breath, the grindstone, coal off a
// shovel. Quiet in the village's air, `near` (0 to 1) the hero's share of each, by how far off he is.
import { forgeEffect } from '../../audio/forgeHearing';
import { crack, glide, grit, guard, iron, swellAt, throttle, thump } from '../audio';

/** how loud each is against the rest at its nearest: a craftsman heard at his work, under the village's music */
const LEVEL = 0.3;

/** The hammer met the steel: a hard knock and the anvil's short ring over it, brighter as the steel cools. */
function blow(near: number, heat: number): void {
  const v = forgeEffect(0.002, 0.3), by = LEVEL * near * (0.88 + Math.random() * 0.24);
  crack(v, 0, by * 0.3, v.out, 3000);
  thump(v, 0, 2200, 320, by * 0.5, 0.11);
  // (hot steel gives and swallows the ring; cold, the blow is the anvil's)
  iron(v, 0.002, 4, 1900, 6800, by * (0.42 - 0.22 * heat), 0.42);
  // (the bounce: the hammer let fall back on the face)
  iron(v, 0.13 + Math.random() * 0.02, 2, 2600, 6000, by * 0.08, 0.16);
  v.start(); v.stopAt(v.t + 1.1);
}

/** The blade run into the water: a burst of steam, falling to a bubbling hiss. */
function quench(near: number): void {
  const v = forgeEffect(0.01, 0.25), by = LEVEL * near;
  const steam = glide(v, 'highpass', 0.6, [[0, 2600], [0.25, 1500], [1.9, 3800]]);
  v.loop(steam); steam.connect(swellAt(v, 0, 0.1, by * 0.42, 1.8));
  const boil = glide(v, 'bandpass', 1.1, [[0, 500], [0.5, 760], [1.6, 420]]);
  v.loop(boil); boil.connect(swellAt(v, 0.05, 0.2, by * 0.36, 1.1));
  grit(v, 22, 0.15, 1.7, 500, 2400, by * 0.16);
  v.start(); v.stopAt(v.t + 2.5);
}

/** One breath of the bellows through the coals: air rushing, the fire's low answer. */
function breath(near: number): void {
  const v = forgeEffect(0.05, 0.2), by = LEVEL * near;
  const air = glide(v, 'bandpass', 0.8, [[0, 260], [0.35, 620], [0.95, 240]]);
  v.loop(air); air.connect(swellAt(v, 0, 0.32, by * 0.5, 0.6));
  grit(v, 6, 0.3, 0.6, 1500, 5000, by * 0.08);
  v.start(); v.stopAt(v.t + 1.2);
}

/** The edge on the stone, a stroke of it: called on while it's held there, each running into the next. */
function grind(near: number): void {
  if (throttle('forgeGrind', 330)) return;
  const v = forgeEffect(0.05, 0.12), by = LEVEL * near;
  const stone = glide(v, 'bandpass', 2.2, [[0, 2900 + Math.random() * 500], [0.3, 3500 + Math.random() * 500], [0.7, 3000]]);
  v.loop(stone); stone.connect(swellAt(v, 0, 0.18, by * 0.3, 0.34));
  const low = glide(v, 'bandpass', 1, [[0, 480], [0.6, 520]]);
  v.loop(low); low.connect(swellAt(v, 0, 0.2, by * 0.16, 0.34));
  v.start(); v.stopAt(v.t + 0.75);
}

/** Coal: a shovel into the heap, or its load onto the fire (`thrown`). */
function coal(near: number, thrown: boolean): void {
  const v = forgeEffect(0.004, 0.2), by = LEVEL * near;
  if (!thrown) iron(v, 0, 2, 1400, 3600, by * 0.12, 0.09);
  thump(v, 0.02, 900, 220, by * 0.22, 0.12);
  grit(v, thrown ? 16 : 12, 0.02, 0.4, 700, 3200, by * 0.3);
  v.start(); v.stopAt(v.t + 0.8);
}

/** A tool or a blade set down on wood or iron, or hung on its pegs. */
function set(near: number): void {
  const v = forgeEffect(0.002, 0.2), by = LEVEL * near;
  thump(v, 0, 1300, 260, by * 0.2, 0.08);
  iron(v, 0.004, 3, 2400, 7000, by * 0.12, 0.2);
  v.start(); v.stopAt(v.t + 0.5);
}

/** the forge's work: each quieter the further off he is (`near`), and nothing at all past its reach */
export const forgeSounds = {
  blow: guard((near: number, heat: number) => { if (near > 0) blow(near, heat); }),
  quench: guard((near: number) => { if (near > 0) quench(near); }),
  breath: guard((near: number) => { if (near > 0) breath(near); }),
  grind: guard((near: number) => { if (near > 0) grind(near); }),
  coal: guard((near: number, thrown: boolean) => { if (near > 0) coal(near, thrown); }),
  set: guard((near: number) => { if (near > 0) set(near); }),
};
