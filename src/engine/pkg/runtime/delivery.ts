export interface Delivered {
  serial: number;
  ms: number;
  worker: number;
  uploads: number;
  operation: string;
  longest: number;
  input?: number;
  bytes: number;
  temporal: boolean;
  /** The device's counters for this picture and any older GPU queries completed by it. */
  stats: Float32Array;
  clock: Float64Array;
}
export const delivery = {
  /** Optional User Timing correlation label. A host can trace named pictures without profiling all tasks. */
  trace: '',
  webgl: false,
  active: false, sent: 0, shown: 0, replaced: 0, failed: '', rigJobs: 0, poses: 0, hierarchies: 0,
  observe: null as null | ((read: Delivered) => void),
  input: null as null | (() => void),
  drain: null as null | ((pictureOnly?: boolean) => Promise<void>),
};
