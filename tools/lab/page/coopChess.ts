// Use the board's actual cards and the partner's invitation popup.
import { G } from '../../../src/state';
import { emotePlayingOf } from '../../../src/game/emotes';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { invitations } from '../../../src/game/home';
import { enterRoom } from '../../../src/game/rooms';
import { chessMatch, chessPartners, moveMatch } from '../../../src/net/chessMatch';
import { squareAt } from '../../../src/chess/rules';
import { chessTable, piecesMoving } from '../../../src/world/chessTable';
import { villageObject } from '../../../src/game/village';
import { useOf } from '../../../src/game/villageUses';
import type { Lab } from './lab';
import { putAway, setTraceConsent } from '../../../src/perf/consent';
import { mouse } from './uiStates/chessReach';

type Action = 'think' | 'nod' | 'shake' | 'cheer' | 'invite' | 'accept' | 'ready' | 'move' | 'resign' | 'leave' | 'read' | 'guests' | 'visit';
type FilmAction = 'setup' | 'open' | 'choose' | 'hold' | 'drop' | 'room' | 'seat' | 'top';
export function coopChess(_lab: Lab, { action, from, to }: { action: Action | FilmAction; from?: string; to?: string }) {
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
  if (action === 'room' || action === 'seat' || action === 'top') press('[data-view="' + action + '"]');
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
  if (action === 'resign') { press('.ch-b2'); press('.ch-b2'); }
  if (action === 'leave') press('.ch-close');
  const m = chessMatch();
  const peer = chessPartners().find(p => p.id === m?.with)?.player;
  const cheering = [G.player, peer].map(p => {
    const j = p?.model.joints;
    if (!p || !j || emotePlayingOf(p) !== 'cheer') return false;
    const neck = j.neck.getWorldPosition(new Vec3());
    return [j.handL, j.handR].every(hand => hand.getWorldPosition(new Vec3()).y > neck.y);
  });
  return {
    history: m?.game.sans.join(' '), ending: m?.game.ending, playingPartner: !!m?.with && !m.ghost,
    reactions: [G.player, peer].map(p => p && emotePlayingOf(p)),
    cheering, phase: m?.phase, side: m?.me, venue: m?.venue, moves: m?.game.moves.length, moving: piecesMoving(),
    sat: G.player.sitting.sat && m?.me && G.player.sitting.seat === chessTable()?.seats[m.me],
    at: [G.player.pos.x, G.player.pos.z], walking: G.player.sitting.walking, guided: G.player.sitting.guided,
    partners: chessPartners().length,
    partner: chessPartners().some(p => p.id === m?.with && !p.player.away && p.player.obj.visible),
    open: !!document.querySelector('#chess:not(.hidden)'),
  };
}
