// Record a real cast. Keep game imports lazy for lab comparisons.
import type { Lab } from '../lab';
/** When to swat relative to the incoming bolt. */
export type Timing =
  | 'timed'
  | 'early'
  | 'late'
  | 'idle'
  | 'leftIn'
  | 'leftEdge'
  | 'leftOut'
  | 'rightIn'
  | 'rightEdge'
  | 'rightOut'
  | 'turnIn'
  | 'turnOut'
  | 'held'
  | 'charged'
  | 'diagonal'
  | 'side'
  | 'away'
  | 'rampage'
  | 'equipped';
/** Timing and camera settings for one bolt recording. */
export interface BoltTake {
  film: boolean;
  close: boolean;
  overhead: boolean;
  timing: Timing;
}

/** Load and record the selected bolt encounter. */
export async function boltswat(lab: Lab, options: BoltTake) {
  const { recordBolt } = await import('../boltTake');
  return recordBolt(lab, options);
}
