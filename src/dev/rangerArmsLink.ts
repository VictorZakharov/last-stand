// The Ranger's weapons to try (#749), for a preview and for a dev build's `?at=crossbow`: a Rare Crossbow in his hands,
// a Rare Ember Bow and Hunting Bow in his bag. Each is given on its own, to any Ranger who hasn't one: given all
// together to one without a Crossbow in hand, and by the link alone, Victor's Ranger had the Crossbow of an earlier
// build and never got the Ember Bow ("could not test ember bow", "you did not seed"). On the preview it needs no link and
// follows every hero and save slot played there. Developer mode alone (a PR's preview, a dev build).
import { G } from '../state';
import { RUN } from '../data/balance';
import { saveProfile } from '../loot/profile';
import { heroSelectOpen } from '../ui/heroSelect';
import { loadingLeft } from '../ui/loading';
import { stashNew, wearNew } from './gear';
import type { DevHooks } from './index';

/** the preview whose Rangers are all given them */
const PREVIEW = 'pr-1992.ls.wellscoped.dev';
const SPARE = ['Ember Bow', 'Hunting Bow'];
/** how often the hero in play is looked at (ms) */
const EVERY = 400;

// (a new Ranger's first weapon may be a common one of them: that doesn't count)
const holds = (base: string): boolean => {
  const { equipped, inventory, stash } = G.profile;
  return [equipped.weapon, ...inventory, ...stash].some((item) => item?.base === base && item.rarity !== 'common');
};

/** Room for one more in the bag: its last item goes to the chest, or where that's full too, is let go. */
function makeRoom(): void {
  const { inventory, stash } = G.profile;
  if (inventory.length < RUN.stores.inventory) return;
  const last = inventory.pop();
  if (last && stash.length < RUN.stores.stash) stash.push(last);
  saveProfile(G.profile);
}

/** What the Ranger in play lacks of them, given him; returns the bases given. */
export function giveRangerArms(hooks: Pick<DevHooks, 'gearChanged'>): string[] {
  const given: string[] = [];
  for (const base of SPARE) {
    if (holds(base)) continue;
    makeRoom();
    if (stashNew('weapon', base, 'rare')) given.push(base);
  }
  if (!holds('Crossbow')) {
    makeRoom();
    wearNew('weapon', 'Crossbow', 'rare');
    given.push('Crossbow');
  }
  if (given.length) hooks.gearChanged();
  return given;
}

export function startRangerArmsLink(hooks: DevHooks): void {
  const linked = new URLSearchParams(location.search).get('at') === 'crossbow';
  if (location.hostname !== PREVIEW && !linked) return;
  let switched = !linked;
  const seen = new WeakSet<object>();
  const look = (): void => {
    setTimeout(look, EVERY);
    // (on a first visit the hall of heroes has the camera until a hero is chosen)
    if (G.mode !== 'menu' || heroSelectOpen() || G.arena.hallShown || seen.has(G.profile)) return;
    if (G.profile.classId !== 'ranger') {
      if (!switched) hooks.switchClass('ranger');
      switched = true;
      return;
    }
    seen.add(G.profile);
    giveRangerArms(hooks);
  };
  void loadingLeft.then(look);
}
