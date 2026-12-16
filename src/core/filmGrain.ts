// A cosmetic preference, independent of Auto and its graphics presets.
import { readCookie, writeCookie } from './cookies';

const KEY = 'last-stand-film-grain';
let enabled = typeof document !== 'undefined' && readCookie(KEY) === 'on';

export const filmGrainOn = (): boolean => enabled;

export function setFilmGrain(on: boolean): void {
  enabled = on;
  writeCookie(KEY, on ? 'on' : 'off');
}
