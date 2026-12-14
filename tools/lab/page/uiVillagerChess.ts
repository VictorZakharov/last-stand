// Reach each game through the speaker's replies. Check a legal worker reply and the return to work, too.
import { PLAYERS, offDuty, type Villager } from '../../../src/chess/villagers';
import { fromFen, squareAt, START_FEN } from '../../../src/chess/rules';
import { useOf } from '../../../src/game/villageUses';
import { boardWorld, pieceOn, piecesMoving, chessTable, sideOf, showPosition } from '../../../src/world/chessTable';
import { chessMatch, ghostPlays, moveMatch, myRating } from '../../../src/net/chessMatch';
import { openTalk } from '../../../src/ui/screens/talk/talk';
import { visiting } from '../../../src/world/chessVisit';
import { chessSkin } from '../../../src/world/chessSkins';
import { G } from '../../../src/state';
import { isViewModelActive } from '../../../src/entities/viewModel';
import { itemPower, rarityOf } from '../../../src/loot/items';
import { walkPath } from '../../../src/world/walkPath';
import { type LitMaterial, type Node, Ray, Vec3 } from '../../../src/engine/api/index.ts';
import type { KitLooks } from '../../../src/core/materials';
import { labelSays, villageObject } from '../../../src/game/village';
import { villageMapWristCheck } from './uiVillageMapWrist';
import { goInto, goOut, SETTLE, standAt } from './decorStand';
import { SCREEN_CANARY, screenShown } from './uiScreens';
import { caught, type Steps } from './uiKit';
import { type Lab, realWait } from './lab';
import { mouthOpen } from '../../../src/audio/hollis';
import { speechPose } from '../../../src/audio/speech';

function checkKeeperFacing() {
  const root = G.arena.rooms.tavern.keeper!()!.root;
  const ahead = new Vec3(0, 0, 1).applyQuaternion(root.quaternion);
  const board = boardWorld().sub(root.position);
  board.y = 0;
  if (ahead.dot(board.normalize()) < 0.99) throw new Error('Bertram sat sideways to the board');
}

function checkGlow(on: boolean) {
  if (G.player.cls.id !== 'mage') return;
  const skin = G.player.model.hands!.L.skin.material as LitMaterial & { kitLooks: KitLooks };
  if ((G.player.handLight!.intensity > 0) !== on) throw new Error('Wrong hand light');
  if ((skin.emissive.g > 0) !== on || (skin.kitLooks.rim.value.g > 0) !== on) throw new Error('Expected mage glow ' + on);
}

async function checkCaptures(lab: Lab) {
  const board = fromFen(START_FEN).board;
  const taken = new Map<Node, Vec3>();
  for (const name of ['b1', 'c1', 'g1', 'a1', 'd1', 'f1', 'h1']) {
    const sq = squareAt(name), next = pieceOn(sq)!;
    board[sq] = null;
    if (!showPosition(board, true)) throw new Error('Missing capture of ' + name);
    await lab.until(() => {
      for (const [n, at] of taken) {
        if (n.userData.moving || n.position.distanceTo(at) > 0.0001 || next.position.distanceTo(at) < 0.025) {
          throw new Error('Displaced an earlier capture taking ' + name);
        }
      }
      return !piecesMoving();
    }, 100, 'Capture never landed');
    taken.set(next, next.position.clone());
  }
  showPosition(fromFen(START_FEN).board);
}

