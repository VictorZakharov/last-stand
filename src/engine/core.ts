// What every part of the bridge shares (`bridge.ts`): the engine's handle, the views of its memory the frame is
// written into, the counts of what it holds and of what a frame handed over, and what wasn't handed over by its kind.
import type { Engine, InitOutput } from './pkg/bulwark';
import { ScenePreparation } from './pkg/bulwark.js';
import type { Node } from './api/index.ts';
import type { Tape } from './tape';
import { GLOBALS } from './globals';

/** how many floats a record is (`RECORD_FLOATS` in the engine's plan.rs: its ids and flags, its matrix, its own
 *  numbers, `ownNumbers.ts`) */
export const RECORD = 36;
/** the largest side a map is handed over at */
export const MAX_MAP = 2048;

/** What a frame handed over and drew. */
export interface FrameStats {
  /** 1 where the counts are a frame's drawn over a still scene (`Bridge.overDrawn`): its draws and the GPU's time
   *  for it are what's over the scene alone, for a reader that wants whole frames' */
  still: number;
  records: number;
  draws: number;
  shadowDraws: number;
  /** the triangles the sun's shadow drew */
  shadowTriangles: number;
  /** how many frames in a row kept the sun's shadow map as it was (nothing that casts moved, or its turn) */
  shadowsKept: number;
  /** the draws of the pass at a share of the scene's pixels (the engine's gpu/low.rs) */
  lowDraws: number;
  /** Missed light assignments in the ground grid. A cell has one bit per frame light. */
  lightsLeftOut: number;
  /** the instances the engine's placed fields kept (the meadow's blades shown), and how many they counted, a few
   *  frames late (Bulwark's gpu/placed.rs; none with fields placed at their vertices) */
  fieldKept: number;
  fieldCounted: number;
  /** the records of what's see-through drawn solid, with what's opaque (`Materials.solidNow`) */
  solid: number;
  /** the heroes' pieces that cast from the shadow's fewer triangles (`casterGeometry`) */
  casters: number;
  objects: number;
  culled: number;
  triangles: number;
  gpuMs: number;
  /** how many frames' GPU times have come back so far, and whether one is on its way (a frame drawn meanwhile
   *  isn't timed): a profile tells the frame it timed from the one before by them */
  gpuReads: number;
  /** the meshes of the hero's arms drawn through his eyes, by their own view */
  arms: number;
  gpuBusy: number;
  /** the walk of the scene, then the engine's own work, ms */
  /** local transforms sent to the renderer */
  placeMs: number;
  walkMs: number;
  engineMs: number;
  /** handed over this frame */
  newMeshes: number;
  /** meshes whose vertices moved, written into the buffers they had */
  movedMeshes: number;
  newTextures: number;
  newMaterials: number;
  /** the faces of a lamp's (or a place's own light's) shadow of what stands still drawn this frame, a lamp's six at
   *  most: drawn once, a lamp a frame (`lampShadows.ts`) */
  lampFaces: number;
  /** the faces of the movers' shadows by their nearest lamps drawn this frame, each holding one (`LampShadows.moved`) */
  moverFaces: number;
}

export class Core {
  readonly preparation = new ScenePreparation<Node>();
  readonly toPrepare = this.preparation.pending;
  readonly stats: FrameStats = {
    still: 0, records: 0, draws: 0, shadowDraws: 0, shadowTriangles: 0, shadowsKept: 0, lowDraws: 0, lightsLeftOut: 0, fieldKept: 0, fieldCounted: 0, solid: 0, casters: 0, objects: 0, culled: 0, triangles: 0, gpuMs: 0, gpuReads: 0, gpuBusy: 0, arms: 0, placeMs: 0, walkMs: 0,
    engineMs: 0, newMeshes: 0, movedMeshes: 0, newTextures: 0, newMaterials: 0, lampFaces: 0, moverFaces: 0,
  };
  /** what wasn't handed over, by its kind, on the last frame */
  readonly skipped = new Map<string, number>();
  /** how many of each the engine holds */
  readonly held = { meshes: 0, textures: 0, materials: 0, sets: 0 };

  /** the frame being handed over, counted from the first */
  frame = 0;
  private _records!: Float32Array;
  private _bones!: Float32Array;
  private _globals!: Float32Array;
  capacity = 0;
  boneCapacity = 0;
  /** the records and the bones' floats written this frame */
  count = 0;
  boneFloats = 0;
  /** the largest side a map is handed over at (a tape's maps are smaller: its file is mostly maps) */
  mostMap = MAX_MAP;
  /** the tape a frame is being written down as (`Bridge.capture`); the engine is its recorder meanwhile */
  tape: Tape | null = null;
  /** the tape is one of a stream (`Bridge.streamTapes`): a mesh's vertices written again in place and what's let go
   *  are written on it too, as the replay keeps what the tapes before handed over */
  streaming = false;
  /** a tape is written that holds what's handed over alone, so nothing is written in place or let go meanwhile (a
   *  capture's: every id it names must be one it handed over) */
  get tapeFrozen(): boolean { return this.tape !== null && !this.streaming; }

  constructor(public engine: Engine, private wasm: InitOutput) {
    this.takeViews(4096, 16 * 256);
  }

  /** The engine's memory viewed again, with room for `records` and `boneFloats`: growing either moves it. */
  takeViews(records: number, boneFloats: number): void {
    const recordsAt = this.engine.records(records), bonesAt = this.engine.bones(boneFloats);
    const globalsAt = this.engine.globals(), memory = this.wasm.memory.buffer;
    this._records = new Float32Array(memory, recordsAt, records * RECORD);
    this._bones = new Float32Array(memory, bonesAt, boneFloats);
    this._globals = new Float32Array(memory, globalsAt, GLOBALS.all);
    this.capacity = records;
    this.boneCapacity = boneFloats;
  }

  /** Views into WASM linear memory, refreshed automatically if any prior WASM call grew and detached the buffer. */
  get records(): Float32Array {
    if (this._records.buffer !== this.wasm.memory.buffer) this.takeViews(this.capacity, this.boneCapacity);
    return this._records;
  }
  get bones(): Float32Array {
    if (this._bones.buffer !== this.wasm.memory.buffer) this.takeViews(this.capacity, this.boneCapacity);
    return this._bones;
  }
  get globals(): Float32Array {
    if (this._globals.buffer !== this.wasm.memory.buffer) this.takeViews(this.capacity, this.boneCapacity);
    return this._globals;
  }

  /** The engine's memory as it stands (a call into it that grows it moves it). */
  get memory(): ArrayBuffer {
    return this.wasm.memory.buffer;
  }

  /** The views taken again if a call into the engine grew its memory under them. */
  freshViews(): void {
    if (this._records.buffer !== this.wasm.memory.buffer) this.takeViews(this.capacity, this.boneCapacity);
  }

  skip(kind: string): void {
    this.skipped.set(kind, (this.skipped.get(kind) ?? 0) + 1);
  }
}
