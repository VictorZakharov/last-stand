// `lab coop --scenarios turnabout` on each page (node/coopTurnabout.mjs): the guest's warrior, one Sword and an empty
// hand, cuts a husk, seizes it and turns its back to him (Turnabout), and cuts into it, by his own buttons. Each frame
// this game notes what it shows of the two. Then another husk is thrown aside, as a side Power Strike throws it.
import { G } from '../../../src/state';
import { Vec3 } from './sceneApi.ts';
import { setView } from '../../../src/core/renderer';
import { carryEnemy } from '../../../src/combat/damage';
import { gripOn } from '../../../src/combat/seized';
import { makeItem } from '../../../src/loot/items';
import { sendLook } from '../../../src/net/session';
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import { bindKnown } from './cast';
import type { Frame, Lab } from './lab';

/** where the guest stands, and the husk he fights and the one thrown stand off him (m) */
const STANDS = [10.5, 22] as const;
const HUSKS = { fought: [0, 1.7], thrown: [6, 0] } as const;
const HUSK_LIFE = 1e6;
/** the frames each button goes down at and comes up at: the cut from the front, the hand, the cut into its back */
const PRESSES = { front: [10, 14], seize: [150, 156], back: [196, 200] } as const;
/** the way the second husk is thrown */
const WAY = { x: 1, z: 0 };

/** One frame, as this game shows it. */
export interface TurnaboutFrame {
  frame: number;
  /** how far the husk's back is from square to the guest (rad), whether dazed, and its life */
  off: number; dazed: boolean; life: number;
  /** how far the guest's free hand is from where it takes hold of the husk (m), while he seizes it (else null) */
  hand: number | null;
  /** how far the two stand apart (m), and whether this game's hero of the guest has hold of it */
  far: number; holds: boolean;
}

/** Where this game shows a thrown husk. */
export interface ThrownAt { x: number; z: number; up: number; down: boolean }

const play = { frame: -1, husk: -1, presses: false, guest: false, seen: [] as TurnaboutFrame[] };

const foeOf = (id: number): Enemy | undefined => G.enemies.find((foe) => foe.id === id);
const guestHere = (): Player | undefined => (play.guest ? G.player : G.players.find((player) => !player.local));

/** This game made ready: the run held in its countdown, the guest's one Sword in his hand, no blow of his a crit. */
export function coopTurnaboutArm(_lab: Lab, { guest }: { guest: boolean }): void {
  if (G.run) G.run.timer = 1e6;
  play.guest = guest;
  play.frame = -1;
  play.seen = [];
  setView('third');
  if (!guest) {
    // (by them, looking on: what no camera sees isn't posed)
    G.player.place(new Vec3(STANDS[0] - 2.5, 0, STANDS[1] - 2), 0.6);
    return;
  }
  const { cls } = G.player;
  const weapon = makeItem({ cls, slot: 'weapon', base: 'Sword' });
  G.profile.equipped = { weapon } as typeof G.profile.equipped;
  G.player.recomputeStats(G.profile.equipped);
  G.player.stats.crit = 0;
  bindKnown('turnabout');
  G.player.place(new Vec3(STANDS[0], 0, STANDS[1]), 0);
  sendLook();
}

/** The host's: the two husks, their own attacks held off. */
export function coopTurnaboutHusks(lab: Lab): { fought: number; thrown: number } {
  const [fought, thrown] = [HUSKS.fought, HUSKS.thrown].map(([x, z]) => {
    const at = new Vec3(STANDS[0] + x, 0, STANDS[1] + z);
    const husk = lab.spawnFoe('husk', at, { maxLife: HUSK_LIFE, facing: Math.PI });
    husk.cd = 1e3;
    return husk.id;
  });
  return { fought, thrown };
}

/** Whether both husks have risen on this game. */
export const coopTurnaboutRisen = (_lab: Lab, ids: { fought: number; thrown: number }): boolean =>
  [ids.fought, ids.thrown].every((id) => foeOf(id)?.spawning === 0);

/** The guest's presses begun (`presses`: the canary's guest does nothing), this game noting each frame. */
export function coopTurnaboutBegin(lab: Lab, { husk, presses }: { husk: number; presses: boolean }): void {
  play.frame = 0;
  play.husk = husk;
  play.presses = presses && play.guest;
  if (!lab.beforeFrame.includes(note)) lab.beforeFrame.push(note);
}

/** What this game showed, frame by frame. */
export const coopTurnaboutSeen = (): TurnaboutFrame[] => play.seen;

/** The hands on this game: the guest's presses, the host's still. None before it begins. */
export function turnaboutInput(): Frame | null {
  if (play.frame < 0) return null;
  const husk = foeOf(play.husk);
  if (!play.presses || !husk) return {};
  const aim = husk.pos.clone();
  aim.y = husk.height * 0.6;
  const down = ([from, to]: readonly [number, number]): boolean => play.frame >= from && play.frame < to;
  return { aim, m0: down(PRESSES.front) || down(PRESSES.back), m2: down(PRESSES.seize) };
}

/** The guest's: the second husk thrown aside. */
export function coopTurnaboutThrow(_lab: Lab, { id }: { id: number }): void {
  const husk = foeOf(id);
  if (!husk) throw new Error('coopTurnaboutThrow: no husk on the guest');
  carryEnemy(husk, G.player, WAY, 0.01, 'sweep');
}

/** Where this game shows the thrown one. */
export function coopTurnaboutThrown(_lab: Lab, { id }: { id: number }): ThrownAt | null {
  const husk = foeOf(id);
  return husk ? { x: husk.pos.x, z: husk.pos.z, up: husk.tossed?.y ?? 0, down: !!husk.felled } : null;
}

function note(): void {
  if (play.frame < 0) return;
  play.frame++;
  const husk = foeOf(play.husk);
  const guest = guestHere();
  if (!husk || !guest) return;
  const away = Math.atan2(husk.pos.x - guest.pos.x, husk.pos.z - guest.pos.z) - husk.facing;
  play.seen.push({
    frame: play.frame,
    off: Math.abs(Math.atan2(Math.sin(away), Math.cos(away))),
    dazed: husk.dazed > 0,
    life: husk.life,
    hand: guest.dash?.anim === 'seize' ? handOff(guest, husk) : null,
    far: Math.hypot(husk.pos.x - guest.pos.x, husk.pos.z - guest.pos.z),
    holds: guest.dash?.grips === husk,
  });
}

function handOff(guest: Player, husk: Enemy): number | null {
  const hand = guest.model.joints?.handL;
  return hand ? hand.getWorldPosition(new Vec3()).distanceTo(gripOn(husk, false, guest).at) : null;
}