export function villagerGame(id: Villager, direct = false): Omit<Steps, 'order'> {
  const p = PLAYERS[id];
  const side = direct && id === 'hollis' ? 'b' : 'w';
  let start: [number, number, number];
  function answer(text: string) {
    const button = [...document.querySelectorAll<HTMLButtonElement>('#talk .tk-reply')].find(b => b.textContent?.includes(text));
    if (!button) throw new Error('Missing chess reply ' + text);
    button.click();
  }
  return {
    async open(lab) {
      start = [G.player.pos.x, G.player.pos.z, G.player.facing];
      if (id === 'bertram' && !direct) await lab.reduceMotion(false);
      await goInto(lab, p.home);
      const board = villageObject(p.home === 'tavern' ? 'chessTable' : p.home + 'Chess')!;
      if (!board || !pieceOn(squareAt('e2')) || (chessSkin()?.owner ?? 'bertram') !== id) throw new Error('Board missing before game');
      if (direct) {
        await standAt(lab, ...board.stand, Math.PI);
        if (id !== 'bertram') {
          G.player.sits = true; // The lab disables ordinary sitting on boot.
          const seat = chessTable()!.seats[side];
          G.player.sitting.point(G.player, new Ray(new Vec3(seat.ax, 1.4, seat.az), new Vec3(0, -1, 0)), 0.1, true);
          if (!G.player.sitting.ask()) throw new Error('Chair did not accept Sit');
          const { slide, rail } = seat.entry!;
          await lab.until(() => slide!.position.z < -0.105, 400, 'Chair never drawn out');
          const wrists = [G.player.model.joints!.handL, G.player.model.joints!.handR].map(j =>
            slide!.worldToLocal(j.getWorldPosition(new Vec3())));
          const gap = Math.min(...wrists.map(w => Math.hypot(Math.abs(w.x) - 0.205, w.y - rail!, w.z + 0.22)));
          if (gap > 0.115) throw new Error('Chair moved without a hand on the rail ' + JSON.stringify(wrists));
          await lab.until(() => G.player.sitting.sat, 480, 'Manual sit failed');
          if (slide!.position.z !== 0) throw new Error('Chair left out after sitting');
        }
        useOf(board.use).use(board);
        if (id !== 'bertram') {
          await lab.step(SETTLE * 6);
          const here = G.camera.position.clone().sub(boardWorld()), near = sideOf(side);
          if (here.x * near.x + here.z * near.z < 0.1) throw new Error('Picker across from occupied chair ' + side);
          // The swan's head rises well above the carved horse's picking cylinder.
          if (id === 'hollis' && !(chessTable()!.heights.n >= 0.076)) throw new Error('Glass knight head outside pick height');
        }
        const names = [...document.querySelectorAll<HTMLElement>('#chess .ch-name')];
        if (document.querySelector('#chess .ch-reward')?.textContent !== 'Win ' + rarityOf(p.prize).name + ' gear') {
          throw new Error('Missing reward tier for ' + p.name);
        }
        if (names[0]?.textContent !== p.name || names[1]?.textContent !== 'Invite a friend' ||
            document.querySelector('#chess .ch-ghost')) throw new Error('Wrong opponents in ' + p.home);
        // A previous visit can restore the keeper facing away via quaternion.
        if (id === 'bertram') G.arena.rooms.tavern.keeper!()!.root.quaternion.setFromAxisAngle(new Vec3(0, 1, 0), 2.3);
        names[0].click();
        if (id !== 'bertram') G.player.sits = false;
      } else {
        const speaker = villageObject(p.speaker)!;
        await standAt(lab, ...speaker.stand, Math.PI);
        openTalk(p.speaker);
        answer('Chess');
        if (document.querySelector('#talk')!.textContent?.includes('Meet at the tavern')) throw new Error('Away game offered');
        answer(id === 'bertram' ? 'Play Bertram' : id === 'odo' ? 'Play Odo' : 'Play Hollis');
      }
      if (!offDuty(id)) throw new Error(p.name + ' is still on duty');
      const entry = chessTable()!.seats[side].entry!;
      const route = walkPath(G.player.pos.x, G.player.pos.z, entry.x, entry.z, G.player.radius);
      if (id === 'hollis') {
        const rounds = G.arena.rooms.library.rounds!()!;
        for (const beat of ['drawing his chair out', 'drawing his chair in']) {
          await lab.until(() => rounds.doing === beat, 2200, 'Missed ' + beat);
        }
      }
      await lab.until(() => !!chessMatch()?.visitor || !visiting() || !!visiting()?.returning, 2100, p.name + ' never started');
      if (!chessMatch()?.visitor) throw new Error(p.name + ' lost seat at ' + G.player.pos.x + ',' + G.player.pos.z
        + ' on ' + JSON.stringify(route) + ' after ' + visiting()?.elapsed + ' s');
      const m = chessMatch()!;
      if (!visiting()?.seated || m.ghost !== p.level || (chessSkin()?.owner ?? 'bertram') !== id) {
        throw new Error(p.name + ' has the wrong seat, board or strength');
      }
      await lab.until(() => G.player.sitting.sat, 150, 'Could not sit opposite ' + p.name);
      if (m.me !== side || G.player.sitting.seat !== chessTable()?.seats[side] || !G.player.sitting.guided) throw new Error('Wrong chair');
      if (id === 'bertram') checkKeeperFacing();
      if ((id === 'hollis' || id === 'odo') && side === 'w') {
        const mouth = id === 'odo' ? G.arena.rooms.merchant.odo?.()?.root.getObjectByName('odo mouth')
          : G.arena.rooms.library.folk?.()?.root.getObjectByName('scholar mouth');
        for (let i = 0; i < 60 && !mouth?.visible; i++) {
          await realWait(20);
          await lab.step(1);
        }
        if (!mouth?.visible) throw new Error(p.name + ' never spoke from his chess chair');
      }
      if (side === 'w') {
        document.querySelector<HTMLElement>(direct ? '#chess [data-view="seat"]' : '#chess [data-view="room"]')!.click();
        await lab.step(SETTLE * 6);
        const point = boardWorld().project(G.camera);
        await lab.mouseTo({ x: (point.x + 1) * innerWidth / 2, y: (1 - point.y) * innerHeight / 2 });
        await lab.step(3);
        if (labelSays(board).shown) throw new Error('Chess label over the game');
        checkGlow(false);
        if (!moveMatch(squareAt('e2'), squareAt('e4'))) throw new Error('Could not play e4 against ' + p.name);
        await lab.step(40);
        const wrists = villageMapWristCheck(false, lab);
        if (wrists.problems.length) throw new Error(wrists.problems.join(', '));
      }
      const plies = side === 'w' ? 2 : 1;
      // Yield the browser thread to the worker's message between runs of simulated frames.
      for (let i = 0; i < 90 && m.game.moves.length < plies; i++) {
        await lab.step(6);
        await realWait(25);
      }
      if (m.game.moves.length !== plies) throw new Error(p.name + ' never played');
      const hand = visiting()!.reach;
      await lab.until(() => hand.holding, 100, 'No pickup');
      if (hand.bend > 0.41 || hand.distance > 0.032) throw new Error(p.name + ' grip at pickup: ' + hand.distance);
      await lab.step(48);
      if (!hand.holding) throw new Error('Released the piece instead of pausing to think');
      await lab.step(15);
      if (!hand.holding || hand.bend > 0.41 || hand.distance > 0.032) throw new Error(p.name + ' grip in motion: ' + hand.distance);
    },
    async close(lab) {
      const reach = visiting()!.reach, h = reach.resting;
      const wrist = reach.movingHand.vis.parent!, last = wrist.getWorldPosition(new Vec3());
      let back = 0;
      await lab.until(() => {
        const now = wrist.getWorldPosition(new Vec3());
        if (!piecesMoving()) {
          back++;
          if (last.distanceTo(now) > 0.045) throw new Error(p.name + ' wrist jumped ' + last.distanceTo(now) + ' m at ' + back);
        }
        last.copy(now);
        for (const d of [...h.f, h.thumb]) {
          const low = d.j[2].localToWorld(new Vec3(0, -d.len[2] + d.r * 0.45, 0)).y - d.r * h.vis.scale.x;
          if (low < chessTable()!.top - 0.001) throw new Error(p.name + ' resting pad below table ' + (chessTable()!.top - low));
        }
        return !piecesMoving() && !reach.busy;
      }, 240, 'Move never finished');
      if (back < 20) throw new Error('Skipped hand return');
      if (!direct && id === 'bertram') {
        // Follow the body throughout the glide, including a quick reversal.
        for (const [view, frames] of [['side', 26], ['room', 72], ['side', 72], ['top', 72], ['room', 72]] as const) {
          document.querySelector<HTMLElement>(`#chess [data-view="${view}"]`)!.click();
          for (let i = 0; i < frames; i++) {
            await lab.step(1);
            if (!G.player.obj.visible || isViewModelActive(G.player.model)) throw new Error('Body vanished going to ' + view);
          }
        }
        document.querySelector<HTMLElement>('#chess [data-view="seat"]')!.click();
        await lab.step(4);
        if (isViewModelActive(G.player.model)) throw new Error('Body vanished at start of glide');
        await lab.until(() => isViewModelActive(G.player.model), 100, 'Never switched to arms');
        const neck = G.player.model.joints!.neck.getWorldPosition(new Vec3());
        if (neck.distanceTo(G.camera.position) > 0.48) throw new Error('Body vanished before camera reached it');
        await lab.reduceMotion(true);
      }
      const owned = () => [...G.profile.inventory, ...G.profile.stash, ...Object.values(G.profile.equipped)];
      const before = owned();
      const resign = document.querySelector<HTMLElement>('#chess .ch-b2')!;
      resign.click();
      resign.click();
      if (id === 'bertram' && !direct) {
        const again = async () => {
          const old = chessMatch()!;
          if (old.phase !== 'over' || old.game.ending?.winner !== 'b') throw new Error('Expected a loss');
          resign.click();
          await lab.until(() => chessMatch()?.phase === 'playing' && chessMatch()?.id !== old.id && !piecesMoving(), 480, 'Rematch failed');
          if (chessMatch()?.visitor?.id !== id || chessMatch()?.game.moves.length || !G.player.sitting.sat) throw new Error('Wrong rematch');
          checkKeeperFacing();
        };
        await again();
        // Fool's mate. Request the next game while the mating queen is still being carried.
        const game = chessMatch()!.game;
        for (const [a, b] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4']]) game.move(squareAt(a), squareAt(b));
        await lab.step(1);
        if (!ghostPlays(squareAt('d8'), squareAt('h4'))) throw new Error('Missed mate');
        await lab.step(4);
        await again();
        if (owned().length !== before.length) throw new Error('Gear awarded on a loss');
        // Scholar's mate with the last ply played through the normal settlement.
        const replay = chessMatch()!.game;
        for (const [a, b] of [['e2', 'e4'], ['e7', 'e5'], ['d1', 'h5'], ['b8', 'c6'], ['f1', 'c4'], ['g8', 'f6']]) {
          replay.move(squareAt(a), squareAt(b));
        }
        await lab.step(1);
        if (!moveMatch(squareAt('h5'), squareAt('f7'))) throw new Error('Rematch refused mate');
        await lab.step(3);
        const added = owned().filter(it => !before.some(old => old.id === it.id));
        if (added.length !== 1 || added[0].rarity !== p.prize ||
            before.some(it => it.rarity === p.prize && itemPower(it) > itemPower(added[0])) ||
            !document.querySelector('#chess .ch-won:not(.hidden) .ch-won-item')) throw new Error('Wrong chess prize');
        document.querySelector<HTMLElement>('#chess .ch-won-ok')!.click();
      }
      if (id === 'odo' && direct) {
        await lab.until(() => !G.player.sitting.under, 500, 'Still seated after round');
        const at = G.player.pos.clone();
        await lab.step(15, () => ({ keys: ['s'] }));
        if (chessMatch() || G.player.idle || at.distanceTo(G.player.pos) < 0.03) throw new Error('Could not walk away after game');
      } else {
        document.querySelector<HTMLElement>('#chess .ch-close')!.click();
        await lab.step(6);
        if (id === 'hollis' && mouthOpen()) throw new Error('Hollis still speaking after leaving chess');
        if (id === 'odo' && speechPose('odo').open) throw new Error('Odo still speaking after leaving chess');
        if (!offDuty(id) || !G.player.sitting.under || !piecesMoving()) throw new Error('Skipped return or board reset');
      }
      await lab.until(() => !visiting() && !G.player.sitting.under && !piecesMoving(), 2000, p.name + ' never got back');
      if (offDuty(id) || visiting() || chessMatch()) throw new Error(p.name + ' did not return to work');
      checkGlow(true);
      if (id === 'bertram' && direct) await checkCaptures(lab);
      await goOut(lab);
      await standAt(lab, ...start);
    },
    check: (canary, lab) => screenShown('chess', {
      named: p.name + ' playing chess', root: '#chess', box: '#chess .ch-box',
      controls: '#chess .ch-view, #chess .btn', least: 7, also: ['#chess .ch-them', '#chess .ch-us'],
    }, canary, lab),
    canary: caught(SCREEN_CANARY),
  };
}

export function homeGame(picker = false): Omit<Steps, 'order'> {
  let before = 0;
  return {
    async open(lab) {
      await goInto(lab, 'home');
      const board = villageObject('homeChess')!;
      await standAt(lab, ...board.stand, Math.PI);
      before = myRating().rating;
      useOf('chess').use(board);
      const stops = document.querySelectorAll<HTMLElement>('#chess .ch-stop');
      if (stops.length !== 4) throw new Error('Missing Wisp levels');
      if (!document.querySelector('#chess .ch-card')?.textContent?.includes('Invite a friend')) throw new Error('Missing home invitation');
      const colours = new Set<string>();
      if (picker) await lab.reduceMotion(false);
      for (const [i, score] of [500, 900, 1300, 1800].entries()) {
        stops[i].click();
        colours.add(document.querySelector<HTMLInputElement>('#chess .pill')!.dataset.colour!);
        if (picker) await lab.step(12);
        if (!stops[i].textContent?.includes(String(score)) ||
            !document.querySelector('#chess .ch-ghost-what')?.textContent?.includes('Est. ' + score)) throw new Error('Missing Wisp score ' + score);
      }
      if (colours.size !== 4) throw new Error('Wisp difficulty colours missing');
      stops[1].click();
      if (picker) {
        document.querySelector<HTMLElement>('#chess [data-view="room"]')!.click();
        await lab.step(SETTLE * 6);
        stops[3].click();
        await lab.step(20);
        const offset = G.camera.position.clone().sub(boardWorld());
        if (offset.z > 1.45 || offset.y > 1.3 || offset.z < 0.9) throw new Error('Room view outside the nook');
        return;
      }
      document.querySelector<HTMLElement>('#chess .ch-ghost-play')!.click();
      await lab.until(() => G.player.sitting.sat, 500, 'Practice chair was never taken');
      const m = chessMatch();
      if (!m?.practice || m.ghost !== 'shade' || chessSkin()?.owner !== 'home' || !G.player.sitting.sat) {
        throw new Error(`Expected Wisp practice: ${m?.practice} ${m?.ghost} ${chessSkin()?.owner} ${G.arena.room}`);
      }
      if (!moveMatch(squareAt('e2'), squareAt('e4'))) throw new Error('Practice move rejected');
      for (let i = 0; i < 90 && m.game.moves.length < 2; i++) { await lab.step(6); await realWait(25); }
      if (m.game.moves.length !== 2) throw new Error('Wisp never answered');
      await lab.until(() => !piecesMoving(), 200, 'Practice move held');
      document.querySelector<HTMLElement>('#chess [data-view="top"]')!.click();
      await lab.step(SETTLE * 6);
    },
    async close(lab) {
      if (picker) {
        await lab.reduceMotion(true);
        document.querySelector<HTMLElement>('#chess .ch-close')!.click();
        await goOut(lab);
        return;
      }
      const resign = document.querySelector<HTMLElement>('#chess .ch-b2')!;
      resign.click();
      resign.click();
      if (myRating().rating !== before || chessMatch()?.settled !== '') throw new Error('Practice settled as rated or paid');
      document.querySelector<HTMLElement>('#chess .ch-close')!.click();
      await lab.until(() => !G.player.sitting.under, 300, 'Still seated');
      await goOut(lab);
    },
    check: (canary, lab) => screenShown('chess', {
      named: 'Wisp practice', root: '#chess', box: '#chess .ch-box',
      controls: picker ? '#chess .ch-stop, #chess .ch-ghost-play, #chess .ch-view' : '#chess .ch-view, #chess .btn',
      least: picker ? 9 : 7, also: picker ? ['#chess .ch-level'] : ['#chess .ch-them', '#chess .ch-us'],
    }, canary, lab),
    canary: caught(SCREEN_CANARY),
  };
}
