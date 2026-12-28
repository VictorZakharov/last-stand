// The wire format shared with motion::program.

/** The instructions' codes (Bulwark's `op_of`). */
export const OP = {
  const: 0, input: 1, local: 2, setLocal: 3, output: 4,
  add: 5, sub: 6, mul: 7, div: 8, neg: 9, abs: 10, min: 11, max: 12, pow: 13, sin: 14, cos: 15,
  less: 16, lessOrEqual: 17, equal: 18, orIfNaN: 19,
  get: 20, set: 21, jumpIfZero: 22, jump: 23,
  legsUpdate: 24, legsReset: 25, legsBodyPhase: 26, legsThighForward: 27, legsHipsTurn: 28,
  greater: 29, greaterOrEqual: 30, kept: 31, setKept: 32, atan2: 33, hypot: 34, exp: 35,
} as const;

/** How many numbers an instruction takes on the wire. */
export const OP_NUMBERS = 3;

/** A joint's numbers a program reads and writes, as the engine numbers them (`Channel`). */
export const CHANNELS = ['rx', 'ry', 'rz', 'px', 'py', 'pz', 'sx', 'sy', 'sz'] as const;
export type ChannelName = typeof CHANNELS[number];

/** `LegsBodyPhase`'s side for the body's own (neither foot's). */
export const BODY_SIDE = 2;
