// PR 1685's preview seed (#749): `?at=crossbow` makes the lobby's hero the ranger, puts a Rare Crossbow in his hands and
// a Rare Hunting Bow and Ember Bow in his bag, so the crossbow's own skills and the swap back to a bow's can be tried in
// the training yard. Developer mode alone (a PR's preview, a dev build).
import { G } from '../state';
import { heroSelectOpen } from '../ui/heroSelect';
import { loadingLeft } from '../ui/loading';
import { stashNew, wearNew } from './gear';
import type { DevHooks } from './index';

export function startPr1685(hooks: DevHooks): void {
  const host = location.hostname;
  if (host !== 'pr-1685.ls.wellscoped.dev' && host !== 'localhost' && host !== '127.0.0.1') return;
  if (new URLSearchParams(location.search).get('at') !== 'crossbow') return;
  let asked = false;
  const equip = (): void => {
    // (on a first visit the hall of heroes has the camera until a hero is chosen)
    if (G.mode !== 'menu' || heroSelectOpen() || G.arena.hallShown) { requestAnimationFrame(equip); return; }
    if (G.profile.classId !== 'ranger') {
      if (!asked) hooks.switchClass('ranger');
      asked = true;
      requestAnimationFrame(equip);
      return;
    }
    if (G.profile.equipped.weapon?.base === 'Crossbow') return;
    stashNew('weapon', 'Ember Bow', 'rare');
    stashNew('weapon', 'Hunting Bow', 'rare');
    wearNew('weapon', 'Crossbow', 'rare');
    hooks.gearChanged();
  };
  void loadingLeft.then(equip);
}
