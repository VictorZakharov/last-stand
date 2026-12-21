// PR 1671's preview seed (#1400): `?at=scrolls` takes the hero into the library as the lobby opens and opens its
// Scrolls of foes, its pictures made as it opens and its foes by battleground. Nothing of the hero's save is changed:
// foes he hasn't met stand greyed as in play. `window.__pr1671.open()` opens it again. Developer mode alone (a PR's
// preview, a dev build).
import { G } from '../state';
import { enterRoom, roomHere } from '../game/rooms';
import { heroSelectOpen } from '../ui/heroSelect';
import { loadingLeft } from '../ui/loading';
import { showStudy } from '../ui/screens/study/study';

export function startPr1671(): void {
  const host = location.hostname;
  if (host !== 'pr-1671.ls.wellscoped.dev' && host !== 'localhost' && host !== '127.0.0.1') return;
  const query = new URLSearchParams(location.search);
  if (query.get('at') !== 'scrolls' || query.has('room')) return;
  const open = (): void => showStudy(true);
  const enter = (): void => {
    if (G.mode !== 'menu') return;
    // (on a first visit the hall of heroes has the camera until a hero is chosen)
    if (heroSelectOpen() || G.arena.hallShown) { requestAnimationFrame(enter); return; }
    if (roomHere() !== 'library') enterRoom('library');
    // (the room built and shown first: opened over the village, the menu stood over the square)
    const shown = (): void => { if (G.arena.room === 'library') open(); else requestAnimationFrame(shown); };
    shown();
  };
  Object.assign(window, { __pr1671: { open } });
  void loadingLeft.then(enter);
}
