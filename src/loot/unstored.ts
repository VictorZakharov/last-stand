// The heroes' saves this browser refused to store (its storage full, or closed to the page): each kept here as he
// stands, tried again until the browser takes it, and given to whoever asks for that hero meanwhile (`peekProfile`,
// `loadProfile` in profile.ts: read from storage, he had lost all he did since). The player is told while any is
// (ui/cloudToast.ts, and the summary's note as he banks). Before, a refused save was said to nobody: he played on, and
// what he banked was gone at the next visit. Its test: unstored.test.ts; end to end, `lab saverefused`.
import type { Profile } from '../types';

/** what the summary says of a bank this browser refused */
export const SPOILS_UNSTORED = 'This browser could not save your spoils. Keep this page open while it tries again.';

/** the wait before the refused saves are tried again (s), doubled each time to its most */
const RETRY = { first: 5, most: 60 };

/** each refused save by its storage key: the hero as he stands, and what stores him */
const refused = new Map<string, { profile: Profile; store: () => void }>();
let wait = RETRY.first;
let timer: ReturnType<typeof setTimeout> | undefined;
let changed: () => void = () => undefined;

/** `fn` called as a first save is refused, and again once none is left. */
export function onUnstored(fn: () => void): void { changed = fn; }

/** Whether this browser holds less than what was played: a save it refused waits still. */
export const anyUnstored = (): boolean => refused.size > 0;

/** The hero under storage key `key` as he stands, his save refused; or null, storage having him. */
export const unstoredSave = (key: string): Profile | null => refused.get(key)?.profile ?? null;

/** `profile`'s save under `key` was refused: `store` (which says so again if it is once more) is tried later. */
export function saveRefused(key: string, profile: Profile, store: () => void): void {
  const first = !refused.size;
  refused.set(key, { profile, store });
  timer ??= setTimeout(retry, wait * 1000);
  if (first) changed();
}

/** The save under `key` written, by us or over us (another tab, a cloud download, the slot erased): nothing of it
 *  waits. No key: every save's. */
export function saveSettled(key?: string): void {
  if (!refused.size) return;
  if (key === undefined) refused.clear();
  else refused.delete(key);
  if (refused.size) return;
  clearTimeout(timer);
  timer = undefined;
  wait = RETRY.first;
  changed();
}

/** Every refused save tried now. Whether storage has them all. */
export function storeRefused(): boolean {
  for (const { store } of [...refused.values()]) store();
  return !refused.size;
}

function retry(): void {
  timer = undefined;
  wait = Math.min(RETRY.most, wait * 2);
  storeRefused();
}
