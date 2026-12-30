// The search of the Hall's attic, once its shutters let the light in: the chalk a boy left leads down the boards to an
// old wardrobe; the hero and Odo put their shoulders to it and it turns out of the way of the den behind; and on the
// chest in there, under a cloth, is what they came for (the scene of it: game/hornScene.ts). Odo is always a few steps
// off, walking there himself, and says what he sees. What this hero has done is the quest's step, so the wardrobe
// stands as he left it whenever the attic is shown.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { roomAt } from '../data/houses';
import { DEN } from '../data/houses/attic';
import { atticSounds } from '../core/sounds/shutters';
import { smokePuff } from '../fx/particles';
import { clamp, smooth } from '../util';
import { atticMoves } from '../world/atticMoves';
import { LEAD_LINES, odoOut, odoSays, odoSpeaking } from './odoLead';
import { villageObject } from './village';
import { villageUse } from './villageUses';

declare module '../data/village' {
  interface VillageUses { wardrobe: true; hornCloth: true }
}

/** What the search asks of the quest (game/atticQuest.ts hands it in). */
export interface Search {
  /** the shutters are open, the wardrobe's been moved, the horn's been taken */
  lit(): boolean; moved(): boolean; taken(): boolean;
  /** the wardrobe is out of the way; the cloth is to be lifted */
  pushed(): void; lift(): void;
}
let search: Search | null = null;

/** how long the wardrobe takes (s), and where Odo stands to push it, to see the den, and by the window (the attic's frame) */
const PUSH = 3.1;
const ODO_AT = { chalk: [0.62, 0.3, Math.PI], push: [-0.28, DEN.wall + 1.02, Math.PI], den: [0.68, DEN.chest.z + 1.02, Math.PI + 0.2] } as const;

let pushing: number | null = null, told = '';
const z0 = (): number => roomAt('attic');
const _hold = { L: new Vec3(), R: new Vec3() }, UP = new Vec3(0, 1, 0);

/** Odo sent to a place of the attic's, if he isn't bound there. */
function odoTo(name: keyof typeof ODO_AT): void {
  if (told === name) return;
  told = name;
  const [x, z, facing] = ODO_AT[name];
  odoOut()?.goTo(x, z + z0(), facing);
}

export function searchKept(by: Search): void {
  search = by;
  villageObject('atticShutters')!.away = () => by.lit();
  villageObject('atticWardrobe')!.away = () => !by.lit() || by.moved() || pushing !== null;
  villageObject('atticCloth')!.away = () => !by.moved() || by.taken();
}

/** Whether something of the search has him now. */
export const searching = (): boolean => pushing !== null;

/** A frame of it, in the attic (`here`) or not. */
export function updateSearch(dt: number, here: boolean): void {
  const s = search, moves = atticMoves();
  if (!s || !moves) return;
  if (!here) {
    if (pushing !== null) letGo();
    told = '';
    return;
  }
  moves.hornThere(!s.taken());
  // (lying again after a scene given up: it stood where a hand had left it)
  moves.cloth(0);
  if (pushing !== null) return push(dt);
  moves.wardrobe(s.moved() ? 1 : 0);
  const odo = odoOut();
  if (!odo || odo.onLadder || s.taken()) return;
  if (s.moved()) odoTo('den');
  else if (s.lit()) {
    if (told !== 'chalk' && told !== 'push') odoSays(LEAD_LINES.chalk);
    // (he goes ahead to the wardrobe once he's had a look at what he drew)
    if (told === 'push') {
      if (odo.arrived && !odoSpeaking() && !asked) {
        asked = true;
        odoSays(LEAD_LINES.wardrobe);
      }
    } else if (told === 'chalk' && odo.arrived && !odoSpeaking()) odoTo('push');
    else odoTo('chalk');
  }
}
let asked = false;

/** The two of them pushing: it sticks, then goes. */
function push(dt: number): void {
  pushing = Math.min(PUSH, pushing! + dt);
  const t = pushing, k = smooth(clamp((t - 0.55) / (PUSH - 0.95), 0, 1)), hero = G.player, odo = odoOut();
  atticMoves()!.wardrobe(k);
  const ease = smooth(clamp(t / 0.45, 0, 1)) * (1 - smooth(clamp((t - PUSH + 0.4) / 0.4, 0, 1)));
  hero.scenePose = { from: 'push', to: 'push', mix: 1, weight: ease, dt };
  hero.facing = Math.PI;
  // (each goes after it as it turns, no further than the gap)
  hero.pos.z -= dt * 0.17 * smooth(clamp((t - 0.55) / 0.5, 0, 1));
  if (odo) {
    odo.gaze = null;
    for (const [side, x] of [['L', -0.24], ['R', 0.18]] as const) {
      const p = odo.root.position;
      _hold[side].set(p.x - x, 1.18, p.z - 0.5);
      odo.grips[side] = { at: _hold[side], axis: UP, radius: 0.05, reach: ease * 0.9, curl: 0.1 };
    }
  }
  if (Math.random() < dt * 9 * Math.sin(k * Math.PI)) {
    smokePuff({ x: -0.6 + Math.random() * 1.2, y: 0.08, z: DEN.wall + z0() - Math.random() * 0.6 },
      { count: 1, color: 0x8d8272, alpha: 0.16, size: 0.3, sizeEnd: 0.9, life: 1.6, speed: 0.3, rise: 0.12 });
  }
  if (t < PUSH) return;
  letGo();
  search!.pushed();
  odoSays(LEAD_LINES.den);
}

function letGo(): void {
  pushing = null;
  const hero = G.player, odo = odoOut();
  hero.scenePose = null;
  hero.inScene = false;
  hero.seizedUntil = -1;
  if (odo) odo.grips.L = odo.grips.R = null;
}

villageUse('wardrobe', {
  use() {
    if (pushing !== null || G.player.seized) return;
    pushing = 0;
    asked = true;
    const hero = G.player;
    hero.walkTo = null;
    hero.seize(PUSH + 0.5);
    hero.inScene = true;
    atticSounds.wardrobe();
  },
  shows: () => pushing !== null,
});
villageUse('hornCloth', {
  use() { if (!G.player.seized) search?.lift(); },
  shows: () => false,
});
