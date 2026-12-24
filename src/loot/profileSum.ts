// The browser's profile format, also written when the server completes a trade.
import type { Profile } from '../types';

// --- the save's checksum -------------------------------------------------------------------------------------------
// (a key in the bundle: it tells a save typed into by hand from one this game wrote, no more)
const SALT = 'last-stand:profile:1058';

/** cyrb53: a quick 53-bit hash of a string, as hex. */
export function hash(text: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

/** A profile as it's stored: its JSON with its checksum (`sum`) last. */
export function signedProfile(p: Profile): string {
  const body = JSON.stringify({ ...p, sum: undefined });
  return `${body.slice(0, -1)},"sum":"${hash(SALT + body)}"}`;
}

/** Whether a stored profile, parsed, is as this game wrote it: 'ok', 'none' (no checksum: saved before there was one,
 *  or by an older build) or 'bad' (edited). Takes its `sum` off. */
export function checkSum(p: Profile & { sum?: unknown }): 'ok' | 'none' | 'bad' {
  const sum = p.sum;
  if (sum === undefined) return 'none';
  delete p.sum;
  // (parsed back, its keys keep their order and its numbers their text: the JSON it was hashed as, `sum` left out)
  return typeof sum === 'string' && sum === hash(SALT + JSON.stringify(p)) ? 'ok' : 'bad';
}
