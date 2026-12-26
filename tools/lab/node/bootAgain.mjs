// Which of a page's failed boots are worth one more (`side.mjs`'s `openPage`), and what's said of it.

/** what a boot that ended on its loading screen's error says (`bootBy` in side.mjs) */
const BOOT_FAILED = 'the game failed to boot';
/** what the game says where the browser gives it no WebGL 2 */
const NO_WEBGL = 'does not support WebGL 2';
/** what Chrome says of a request it dropped, too many asked for at once: the dev server hands out every module apart,
 *  and on a busy PC the rooms' and the heads' workers ask for hundreds before the first is answered */
const DROPPED = 'ERR_INSUFFICIENT_RESOURCES';

/**
 * Why a boot that failed saying `message` is worth another, or null where it isn't: the GPU's process gave it nothing,
 * or the browser dropped files it asked for (the room a lost worker file was to build waits for good, and the boot
 * gave up on it). The server has them made by the next boot, so it asks for fewer at once. A boot that fails for the
 * tree's own fault fails again.
 */
export function whyBootAgain(message) {
  if (message.includes(DROPPED)) return 'lost files it asked for, too many at once';
  if (!message.includes(BOOT_FAILED)) return null;
  return message.includes(NO_WEBGL) ? 'found no WebGL 2' : 'failed';
}
