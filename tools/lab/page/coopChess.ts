// Use the board's actual cards and the partner's invitation popup.
import { G } from '../../../src/state';
import { home } from '../../../src/chess/four';
import { fourAvailable, fourMatch, moveFour } from '../../../src/net/fourChess';
import { fourSeats } from '../../../src/world/chessTable';
import { emotePlayingOf } from '../../../src/game/emotes';
import { invitations } from '../../../src/game/home';
import { enterRoom } from '../../../src/game/rooms';
import { chessMatch, chessPartners, moveMatch } from '../../../src/net/chessMatch';
import { squareAt } from '../../../src/chess/rules';
import { chessTable, piecesMoving, squareWorld } from '../../../src/world/chessTable';
import { fourPoint } from '../../../src/world/fourBoard';
import { Vec3 } from './sceneApi';
import { villageObject } from '../../../src/game/village';
import { useOf } from '../../../src/game/villageUses';
import type { Lab } from './lab';
import { carriedBy, hangsOnBelt, meshesDrawn, missedOffBelt, withShown, type Held } from './sitHung';
import type { Model } from '../../../src/types';
import type { Node } from './sceneApi';
import { putAway, setTraceConsent } from '../../../src/perf/consent';
import { mouse } from './uiStates/chessReach';

/** what each hero carried when last he had anything in his hands: a model lists nothing there once it's hidden */
const carried = new WeakMap<Model, readonly Node[]>();

/** How many meshes of what each hero carries this game shows, himself and his partner; none for one with nothing. */
function gearShown(): number[] {
  return G.players.map(({ model }) => {
    if (model.stows?.().length) carried.set(model, carriedBy(model));
    return meshesDrawn(carried.get(model) ?? []).length;
  });
}

/** The reading's canary: every hero's first piece shown, as it reads then. */
function gearPlanted(): number[] {
  const first = G.players.map(({ model }) => carried.get(model)?.[0]);
  return first.map((piece, i) => (piece ? withShown(piece, () => gearShown()[i]) : 0));
}

/** the short weapon each hero was given, as his model listed it before he sat */
const shortHeld = new WeakMap<Model, Held>();
const shortOf = (model: Model): Held => shortHeld.get(model) ?? [];

/** what each class holds to play at the tavern's stools with: a weapon that hangs on his belt there */
const SHORT: Partial<Record<string, string>> = { mage: 'Wand', warrior: 'Sword' };

/** Every hero on this game's screen, its own and its partners', holding a short weapon (what the rolled ones are is
 *  chance). */
function takeShortWeapons(): void {
  for (const hero of G.players) {
    const weapon = SHORT[hero.cls.id];
    if (!weapon) continue;
    hero.gear = { ...hero.gear, weapon, twoHanded: false, offWeapon: null };
    hero.fitToGear();
    hero.model.setGear?.(hero.gear);
    shortHeld.set(hero.model, hero.model.stows?.() ?? []);
  }
}

type Action =
  | 'short'
  | 'think'
  | 'nod'
  | 'shake'
  | 'cheer'
  | 'invite'
  | 'accept'
  | 'ready'
  | 'move'
  | 'resign'
  | 'leave'
  | 'read'
  | 'guests'
  | 'visit'
  | 'teams'
  | 'free'
  | 'hard'
  | 'expert'
  | 'inviteAll'
  | 'pawn';
