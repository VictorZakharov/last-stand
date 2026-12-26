// `lab coop --scenarios duel-feint` on each page (node/coopDuelFeint.mjs): in a duel the host's warrior taps his weapon,
// then holds a strike, lets it go and presses again before it lands (a feint: src/combat/heldStrikes.ts), and lets that
// one go. Each frame this game notes what it shows of him, and what its own hero has taken.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { mine } from '../../../src/game/stats';
import { setView } from '../../../src/core/renderer';
import { sendLook } from '../../../src/net/session';
import { makeItem } from '../../../src/loot/items';
import type { Player } from '../../../src/entities/player';
import type { Frame, Lab } from './lab';

/** the frames the button goes down at and comes up at: a draw, a tap, a hold, its feint */
const PRESSES = { draw: [10, 14], tap: [90, 94], hold: [180, 230], feint: [235, 290] } as const;
/** where the two stand: within the Sword's reach */
const SPOTS = { host: [10.5, 22], guest: [11.9, 22] } as const;
/** how far up the weapon from the grip its place is read (m) */
const UP_BLADE = 0.8;

/** One frame of it, as this game shows the host's warrior. */
export interface FeintFrame {
  /** the strike he holds ready, the one let go, and whether a cut of his has landed */
  ready: string; going: string; fired: boolean;
  /** how far his blade went since the frame before, in his own frame (m) */
  moved: number;
  /** the damage this game's own hero has taken */
  taken: number;
}

const play = { weapon: 'Sword', frame: -1, strikes: false, seen: [] as FeintFrame[], at: null as Vec3 | null };

/** `weapon` in this game's hero's hand, seen over his shoulder, and the partner's game told: once the duel is on, which
 *  arms each hero anew. */
export function coopDuelArm(_lab: Lab, { weapon }: { weapon: string }): void {
  play.weapon = weapon;
  play.frame = -1;
  setView('third');
  const { cls } = G.player;
  G.profile.equipped = { weapon: makeItem({ cls, slot: 'weapon', base: weapon }) } as typeof G.profile.equipped;
  G.player.recomputeStats(G.profile.equipped);
  sendLook();
}

/** Both stood within reach, face to face, and the host's presses begun. */
export function coopDuelFeintBegin(lab: Lab, { role }: { role: 'host' | 'guest' }): void {
  const [x, z] = SPOTS[role], [towards] = SPOTS[role === 'host' ? 'guest' : 'host'];
  G.player.place(new Vec3(x, 0, z), Math.atan2(towards - x, 0));
  play.frame = 0;
  play.strikes = role === 'host';
  play.seen = [];
  play.at = null;
  if (!lab.beforeFrame.includes(note)) lab.beforeFrame.push(note);
}

/** What this game showed, frame by frame. */
export const coopDuelFeintSeen = (): FeintFrame[] => play.seen;

/** The hands on this game: the host's presses, the guest's still. None before it begins. */
export function feintInput(): Frame | null {
  if (play.frame < 0) return null;
  const rival = G.enemies.find((foe) => foe.standIn && foe.alive);
  if (!play.strikes || !rival) return {};
  const aim = rival.pos.clone();
  aim.y = rival.height * 0.6;
  return { aim, m0: Object.values(PRESSES).some(([down, up]) => play.frame >= down && play.frame < up) };
}

/** The striker as this game has him: its own hero, or its copy of the partner's. */
const striker = (): Player | undefined => (play.strikes ? G.player : G.players.find((player) => !player.local));

function note(): void {
  if (play.frame < 0) return;
  play.frame++;
  const hero = striker();
  if (!hero) return;
  const cast = hero.casting;
  const at = bladeOf(hero);
  play.seen.push({
    ready: heldBy(hero), going: cast && !cast.brace ? cast.motion?.strike ?? (cast.motion ? 'cut' : '') : '',
    fired: !!cast?.fired, moved: at && play.at ? at.distanceTo(play.at) : 0, taken: mine.taken,
  });
  play.at = at;
}

/** The strike he holds ready, once his game takes the press for a hold: till then it may yet be a tap, stopped in its
 *  own cut's wind-up, and no other game is told of it. */
function heldBy(hero: Player): string {
  const brace = hero.casting?.brace;
  return brace && (brace.shown || !hero.driven) ? brace.strike : '';
}

/** Where his weapon's head or blade is, in his own frame. */
function bladeOf(hero: Player): Vec3 | null {
  const sword = hero.model.root.getObjectByName(play.weapon);
  if (!sword) return null;
  return hero.model.root.worldToLocal(sword.localToWorld(new Vec3(0, UP_BLADE, 0)));
}
