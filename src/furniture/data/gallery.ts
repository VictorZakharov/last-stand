// Frame ids are saved with the other finishes. Each Valley has its own seeded trees, clouds and reflections.
// Keep the saved indices in this order. Each shelf shows four paintings at a time.
export const COLLECTIONS = [
  { name: 'Classic', works: ['Valley', 'Beacon', 'Citadel', 'Hart'] },
  { name: 'Wildlife', works: ['Owl', 'Koi', 'Fox', 'Moth'] },
  { name: 'Studies', works: ['Orbits', 'Poppies', 'Vessel', 'Harvest'] },
];
export const PICTURES = COLLECTIONS.flatMap(s => s.works);
export const FRAMES = { tableArt: 19, deskArt: 29, loftArt: 7 };
export type Frame = keyof typeof FRAMES;
export const isFrame = (key: string): key is Frame => Object.hasOwn(FRAMES, key);
export const tintable = (key: string) => key !== 'stairs' && !isFrame(key);
