// A motion that starts from another and says only what's different: a sword's from the axe's, stood a little steeper.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** The motion `file` says, with what it's `like` under it. */
export function readMotion(file) {
  const own = JSON.parse(readFileSync(file, 'utf8'));
  // A take promoted to the game and its studio replay use the very same keys.
  if (typeof own.strikeBody === 'string') {
    own.strikeBody = JSON.parse(readFileSync(join(dirname(file), own.strikeBody), 'utf8'));
  }
  if (!own.like) return own;
  return over(readMotion(join(dirname(file), `${own.like}.json`)), own);
}

/** `base` with `own` over it: tracks and settings whole, each place by its own fields; a null takes one out. */
export function over(base, own) {
  const { like, places = {}, pieces = {}, ...rest } = own;
  const merged = { ...base, ...rest, places: { ...base.places }, pieces: { ...base.pieces, ...pieces } };
  for (const [name, place] of Object.entries(places)) {
    merged.places[name] = place && { ...base.places?.[name], ...place };
  }
  for (const part of [merged, merged.places, merged.pieces, ...Object.values(merged.places)]) {
    if (!part) continue;
    for (const [key, value] of Object.entries(part)) if (value === null) delete part[key];
  }
  return merged;
}

/** A motion's sum, the same however its file is laid out: a baked one says whose it is by it. */
export const sumOf = (motion) => createHash('sha256').update(JSON.stringify(motion)).digest('hex').slice(0, 12);
