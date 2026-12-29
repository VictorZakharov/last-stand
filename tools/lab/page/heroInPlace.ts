// Another class's hero in the place of the one in play, for a check whose answer depends on who walks: run after other
// checks on one page it had whoever they left, and the Warrior alone slid a metre past the spot he was sent to.
import { G } from '../../../src/state';
import { Player } from '../../../src/entities/player';
import { loadProfile } from '../../../src/loot/profile';
import { buildHotbar } from '../../../src/ui/hud';

/** The hero's two lights in the scene are every local hero's, taken back by the one put back. */
type Lit = { activateLights(): void };

/**
 * A hero of class `id` where the one in play stands, dressed as his profile has him, the other out of the scene and
 * whole until the returned call puts him back where this one stands then. The class in play already: nothing changes.
 */
export function heroInPlace(id: string): () => void {
  const kept = G.player;
  if (kept.cls.id === id) return () => {};
  const keptProfile = G.profile;
  const slot = G.players.indexOf(kept);
  kept.stowed();
  G.profile = loadProfile(id);
  const hero = new Player(id, G.profile.equipped);
  hero.slot = kept.slot;
  hero.spawn.copy(kept.spawn);
  G.players[slot] = hero;
  G.player = hero;
  hero.place(kept.pos.clone(), kept.facing);
  buildHotbar(hero);
  return () => {
    const at = hero.pos.clone();
    hero.dispose();
    G.profile = keptProfile;
    G.players[slot] = kept;
    G.player = kept;
    G.scene.add(kept.obj);
    (kept as unknown as Lit).activateLights();
    kept.heroAsOne.resume();
    kept.place(at, hero.facing);
    buildHotbar(kept);
  };
}
