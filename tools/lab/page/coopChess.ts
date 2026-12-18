// Use the board's actual cards and the partner's invitation popup.
import { G } from '../../../src/state';
import { home } from '../../../src/chess/four';
import { fourAvailable, fourMatch, moveFour } from '../../../src/net/fourChess';
import { fourSeats } from '../../../src/world/chessTable';
import { invitations } from '../../../src/game/home';
import { enterRoom } from '../../../src/game/rooms';
import { chessMatch, chessPartners, moveMatch } from '../../../src/net/chessMatch';
import { squareAt } from '../../../src/chess/rules';
import { chessTable, piecesMoving } from '../../../src/world/chessTable';
import { villageObject } from '../../../src/game/village';
import { useOf } from '../../../src/game/villageUses';
import type { Lab } from './lab';

type Action = 'invite' | 'accept' | 'ready' | 'move' | 'resign' | 'leave' | 'read' | 'guests' | 'visit'
  | 'teams' | 'free' | 'inviteAll' | 'hard' | 'expert' | 'pawn' | 'room' | 'top' | 'pause' | 'resume';
export function coopChess(_lab: Lab, { action }: { action: Action }) {
  const press = (selector: string) => document.querySelector<HTMLButtonElement>('#chess ' + selector)?.click();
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
    [...document.querySelectorAll<HTMLButtonElement>('#chess .ch-card')].find(b => b.textContent?.includes(mode))?.click();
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
  if (action === 'room' || action === 'top') press('[data-view="' + action + '"]');
  if (action === 'pawn') {
    const i = fourMatch()!.mine;
    moveFour(home(i, 4, 1), home(i, 4, 3));
  }
  if (action === 'invite') {
    const board = villageObject(G.arena.room + 'Chess')!;
    useOf('chess').use(board);
    if (chessPartners().length) press('.ch-card:last-child');
  }
  if (action === 'accept' || action === 'ready') press('.ch-b2');
  if (action === 'move') moveMatch(squareAt('e2'), squareAt('e4'));
  if (action === 'pause') press('.ch-pause');
  if (action === 'resume') document.getElementById('btn-resume')!.click();
  if (action === 'resign') { press('.ch-b2'); press('.ch-b2'); }
  if (action === 'leave') press('.ch-close');
  const m = chessMatch(), f = fourMatch();
  return {
    four: f?.phase, army: f?.mine, ply: f?.game.ply, pending: f?.invited.size,
    available: fourAvailable(), room: G.arena.room, mode: G.mode,
    modal: document.querySelector('.modal:not(.hidden):not(#chess)')?.id,
    cards: [...document.querySelectorAll('#chess .ch-card')].map(b => b.textContent),
    seated: !!f && G.player.sitting.sat && fourSeats()[f.mine] === G.player.sitting.seat,
    joined: f?.players.filter(Boolean).length, teams: f?.game.teams, slider: !!slider,
    wisps: [...document.querySelectorAll('#chess .ch-person')].map(b => b.textContent).filter(s => s?.startsWith('Wisp · ')),
    position: f?.game.board.map(p => p ? p.side + p.kind : '-').join(''),
    phase: m?.phase, side: m?.me, venue: m?.venue, moves: m?.game.moves.length, moving: piecesMoving(),
    sat: G.player.sitting.sat && m?.me && G.player.sitting.seat === chessTable()?.seats[m.me],
    at: [G.player.pos.x, G.player.pos.z], walking: G.player.sitting.walking, guided: G.player.sitting.guided,
    picker: G.player.sitting.sat && !!document.querySelector('#chess:not(.hidden) .ch-list:not(.hidden) .ch-card'),
    menu: G.menuOpen, paused: G.paused, covered: document.getElementById('chess')!.inert,
    partners: chessPartners().length,
    partner: chessPartners().some(p => p.id === m?.with && !p.player.away && p.player.obj.visible),
    open: !!document.querySelector('#chess:not(.hidden)'),
  };
}
