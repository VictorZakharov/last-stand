// The game's tunable values set from the lab's `--tune` (src/core/tuning.ts).
import '../../../src/core/tuning';

/** Sets the game's tunable values (`Fixture.tune`; src/core/tuning.ts), each by its path: whole lists first, then
 *  some of a list's numbers (`path[i,j]`, each to its one value) over what's set then. */
export function setTunes(tunes: Record<string, number[]>): void {
  const paths = Object.keys(tunes);
  if (!paths.length) return;
  if (!window.__tune) throw new Error('lab: --tune: this game has no tunable values');
  const some = paths.filter((path) => path.endsWith(']'));
  for (const path of paths.filter((path) => !path.endsWith(']'))) window.__tune(path, tunes[path]);
  for (const path of some) setSomeOf(path, tunes[path][0]);
}

/** What the values `paths` name are now, whole lists for some of a list's numbers: handed to `setTunes` later, they
 *  are put back. */
export function tunesNow(paths: string[]): Record<string, number[]> {
  if (!paths.length) return {};
  if (!window.__tuned) throw new Error('lab: --tune: this game reads no tunable value back to put it back');
  const whole = paths.map((path) => path.replace(/\[[\d,]+\]$/, ''));
  return Object.fromEntries(whole.map((path) => [path, [...window.__tuned!(path)]]));
}

/** Some of a tunable list's numbers set to `value` (`path[i,j]`: the list's path and the numbers' places). */
function setSomeOf(path: string, value: number): void {
  const [, list, places] = /^(.+)\[([\d,]+)\]$/.exec(path)!;
  if (!window.__tuned) throw new Error('lab: --tune: this game reads no tunable value back to set some of one');
  const numbers = [...window.__tuned(list)];
  for (const place of places.split(',').map(Number)) {
    if (place >= numbers.length) throw new Error(`lab: --tune: ${list} has ${numbers.length} numbers, no ${place}`);
    numbers[place] = value;
  }
  window.__tune!(list, numbers);
}
