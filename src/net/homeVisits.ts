// A key lasts for this party. The owner sends only what a visitor can see,
// directly to those holding a key. No inventory, profile or save is imported.
import { DECOR_IDS, DISPLAY_MOST, SPOT_IDS } from '../data/decor';
import { COOP } from '../data/balance';
import { TROPHIES } from '../data/houses';
import { on } from '../events';
import { challengesCleared, challengesNeed, challengeRewardDone } from '../game/challengeReward';
import { guests, invitations, inOwnHouseRoom, visiting, visitHome, type HomeView } from '../game/home';
import { questDone } from '../game/hollisQuest';
import { leaveRoom, ownRecords, writeHome, writeRecords } from '../game/rooms';
import { exhibitsForGuests, ownExhibits, readExhibits, type Exhibits } from '../furniture/game/displayGear';
import { readLayout } from '../furniture/game/furniture';
import { arrangementOf, furnitureOf, turnsOf } from '../loot/decor';
import { saveSlot } from '../loot/saveSlots';
import { G } from '../state';
import type { Board, RecordsShown } from '../world/rooms';
import { chatNote } from './chat';
import { onMessages } from './messages';
import { selfId, sendPeer, session, syncAway } from './session';

let slot = 0;
let displayed: typeof G.profile.decorShown;
let exhibits: Exhibits | undefined;
let furnished: typeof G.profile.furniture;

function share(only?: string): void {
  if (!guests.size || slot !== saveSlot()) return;
  const pieces = arrangementOf(G.profile), turns = turnsOf(G.profile);
  const layout = furnitureOf(G.profile), current = ownExhibits();
  const view = {
    t: 'homeKey', layout, exhibits: exhibitsForGuests(layout, current), guests: [...guests], records: ownRecords(),
    pieces: [...pieces].map(([spot, id]) => [spot, id, turns.get(spot)]),
    circlet: questDone(), medallion: challengeRewardDone(), charge: challengesCleared().length,
  };
  if (!only) { exhibits = current; displayed = G.profile.decorShown; furnished = G.profile.furniture; }
  for (const peer of guests) if (!only || only === peer) sendPeer(view, peer);
}

export function inviteHome(id: string, allow: boolean): void {
  if (!session.peers.has(id) || allow === guests.has(id)) return;
  if (allow) {
    if (G.mode !== 'menu' || guests.size >= COOP.villagePlayers - 1) return;
    slot = saveSlot();
    guests.add(id);
  } else {
    guests.delete(id);
    sendPeer({ t: 'homeClosed' }, id);
  }
  syncAway();
  share();
}

// Only committed placements go out, never a preview while dragging a curio.
export function followHome(): void {
  if (!guests.size) return;
  if (slot !== saveSlot()) {
    for (const id of guests) sendPeer({ t: 'homeClosed' }, id);
    guests.clear();
    syncAway();
  } else if (exhibits !== ownExhibits() || displayed !== G.profile.decorShown || furnished !== G.profile.furniture) share();
}

function removeInvite(id: string): void {
  invitations.delete(id);
  if (visiting === id) leaveRoom(G.mode !== 'menu');
}

export function homePeerLeft(id?: string): void {
  if (id) {
    removeInvite(id);
    if (guests.delete(id)) share();
  } else {
    guests.clear();
    invitations.clear();
    if (visiting) leaveRoom(G.mode !== 'menu');
    displayed = undefined;
  }
}

function board(value: unknown): value is Board {
  const b = value as Board | null;
  const word = (s: unknown) => typeof s === 'string' && s.length <= 96;
  return !!b && word(b.title) && Array.isArray(b.rows) && b.rows.length <= 48
    && b.rows.every(row => Array.isArray(row) && row.length === 2 && row.every(word));
}

function readView(m: Record<string, unknown>, name: string): HomeView | null {
  const records = m.records as RecordsShown | null;
  if (!records || !board(records.bests) || !board(records.feats) || !board(records.left) || !board(records.right)
    || !records.slain || typeof records.slain !== 'object' || Array.isArray(records.slain)
    || !Array.isArray(m.guests) || m.guests.length >= COOP.villagePlayers || !m.guests.includes(selfId())
    || !m.guests.every(id => typeof id === 'string' && id.length <= 128)
    || !Array.isArray(m.pieces) || m.pieces.length > DISPLAY_MOST
    || typeof m.charge !== 'number' || !Number.isInteger(m.charge) || m.charge < 0 || m.charge > challengesNeed()) return null;
  const slain: RecordsShown['slain'] = {};
  for (const boss of Object.keys(TROPHIES) as (keyof typeof slain)[]) {
    const count = records.slain[boss];
    if (count !== undefined && Number.isSafeInteger(count) && count > 0) slain[boss] = count;
  }
  const layout = readLayout(m.layout);
  const exhibits = readExhibits(m.exhibits);
  if (!layout || !exhibits) return null;
  const view: HomeView = {
    layout, exhibits,
    name, entry: m.guests.indexOf(selfId()) + 1, guests: new Set(m.guests), pieces: new Map(), turns: new Map(), charge: m.charge,
    circlet: m.circlet === true, medallion: m.medallion === true,
    records: { bests: records.bests, feats: records.feats, left: records.left, right: records.right, slain },
  };
  for (const piece of m.pieces) {
    if (!Array.isArray(piece)) return null;
    const [spot, id, degrees] = piece;
    if (!SPOT_IDS.includes(spot) || !DECOR_IDS.includes(id) || view.pieces.has(spot)) return null;
    view.pieces.set(spot, id);
    if (typeof degrees === 'number' && Number.isFinite(degrees)) view.turns.set(spot, degrees % 360);
  }
  return view;
}

onMessages(['homeKey', 'homeClosed', 'homeLook'], (m, from) => {
  const peer = session.peers.get(from);
  if (!peer) return;
  if (m.t === 'homeLook') {
    if (guests.has(from)) share(from);
    return;
  }
  if (m.t === 'homeClosed') {
    if (invitations.has(from)) chatNote(`${peer.tag} closed their Homestead to visitors.`);
    removeInvite(from);
    return;
  }
  const view = readView(m, peer.tag);
  if (!view) return;
  if (!invitations.has(from)) chatNote(`${peer.tag} invited you home. Press E at the Homestead door to choose a house.`);
  invitations.set(from, view);
  if (visiting === from) {
    writeRecords();
    writeHome();
    syncAway();
  }
});

on('roomShown', room => {
  if (!room || !inOwnHouseRoom(room)) visitHome('');
  else if (visiting && room === 'records') sendPeer({ t: 'homeLook' }, visiting);
});
