// The ward and household run on Wardenhollow time. The riders' nine beds and the Marshal's are kept empty.
import type { CastleSpeaker, Livery, WardSpot } from './castle';

export type Duty = 'work' | 'supper' | 'sleep';
type Job = CastleSpeaker | Livery;
interface Shift {
  rise: number;
  bed: number;
  /** A break at the watch-fire or at the long tables, starting at this hour. */
  supper?: number;
  place?: WardSpot;
}

const HOURS: Record<Exclude<Job, 'guard'>, Shift> = {
  // sorted
  carrier: { rise: 5.75, bed: 20.5, supper: 17.5, place: [1.7, -6.6] },
  castellan: { rise: 6.5, bed: 23, supper: 19, place: [-1.8, -8.2] },
  chronicler: { rise: 8, bed: 23.5, supper: 19, place: [0.85, 1.6] },
  cook: { rise: 4.75, bed: 21.5 },
  falconer: { rise: 6, bed: 20, supper: 18, place: [1.75, -8.3] },
  gardener: { rise: 5.5, bed: 20.25, supper: 18, place: [1.75, -6.8] },
  gateSergeant: { rise: 7, bed: 23.75, supper: 19, place: [1.7, -7.4] },
  housekeeper: { rise: 5.75, bed: 21, supper: 18.5, place: [-0.85, -0.8] },
  page: { rise: 6.25, bed: 22 },
  quartermaster: { rise: 6.75, bed: 22.5, supper: 18.5, place: [-0.85, 1.6] },
  recruit: { rise: 7.5, bed: 18.5 },
  smith: { rise: 6, bed: 21, supper: 18, place: [-1.7, -7] },
  stablehand: { rise: 5, bed: 20.75, supper: 17.5, place: [1.7, -8.35] },
};

/** The two watches overlap by day. One of each pair holds the door and the stairs overnight. */
export function duty(job: Job, hour: number, secondWatch = false): Duty {
  if (job === 'guard') return (secondWatch ? hour >= 2 && hour < 10 : hour >= 18 || hour < 2) ? 'sleep' : 'work';
  const { rise, bed, supper } = HOURS[job];
  if (hour < rise || hour >= bed) return 'sleep';
  return supper !== undefined && hour >= supper && hour < supper + 0.5 ? 'supper' : 'work';
}

export const supperSpot = (job: Job): WardSpot | undefined => job === 'guard' ? undefined : HOURS[job].place;