type FilmAction = 'setup' | 'open' | 'choose' | 'hold' | 'drop' | 'room' | 'seat' | 'top';
interface Drag {
  event: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel';
  x: number;
  rank: number;
}
/** Perform one multiplayer chess action through the board or invitation. */
export function coopChess(
  _lab: Lab,
  { action, drag, from, to }: { action: Action | FilmAction | 'observe'; drag?: Drag; from?: string; to?: string }
) {
  const press = (selector: string) => document.querySelector<HTMLButtonElement>('#chess ' + selector)?.click();
  if (action === 'setup') {
    // The two lab pages are disposable. Avoid a slow-load survey over the match.
    setTraceConsent('off');
    putAway();
    const board = villageObject('merchantChess')!;
    const [x, z] = board.stand;
    G.player.walkTo = null;
    G.player.place(new Vec3(x + (from === 'host' ? 0 : 1.45), G.player.pos.y, z), Math.PI);
  }
  if (action === 'short') takeShortWeapons();
  if (action === 'hold') {
    mouse('pointerdown', from);
    mouse('pointermove', to);
  }
  if (action === 'drop') mouse('pointerup', to);
  if (action === 'guests') {
    useOf('chess').use(villageObject('homeChess')!);
    press('.ch-card:last-child');
    document.querySelector<HTMLButtonElement>('#home-rows button')?.click();
    document.querySelector<HTMLButtonElement>('#homestead .home-close')?.click();
  }
  if (action === 'visit') {
    const owner = [...invitations.keys()][0];
    if (!owner) throw new Error('No Homestead invitation');
    enterRoom('records', owner);
  }
  if (action === 'teams' || action === 'free') {
    useOf('chess').use(villageObject('chessTable')!);
    press('[data-mode="four"]');
    const mode = action === 'teams' ? 'Teams of two' : 'Free-for-all';
    [...document.querySelectorAll<HTMLButtonElement>('#chess .ch-card')]
      .find(b => b.textContent?.includes(mode))
      ?.click();
  }
  if (action === 'inviteAll') {
    for (const card of document.querySelectorAll<HTMLButtonElement>('#chess .ch-card')) {
      if (card.textContent?.includes('Invite to the table')) card.click();
    }
  }
  const slider = document.querySelector<HTMLInputElement>('#chess .ch-level input');
  if (action === 'hard' || action === 'expert') {
    if (!slider) throw new Error('No difficulty slider after joining');
    slider.value = action === 'hard' ? '2' : '3';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  }
  if (action === 'room' || action === 'top' || action === 'seat') {
    document.querySelector<HTMLButtonElement>('#perf-ask:not(.hidden) .pa-later')?.click();
    press('[data-view="' + action + '"]');
  }
  if (action === 'pawn') {
    const i = fourMatch()!.mine;
    moveFour(home(i, 4, 1), home(i, 4, 3));
  }
  if (action === 'invite' || action === 'open') {
    const board = villageObject(G.arena.room + 'Chess')!;
    useOf('chess').use(board);
  }
  if ((action === 'invite' || action === 'choose') && chessPartners().length) press('.ch-card:last-child');
  if (action === 'accept' || action === 'ready') press('.ch-b2');
  if (action === 'cheer' || action === 'think' || action === 'nod' || action === 'shake') {
    press('.ch-react');
    press('[data-emote="' + action + '"]');
  }
  if (action === 'move') moveMatch(squareAt('e2'), squareAt('e4'));
  if (action === 'resign') {
    press('.ch-b2');
    press('.ch-b2');
  }
  if (action === 'leave') press('.ch-close');
  const m = chessMatch(), f = fourMatch();
  if (drag) {
    const board = chessTable()!.board;
    const at = f ? board.localToWorld(fourPoint(home(0, 4, 1))) : squareWorld(squareAt('e2'));
    const across = f ? board.localToWorld(fourPoint(home(0, 5, 1))) : squareWorld(squareAt('f2'));
    const ahead = f ? board.localToWorld(fourPoint(home(0, 4, 2))) : squareWorld(squareAt('e3'));
    across.sub(at);
    ahead.sub(at);
    at.addScaledVector(across, drag.x).addScaledVector(ahead, drag.rank);
    if (drag.event === 'pointerdown') at.y += .012;
    at.project(G.camera);
    document.querySelector('#rust-canvas')!.dispatchEvent(
      new PointerEvent(drag.event, {
        pointerId: 11,
        isPrimary: true,
        bubbles: true,
        pointerType: f ? 'touch' : 'mouse',
        button: 0,
        buttons: drag.event === 'pointerup' ? 0 : 1,
        clientX: ((1 + at.x) * innerWidth) / 2,
        clientY: ((1 - at.y) * innerHeight) / 2,
      })
    );
  }
  if (action === 'observe') {
    const board = chessTable()!.board;
    const start = f ? fourPoint(home(0, 4, 1)) : board.worldToLocal(squareWorld(squareAt('e2')));
    const player = chessPartners().find(p => p.id === (f ? f.players[0] : m?.with))?.player;
    let lift = 0, offset = 0, gap = Infinity;
    board.parent!.traverse(n => {
      if (!n.userData.moving || n.userData.piece?.k !== 'p') return;
      const at = n.getWorldPosition(new Vec3()), local = board.worldToLocal(at.clone());
      lift = local.y - start.y;
      offset = local.x - start.x;
      at.y += .036 * n.scale.y;
      const hands = player?.model.hands;
      if (hands) gap = Math.min(...[hands.L, hands.R].map(h => Math.max(...[h.thumb, h.f[0]].map(d =>
        d.j[2].localToWorld(new Vec3(0, -d.len[2] + d.r * .45, 0)).distanceTo(at)))));
    });
    return { lift, offset, gap, ply: f ? f.game.ply : m?.game.moves.length };
  }
  const peer = chessPartners().find(p => p.id === m?.with)?.player;
  const cheering = [G.player, peer].map(p => {
    const j = p?.model.joints;
    if (!p || !j || emotePlayingOf(p) !== 'cheer') return false;
    const neck = j.neck.getWorldPosition(new Vec3());
    return [j.handL, j.handR].every(hand => hand.getWorldPosition(new Vec3()).y > neck.y);
  });
  return {
    four: f?.phase, army: f?.mine, ply: f?.game.ply, pending: f?.invited.size,
    available: fourAvailable(), room: G.arena.room, mode: G.mode,
    modal: document.querySelector('.modal:not(.hidden):not(#chess)')?.id,
    cards: [...document.querySelectorAll('#chess .ch-card')].map(b => b.textContent),
    seated: !!f && G.player.sitting.sat && fourSeats()[f.mine] === G.player.sitting.seat,
    joined: f?.players.filter(Boolean).length,
    teams: f?.game.teams,
    slider: !!slider,
    wisps: [...document.querySelectorAll('#chess .ch-person')]
      .map(b => b.textContent)
      .filter(s => s?.startsWith('Wisp · ')),
    position: f?.game.board.map(p => (p ? p.side + p.kind : '-')).join(''),
    history: m?.game.sans.join(' '),
    ending: m?.game.ending,
    playingPartner: !!m?.with && !m.ghost,
    reactions: [G.player, peer].map(p => p && emotePlayingOf(p)),
    cheering, phase: m?.phase, side: m?.me, venue: m?.venue, moves: m?.game.moves.length, moving: piecesMoving(),
    sat: G.player.sitting.sat && m?.me && G.player.sitting.seat === chessTable()?.seats[m.me],
    at: [G.player.pos.x, G.player.pos.z], walking: G.player.sitting.walking, guided: G.player.sitting.guided,
    picker: G.player.sitting.sat && !!document.querySelector('#chess:not(.hidden) .ch-list:not(.hidden) .ch-card'),
    menu: G.menuOpen, paused: G.paused, covered: document.getElementById('chess')!.inert,
    partners: chessPartners().length,
    short: G.players.filter(({ cls }) => SHORT[cls.id]).length,
    hung: G.players.map(({ model }) => hangsOnBelt(model, shortOf(model))),
    unhung: G.players.some(({ model }) => missedOffBelt(model, shortOf(model))),
    gear: gearShown(), planted: gearPlanted(), drawn: G.players.map(p => p.obj.visible),
    partner: chessPartners().some(p => p.id === m?.with && !p.player.away && p.player.obj.visible),
    open: !!document.querySelector('#chess:not(.hidden)'),
  };
}
