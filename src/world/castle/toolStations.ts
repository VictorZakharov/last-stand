// The beam hangs in forks, with a clear approach in front to back between
// the dangling pails. Bram's blade rests crosswise on the near edge of his bench.
import type { Stop } from '../../data/castle';

export const RACK: Stop & { backwards: true } = {
  at: [-26, -12.35], facing: Math.PI / 2, deed: 'stand', secs: Infinity, backwards: true,
};
export const APPROACH: Stop = { at: [-24.85, RACK.at[1]], facing: RACK.facing, secs: 0, deed: 'stand' };
export const FORK = { y: 1.5, back: -0.231, post: -0.49, side: 0.298 };
export const PAD = { x: 0.256, y: 1.034, z: 0.625 };
