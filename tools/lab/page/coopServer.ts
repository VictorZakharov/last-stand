// `lab coop --scenarios server`'s page side (node/coopServer.mjs): the
// host wanting its runs' fights on our server, what
// a game knows of the server, and its hero striking at the foe nearest him while the server's fight goes on; then
// the guest's hero falls and the host's raises him, the server ruling the raise (#1140).
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { fightRole } from '../../../src/net/role';
import { fightServer } from '../../../src/net/fightServer';
import { mine } from '../../../src/game/stats';
import { coopHold } from './coopEnd';
import type { Player } from '../../../src/entities/player';
import type { Lab } from './lab';

/** a hero as a game shows him: standing, down (to be raised) or fallen for good (or out of the run) */
export type Standing = 'up' | 'down' | 'dead';

/** What a game knows of the fight's server: whether it met one, its part in the fight, the foes it shows. */
export interface ServerSeen {
  /** the server's peer id as this game has it ('' none) */
  server: string;
  role: string;
  /** the foes standing on this game's screen, by id, and how many of them are copies (`Enemy.net`) */
  foes: number[];
  copies: number;
  /** the damage this game's hero dealt in the run, as its own game counts it, and his place */
  dealt: number;
  at: [number, number];
  /** this game's own hero, and its partner as it shows him */
  self: Standing;
  partner: Standing;
}

const standingOf = (player: Player | undefined): Standing => {
  if (!player || player.alive) return 'up';
  return player.downed ? 'down' : 'dead';
};

/** The host wants its runs' fights on the server (`on`), or its own (the canary). */
export function coopWantServer(_lab: Lab, { on }: { on: boolean }): void {
  fightServer.wanted = on;
}

/** Collect the local observations for the server check. */
export function coopServerSeen(): ServerSeen {
  // (a partner's stand-in for friendly fire is no foe: game/friendlyFire.ts)
  const standing = G.enemies.filter((foe) => foe.alive && !foe.standIn);
  return {
    server: fightServer.id,
    role: fightRole(),
    foes: standing.map((foe) => foe.id).sort((a, b) => a - b),
    copies: standing.filter((foe) => foe.net).length,
    dealt: Math.round(mine.dealt),
    at: [Math.round(G.player.pos.x * 10) / 10, Math.round(G.player.pos.z * 10) / 10],
    self: standingOf(G.player),
    partner: standingOf(G.players.find((player) => !player.local)),
  };
}

/** This game's hero falls, as a blow past his life fells him: his game reports it, the server ruling what follows. */
export function coopServerFall(): void {
  G.player.die();
}

/** how near the raiser stands to the one he raises, m (inside the revive's reach) */
const RAISE_FROM = 1.2;

/** Each frame: the hero kept whole (the server's foes still fight), stood by his downed partner, holding the revive
 *  key; with none down, he lets it go. */
function raiseThePartner(): void {
  G.player.life = G.player.stats.maxLife;
  const partner = G.players.find((player) => !player.local && player.downed);
  if (!partner) {
    coopHold(null as unknown as Lab, { frame: null });
    return;
  }
  const from = partner.pos.clone().add(new Vec3(RAISE_FROM, 0, 0));
  if (G.player.pos.distanceTo(from) > 0.3) G.player.place(from, -Math.PI / 2);
  coopHold(null as unknown as Lab, { frame: { keys: ['e'], aim: partner.pos.clone() } });
}

/** The hero raises his downed partner every frame from now (`on`), or no longer. */
export function coopServerRaise(lab: Lab, { on }: { on: boolean }): void {
  const at = lab.beforeFrame.indexOf(raiseThePartner);
  if (at >= 0) lab.beforeFrame.splice(at, 1);
  if (on) lab.beforeFrame.push(raiseThePartner);
  else coopHold(lab, { frame: null });
}

/** Where the foe standing nearest this game's hero is struck at (a little over half his height up), or null. */
function nearestFoe(): Vec3 | null {
  let best: Vec3 | null = null;
  let bestDistance = Infinity;
  for (const foe of G.enemies) {
    if (!foe.alive || foe.standIn) continue;
    const distance = foe.pos.distanceTo(G.player.pos);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = foe.pos.clone().setY(foe.height * 0.6);
    }
  }
  return best;
}

/** the frames of a stroke: the button tapped so long (a quick shot, `shoot`'s), then let go so long */
const STROKE = { held: 2, free: 34 };
let strokeFrame = 0;

/** Each frame: the left button held in strokes, aimed at the foe nearest the hero (none standing: let go). */
function strikeNearest(): void {
  const foe = nearestFoe();
  strokeFrame = (strokeFrame + 1) % (STROKE.held + STROKE.free);
  const pressed = foe !== null && strokeFrame < STROKE.held;
  coopHold(null as unknown as Lab, { frame: pressed ? { m0: true, aim: foe } : null });
}

/** The hero strikes at the foe nearest him every frame from now (`on`), or no longer. */
export function coopServerStrike(lab: Lab, { on }: { on: boolean }): void {
  const at = lab.beforeFrame.indexOf(strikeNearest);
  if (at >= 0) lab.beforeFrame.splice(at, 1);
  if (on) lab.beforeFrame.push(strikeNearest);
  else coopHold(lab, { frame: null });
}
