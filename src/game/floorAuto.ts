// Autopickup in the lobby (Victor on #1022: "Maybe autopickup toggle key, so players can choose an approach that works
// for them"): on, walking over an item on the floor picks it up (game/groundItems.ts `updateGround`). Off by default,
// so the floor is as it was; Z turns it on or off with a word over the hero, and the pause menu's Settings has it for
// touch. Kept in a cookie, as the floor's tags are.
import { G } from '../state';
import { readCookie, writeCookie } from '../core/cookies';
import { wasPressed } from '../core/input';
import { floatText } from '../ui/floaters';
import { sfx } from '../core/audio';

/** the key that turns it on or off (free in every mode: `renderControlsHelp` in ui/menus.ts shows it) */
export const AUTO_KEY = 'z';
const AUTO_COOKIE = 'last-stand-floor-auto';
let autoOn = typeof document !== 'undefined' && readCookie(AUTO_COOKIE) === 'on';

/** Whether walking over a drop picks it up. */
export const autoPickup = (): boolean => autoOn;

/** Autopickup turned on or off, kept for the next visit unless `persist` is false (the lab's). */
export function setAutoPickup(on: boolean, persist = true): void {
  autoOn = on;
  if (persist && typeof document !== 'undefined') writeCookie(AUTO_COOKIE, on ? 'on' : 'off');
}

/** The pause menu's Autopickup buttons, the one in effect lit (Z turns it over too, so it's lit from here). */
export function renderFloorAutoOptions(): void {
  const on = autoOn ? 'on' : 'off';
  document.querySelectorAll<HTMLElement>('#opt-floor-auto button').forEach((b) => b.classList.toggle('active', b.dataset.g === on));
}

/** Z in the lobby: autopickup turned over, and said over the hero (small, as a pick's own words are). */
export function floorAutoKeys(): void {
  if (G.mode !== 'menu' || G.menuOpen || !wasPressed(AUTO_KEY)) return;
  setAutoPickup(!autoOn);
  renderFloorAutoOptions();
  sfx.click();
  const p = G.player.pos;
  floatText(p.x, 2.2, p.z, `Autopickup ${autoOn ? 'on' : 'off'}`, 'info', autoOn ? '#9fe07a' : '#b8b0a2');
}
