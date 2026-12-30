// The film of the night the wall fell (game/hornFilm.ts), as Kenneth passed its storyboard: its shots 2 to 11, each with
// its camera, its light and Odo's line over it. Shots 1 and 12 are the attic's, 13 the village's (game/atticQuest.ts).
// The set's frame: the wall along x at z = 0, the wood beyond it (-z), the village behind (+z).

export type At = readonly [x: number, y: number, z: number];
export type HornLook = 'night' | 'fire' | 'moon' | 'dawn';
export interface HornShot {
  id: 'father' | 'torches' | 'breach' | 'cart' | 'mud' | 'blows' | 'windows' | 'line' | 'charge' | 'dawn';
  /** how long it's held (s) */
  for: number;
  look: HornLook;
  from: At; to: At; aim: At; aimTo: At;
  fov: readonly [number, number];
  /** what Odo says over it, from when (s into it) */
  says?: { at: number; text: string };
}

export const HORN_SHOTS: readonly HornShot[] = [
  { id: 'father', for: 4.4, look: 'night', from: [-2.9, 3.95, -3], to: [-3.4, 3.8, -2.35], aim: [-4.2, 3.72, 1], aimTo: [-4.25, 3.72, 1], fov: [41, 36],
    says: { at: 0.5, text: 'If you hear it, you come running. Everybody does.' } },
  { id: 'torches', for: 4.2, look: 'night', from: [-3.3, 4.75, 4.2], to: [-3.3, 5, 3.6], aim: [-2.4, 1.9, -12], aimTo: [-1.5, 0.6, -24], fov: [50, 44],
    says: { at: 1.1, text: 'The Tollmen. They’d come for all of it.' } },
  { id: 'breach', for: 3.6, look: 'fire', from: [-2.7, 0.8, 9.3], to: [-3, 0.65, 9.9], aim: [-5, 2, 0], aimTo: [-5, 1.6, 0], fov: [50, 54] },
  { id: 'cart', for: 3.6, look: 'fire', from: [-3.5, 0.55, 4.6], to: [-3.9, 0.55, 4.9], aim: [-4.4, 0.62, 8], aimTo: [-4.4, 0.62, 8], fov: [34, 26],
    says: { at: 0.8, text: 'I hid. I was seven.' } },
  { id: 'mud', for: 4.2, look: 'fire', from: [-5.2, 0.7, 9.6], to: [-5, 0.6, 9.3], aim: [-3.3, 0.8, 6], aimTo: [-3.2, 1, 5.8], fov: [48, 44],
    says: { at: 0.7, text: 'Then I saw it. And nobody was blowing it.' } },
  { id: 'blows', for: 4.8, look: 'moon', from: [-5.75, 0.8, 6.7], to: [-5.6, 0.72, 6.2], aim: [-4.62, 1.5, 2.6], aimTo: [-4.65, 1.66, 2.6], fov: [42, 33] },
  { id: 'windows', for: 4.8, look: 'moon', from: [-5.4, 2.9, -2.6], to: [-3.2, 8.8, -4], aim: [-3.4, 1.7, 9], aimTo: [0, 1.6, 20], fov: [52, 56] },
  { id: 'line', for: 4.6, look: 'fire', from: [-6.6, 1.25, 4.9], to: [1.6, 1.35, 4.2], aim: [-3.9, 1.3, 8.6], aimTo: [0.3, 1.25, 8.6], fov: [42, 40],
    says: { at: 1.2, text: 'Farmers. And they came.' } },
  { id: 'charge', for: 4.2, look: 'fire', from: [-3.1, 1, 14], to: [0.4, 1.1, 13.8], aim: [-3, 1.4, 8.6], aimTo: [1.6, 1.35, 8.6], fov: [46, 44] },
  { id: 'dawn', for: 5.6, look: 'dawn', from: [-3.5, 1.25, 2.6], to: [-1.9, 3.7, 1], aim: [-5.2, 0.95, 5.2], aimTo: [-5.2, 0.9, 6.2], fov: [38, 46],
    says: { at: 0.9, text: 'Dad never got up to hear it. I couldn’t blow it again.' } },
];
/** how long the whole of it is (s), and when each shot begins */
export const HORN_FILM = HORN_SHOTS.reduce((sum, s) => sum + s.for, 0);
export const SHOT_STARTS: readonly number[] = HORN_SHOTS.map((_, k) => HORN_SHOTS.slice(0, k).reduce((sum, s) => sum + s.for, 0));
