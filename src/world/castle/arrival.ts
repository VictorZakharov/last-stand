// Prepare detached worker results ahead of the arch. No room, GPU allocations or
// village hooks until the player actually heads in. Drop unused batches after a detour.
import { startScenery } from './scenery';
import { prepare } from './wardPrep';
import { markRoom } from '../roomMarks';

const begin = () => ({
  floors: prepare('floors'),
  scenery: navigator.hardwareConcurrency >= 6 ? startScenery() : undefined,
});
let pending: ReturnType<typeof begin> | undefined;
let expiry: ReturnType<typeof setTimeout> | undefined;
let taken = false;

export function prepareArrival(): void {
  if (taken || pending || !(navigator.hardwareConcurrency >= 6)) return;
  markRoom('castle', 'geometry requested ahead');
  pending = begin();
  expiry = setTimeout(() => { pending = undefined; }, 30000);
}

export function takeArrival(): ReturnType<typeof begin> {
  taken = true;
  clearTimeout(expiry);
  const result = pending ?? begin();
  pending = undefined;
  return result;
}
