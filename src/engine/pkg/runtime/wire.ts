// An ordered batch contains all resource changes before the frame that uses them.
// A frame owns its transferred buffer until the worker returns it with the image.
import type { Message } from './operations';

export interface Frame {
  deadline: number;
  changed?: number;
  serial: number;
  trace?: string;
  began?: number;
  data?: Float32Array;
  clear?: [number, number, number];
  width: number;
  height: number;
  started: number;
  input?: number;
}
export type Work = { init: [number, number] } | { changes: Message[]; barrier?: number; frame?: Frame };
export interface Result {
  serial: number;
  picture: ImageBitmap;
  recycle?: ArrayBuffer;
  elapsed: number;
  uploads: number;
  operation: string;
  longest: number;
  stats: Float32Array;
  clock: Float64Array;
  temporal: boolean;
  samples: number;
  blocks: number;
  scene?: { nodes: Float32Array; drawn: Uint32Array; held: Float64Array };
  profile?: { parts: Float32Array; shaders: Float32Array };
  asked: Uint32Array;
  alive: number[];
  moved: number[];
  fill: number;
  kept: number;
  whole: number;
  low: Uint32Array;
}
export type Reply = Result | { barrier: number } | { ready: true; names: string } | { error: string };
