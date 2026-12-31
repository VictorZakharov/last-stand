// Reach each game through the speaker's replies. Check a legal worker reply and the return to work, too.
import { drawnFor } from '../../../src/ui/kit/press';
import { session } from '../../../src/net/session';
import { chessPrize } from '../../../src/chess/prize';
import { PLAYERS, offDuty, type Villager } from '../../../src/chess/villagers';
import { ChessGame, fromFen, squareAt, START_FEN } from '../../../src/chess/rules';
import { useOf } from '../../../src/game/villageUses';
import {
  BOARD,
  boardWorld,
  pieceOn,
  piecesMoving,
  chessTable,
  sideOf,
  showPosition,
} from '../../../src/world/chessTable';
import type { HandJoints } from '../../../src/entities/models/hands';
import { chessMatch, ghostPlays, moveMatch, myRating, playGhost, resignMatch } from '../../../src/net/chessMatch';
import { GHOST_LEVEL_IDS } from '../../../src/chess/ghost';
import { checkWisp, gripView, wispHand } from './uiWisp';
import { openTalk } from '../../../src/ui/screens/talk/talk';
import { visiting } from '../../../src/world/chessVisit';
import { chessSkin } from '../../../src/world/chessSkins';
import { G } from '../../../src/state';
import { isViewModelActive } from '../../../src/entities/viewModel';
import { SLOTS } from '../../../src/data/items';
import { ilvlReached } from '../../../src/loot/legal';
import { basesFor, itemPower, makeItem, rarityOf } from '../../../src/loot/items';
import * as walks from '../../../src/world/walkPath';
import { type LitMaterial, Mesh, type Node, Ray, Vec3 } from '../../../src/engine/api/index.ts';
import type { KitLooks } from '../../../src/core/materials';
import { labelSays, villageObject } from '../../../src/game/village';
import { villageMapWristCheck } from './uiVillageMapWrist';
import { goInto, goOut, SETTLE, standAt } from './decorStand';
import { SCREEN_CANARY, screenShown } from './uiScreens';
import { asked, caught, type Steps } from './uiKit';
import { boxOf, type Lab, type Pictured, realWait } from './lab';
import { addressing, speaking } from '../../../src/audio/speech';
import { chessOpen } from '../../../src/ui/screens/chess/chess';
import { recording as bertramLine } from '../../../src/audio/bertram/poses';
import { clips as hollisLines } from '../../../src/audio/hollis';
import { recording as odoLine } from '../../../src/audio/odo/poses';
import { checkGrip, mouse } from './uiStates/chessReach';
import { checkOpponentView } from './uiStates/chess';
import { builtRoom } from './roomFrame';

/** The hero's way to his seat opposite `id`, found: with none he'd walk straight at it, into what stands between. */
function wayToSeat(id: Villager, entry: { x: number; z: number }, fromCounter: boolean): [number, number][] {
  const { pos, radius } = G.player;
  const found = (): boolean => Number.isFinite(walks.walkLength(pos.x, pos.z, entry.x, entry.z, radius));
  if (!found()) throw new Error('No way to the seat opposite ' + PLAYERS[id].name);
  // (Odo's is past his crates, slantwise: with no second look there's none, which must be read)
  if (asked.canary && fromCounter && id === 'odo' && 'CLOSER' in walks) {
    walks.CLOSER.on = false;
    const missed = found();
    walks.CLOSER.on = true;
    if (missed) throw new Error('The canary\'s way to Odo with no second look was read as found');
  }
  return walks.walkPath(pos.x, pos.z, entry.x, entry.z, radius);
}

async function dragOpening(lab: Lab): Promise<void> {
  mouse('pointerdown', 'e2');
  mouse('pointermove', 'e4');
  await lab.step(60);
  checkGrip('e2', 'e4');
  if (chessMatch()!.game.last) throw new Error('Took a turn while hovering');
  mouse('pointerup', 'e4');
  if (chessMatch()!.game.last?.to !== squareAt('e4')) throw new Error('Drag missed e4');
}

// Check the pads against the outer frame, including the chair-to-table
// transition. Only the hand actually playing a move may cross it.
function checkRestingHands(name: string, hands: readonly HandJoints[]) {
  const board = chessTable()!.board, edge = BOARD.sq * 4 + BOARD.frame;
  for (const h of hands) {
    for (const d of [...h.f, h.thumb]) {
      const p = board.worldToLocal(d.j[2].localToWorld(new Vec3(0, -d.len[2] + d.r * 0.45, 0)));
      const clearance = Math.max(Math.abs(p.x), Math.abs(p.z)) - edge - d.r * h.vis.scale.x;
      if (p.y >= -d.r * h.vis.scale.x && clearance < 0.008) throw new Error(name + ' resting finger near board at ' +
        JSON.stringify(p) + ', clearance ' + clearance + ', time ' + visiting()?.elapsed);
    }
  }
}

async function checkReturn(lab: Lab, name: string) {
  const reach = visiting()!.reach, h = reach.resting;
  const wrist = reach.movingHand.vis.parent!, last = wrist.getWorldPosition(new Vec3());
  const carried = pieceOn(chessMatch()!.game.last!.to)!;
  let previousY = carried.position.y;
  let back = 0;
  await lab.until(
    () => {
      const now = wrist.getWorldPosition(new Vec3());
      if (!carried.userData.moving && previousY - carried.position.y > 0.008) {
        throw new Error(name + ' dropped the piece on the last frame');
      }
      previousY = carried.position.y;
      if (!piecesMoving()) {
        back++;
        if (last.distanceTo(now) > 0.045)
          throw new Error(name + ' wrist jumped ' + last.distanceTo(now) + ' m at ' + back);
      }
      last.copy(now);
      checkRestingHands(name, [h]);
      for (const d of [...h.f, h.thumb]) {
        const low = d.j[2].localToWorld(new Vec3(0, -d.len[2] + d.r * 0.45, 0)).y - d.r * h.vis.scale.x;
        if (low < chessTable()!.top - 0.001)
          throw new Error(name + ' resting pad below table ' + (chessTable()!.top - low));
      }
      return !piecesMoving() && !reach.busy;
    },
    240,
    'Move never finished'
  );
  if (back < 20)
    throw new Error(`${name} hand was back ${back} frames after the piece landed, 20 at least expected`);
  checkRestingHands(name, [reach.movingHand]);
}

/** Force a legal reply through the real NPC path, following the meshes rather
 *  than their square labels (both labels change at the start of the turn). */
async function checkCastle(lab: Lab, id: Villager): Promise<Pictured> {
  const m = chessMatch()!, hand = visiting()!.reach;
  const rank = m.me === 'w' ? '8' : '1', short = id !== 'odo';
  const sq = (file: string) => squareAt(file + rank);
  const corner = sq(short ? 'h' : 'a'), end = sq(short ? 'g' : 'c'), inside = sq(short ? 'f' : 'd');
  // Use the seated player's view so the opponent's shoulder doesn't hide the rook.
  document.querySelector<HTMLElement>('#chess [data-view="seat"]')!.click();
  await lab.step(64);
  const line = short ? 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5' : 'e2e4 d7d5 g1f3 b8c6 f1c4 c8g4 d2d3 d8d7';
  const game = new ChessGame();
  for (const ply of (rank === '8' ? line + ' h2h3' : line).split(' ')) {
    if (!game.move(squareAt(ply.slice(0, 2)), squareAt(ply.slice(2)))) throw new Error('Illegal castle setup ' + ply);
  }
  m.game = game;
  await lab.step(1);
  const king = pieceOn(sq('e'))!, rook = pieceOn(corner)!;
  const start = rook.position.clone(), crown = chessTable()!.heights.k;
  if (!ghostPlays(sq('e'), end)) throw new Error(id + ' could not castle');
  let crossing: Pictured | undefined;
  for (let i = 0; i < 300; i++) {
    await lab.step(1);
    if (king.userData.moving && rook.position.distanceTo(start) > 0.0001)
      throw new Error(id + ' moved both pieces at once');
    if (Math.abs(rook.position.x - king.position.x) < BOARD.sq * 0.45) {
      const clearance = rook.position.y - king.position.y - crown;
      if (clearance < 0.012 || !hand.holding)
        throw new Error(id + ' rook over king, clearance ' + clearance + ', held ' + hand.holding);
      if (Math.abs(rook.position.x - king.position.x) < BOARD.sq * 0.15) {
        crossing ??= await lab.screenNow('chess-' + id + '-castle');
      }
    }
    if (!piecesMoving() && !hand.busy) break;
  }
  if (
    !crossing ||
    piecesMoving() ||
    hand.busy ||
    pieceOn(end) !== king ||
    pieceOn(inside) !== rook ||
    pieceOn(corner) ||
    pieceOn(sq('e')) ||
    !document.querySelector('#chess .ch-said')?.textContent?.includes('castled')
  ) {
    throw new Error(id + ' incomplete castle');
  }
  return crossing;
}

function checkKeeperFacing() {
  const root = builtRoom('tavern').keeper!()!.root;
  const ahead = new Vec3(0, 0, 1).applyQuaternion(root.quaternion);
  const board = boardWorld().sub(root.position);
  board.y = 0;
  if (ahead.dot(board.normalize()) < 0.99) throw new Error('Bertram sat sideways to the board');
}

function checkGlow(on: boolean) {
  if (G.player.cls.id !== 'mage') return;
  const skin = G.player.model.hands!.L.skin.material as LitMaterial & { kitLooks: KitLooks };
  if (G.player.handLight!.intensity > 0 !== on) throw new Error('Wrong hand light');
  if (skin.emissive.g > 0 !== on || skin.kitLooks.rim.value.g > 0 !== on)
    throw new Error('Expected mage glow ' + on);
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

const owned = () => [...G.profile.inventory, ...G.profile.stash, ...Object.values(G.profile.equipped)];

/** Check the engine's text pictures during the opening fade, before lab.screen settles the UI. */
export async function openingText(lab: Lab, name: string, selectors: string, problems: string[]): Promise<Pictured> {
  const seen = new Set<string>();
  const fields = selectors.split(',');
  let opening!: Pictured;
  for (let frame = 1; frame <= 20; frame++) {
    await lab.step(1);
    for (const field of fields) {
      const element = document.querySelector('#chess ' + field);
      const panel = element && drawnFor(element);
      if (!panel?.seen) continue;
      for (const line of panel.childSet) {
        const box = line.rect(), width = line.wordsWidth();
        if (!line.seen || !box?.w || !width) continue;
        seen.add(field);
        if (Math.abs(box.w - width) > 1) {
          problems.push(`${name} ${field} frame ${frame} stretched ${width.toFixed(1)} to ${box.w.toFixed(1)} px`);
        }
      }
    }
    if (frame === 6) opening = await lab.screenNow(name + 'Opening');
  }
  for (const field of fields) if (!seen.has(field)) problems.push(name + ' never drew ' + field);
  return opening;
}

async function winPrize(lab: Lab, id: Villager, opening?: () => Promise<void>) {
  const p = PLAYERS[id], before = owned();
  const tier = { bertram: 'epic', odo: 'legendary', hollis: 'ascendant' } as const;
  if (p.prize !== tier[id]) throw new Error('Wrong prize tier for ' + p.name);
  // Scholar's mate with the last ply played through the normal settlement.
  const replay = chessMatch()!.game;
  for (const [a, b] of [['e2', 'e4'], ['e7', 'e5'], ['d1', 'h5'], ['b8', 'c6'], ['f1', 'c4'], ['g8', 'f6']]) {
    replay.move(squareAt(a), squareAt(b));
  }
  await lab.step(1);
  if (!moveMatch(squareAt('h5'), squareAt('f7'))) throw new Error('Refused mate');
  if (opening) await opening();
  else await lab.step(3);
  const added = owned().filter(it => !before.some(old => old.id === it.id));
  if (
    added.length !== 1 ||
    added[0].rarity !== p.prize ||
    before.some(it => it.rarity === p.prize && itemPower(it) > itemPower(added[0])) ||
    !document.querySelector('#chess .ch-won:not(.hidden) .ch-won-item')
  )
    throw new Error('Wrong chess prize');
  const item = added[0],
    popup = document.querySelector('#chess .ch-won')!;
  if (
    popup.querySelector('.ch-won-name')?.textContent !== item.name ||
    !popup.querySelector('.ch-won-what')?.textContent?.includes(rarityOf(item.rarity).name) ||
    !popup.querySelector('.ch-won-what')?.textContent?.includes('Power ' + itemPower(item)) ||
    !popup.querySelector('.ch-won-said')?.textContent?.includes(p.name)
  )
    throw new Error('Popup does not match the payout');
  const cls = G.player.cls,
    ilvl = ilvlReached(G.profile);
  // A higher-level trade in the stash must also be matched. Use a copy of the profile.
  const trade = makeItem({ cls, slot: 'chest', ilvl: ilvl + 40, rarity: p.prize, best: true });
  const copy = chessPrize({ ...G.profile, stash: [...G.profile.stash, trade] }, cls, p.prize);
  if (itemPower(trade) <= itemPower(item) || itemPower(copy) < itemPower(trade) || copy.id === trade.id ||
      copy.stats === trade.stats || copy.rarity !== p.prize) throw new Error('Did not match a stronger traded item');
  for (const slot of SLOTS) {
    if (cls.excludeSlots?.includes(slot)) continue;
    for (const base of basesFor(slot, cls)) {
      const best = makeItem({ cls, slot, base, ilvl, rarity: p.prize, best: true });
      if (itemPower(best) > itemPower(item)) throw new Error('Stronger chess roll available on ' + base);
    }
  }
}

/** In Seat the hidden torso must not expose the top of either sleeve during a long drag. */
async function sleeveViews(lab: Lab, board: Villager | 'home', problems: string[]): Promise<Pictured[]> {
  document.querySelector<HTMLElement>('#chess [data-view="seat"]')!.click();
  await lab.step(SETTLE * 6);
  problems.length = 0;
  const shots: Pictured[] = [];
  const arm = G.player.model.joints!;
  const zoom = async (deltaY: number) => {
    document.querySelector('#rust-canvas')!.dispatchEvent(new WheelEvent('wheel', {
      bubbles: true, clientX: innerWidth / 2, clientY: innerHeight / 2, deltaY,
    }));
    await lab.step(44);
  };
  for (const [from, file, side] of [['b2', 'a', 'L'], ['g2', 'h', 'R']] as const) {
    mouse('pointerdown', from);
    await lab.step(45);
    const shoulder = side === 'L' ? arm.shoulderL : arm.shoulderR;
    function checkReach(over: string, wide = false) {
      checkGrip(from, over);
      const p = shoulder.getWorldPosition(new Vec3()).project(G.camera);
      // At wide zoom the shoulder pivot can be in frame while its sleeve
      // still runs off the edge. Use the animated vertices, not the bind pose.
      if (wide) {
        for (const part of shoulder.children) {
          if (!(part instanceof Mesh) || !part.visible || !part.layers.test(G.camera.layers)) continue;
          for (let i = 0; i < part.geometry.attributes.position.count; i++) {
            part.getVertexPosition(i, p).applyMatrix4(part.matrixWorld).project(G.camera);
            if (p.z >= -1 && p.z <= 1 && (p.y < -1 || Math.abs(p.x) > 1)) return;
          }
        }
        problems.push(`${board} upper arm ends inside the wide view over ${over}`);
        return;
      }
      if (innerWidth >= innerHeight && Math.abs(p.x) < 1 && p.y > -1) {
        problems.push(`${board} exposed ${side} shoulder over ${over} at ${p.y.toFixed(2)} in Seat`);
      }
    }
    for (const rank of [7, 8]) {
      const over = file + rank;
      mouse('pointermove', over, 0.036);
      await lab.step(36);
      checkReach(over);
      shots.push(await lab.screen('chess' + board + over));
    }
    // Pull back nearly to the zoom limit without losing contact with the far rook's square.
    await zoom(185);
    checkReach(file + '8', true);
    shots.push(await lab.screen('chess' + board + file + '8wide'));
    await zoom(-185);
    mouse('pointerup', file + '8', 0.036);
    await lab.until(() => !piecesMoving(), 160, 'The pawn never returned to ' + from);
    await lab.step(40);
    if (chessMatch()!.game.last || !pieceOn(squareAt(from))) throw new Error('Illegal hover changed the position');
  }
  return shots;
}

/** Watch both the selected preset and the rendered camera until the reply has landed.
 * A villager playing White can start while the player's camera selection is still settling. */
function watchReply(lab: Lab, name: string, view: string): () => void {
  const button = document.querySelector<HTMLElement>(`#chess [data-view="${view}"]`)!;
  const camera = G.camera, pos = camera.position.clone(), rotation = camera.quaternion.clone();
  let fov = camera.fov, frames = 0;
  const check = () => {
    if (!button.classList.contains('on')) throw new Error(name + ' changed the selected view from ' + view);
    if (frames++ < 3) {
      pos.copy(camera.position);
      rotation.copy(camera.quaternion);
      fov = camera.fov;
    } else if (
      pos.distanceTo(camera.position) > 0.001 ||
      Math.abs(rotation.dot(camera.quaternion)) < 0.999999 ||
      Math.abs(fov - camera.fov) > 0.01
    ) {
      const turned = (2 * Math.acos(Math.min(1, Math.abs(rotation.dot(camera.quaternion)))) * 180) / Math.PI;
      throw new Error(
        `${name} moved the camera in ${view} by ${(pos.distanceTo(camera.position) * 1000).toFixed(1)} mm, ` +
          `${turned.toFixed(2)} degrees and ${(camera.fov - fov).toFixed(2)} of its view's angle in frame ${frames}`
      );
    }
  };
  lab.beforeFrame.push(check);
  return () => {
    lab.beforeFrame.splice(lab.beforeFrame.indexOf(check), 1);
    check();
    if (frames < 5) throw new Error('Missed the reply from ' + name);
  };
}

/** Build the steps to reach a villager’s chess game through conversation. */
export function villagerGame(id: Villager, scene: 'talk' | 'board' | 'victory' = 'talk'): Omit<Steps, 'order'> {
  let shots: Pictured[] = [];
  const problems: string[] = [];
  const direct = scene === 'board', victory = scene === 'victory';
  const p = PLAYERS[id];
  const side = direct && id === 'hollis' ? 'b' : 'w';
  let finishReply: () => void;
  let start: [number, number, number];
  function answer(text: string) {
    const button = [...document.querySelectorAll<HTMLButtonElement>('#talk .tk-reply')].find(b =>
      b.textContent?.includes(text)
    );
    if (!button) throw new Error('Missing chess reply ' + text);
    button.click();
  }
  return {
    async open(lab) {
      start = [G.player.pos.x, G.player.pos.z, G.player.facing];
      if (victory || (id === 'bertram' && !direct)) await lab.reduceMotion(false);
      await goInto(lab, p.home);
      const board = villageObject(p.home === 'tavern' ? 'chessTable' : p.home + 'Chess')!;
      if (!board || !pieceOn(squareAt('e2')) || (chessSkin()?.owner ?? 'bertram') !== id)
        throw new Error('Board missing before game');
      let approachRoute: [number, number][] | undefined;
      if (direct) {
        await standAt(lab, ...board.stand, Math.PI);
        checkGlow(true);
        if (id !== 'bertram') {
          G.player.sits = true; // The lab disables ordinary sitting on boot.
          const seat = chessTable()!.seats[side];
          // Check from the floor. Once seated, the hero is inside the chair's collider.
          approachRoute = wayToSeat(id, seat.entry!, false);
          G.player.sitting.point(G.player, new Ray(new Vec3(seat.ax, 1.4, seat.az), new Vec3(0, -1, 0)), 0.1, true);
          if (!G.player.sitting.ask()) throw new Error('Chair did not accept Sit');
          const { slide, rail } = seat.entry!;
          const approach = G.player.sitting;
          await lab.until(
            () => slide!.position.z < -0.105 || (!approach.asking && !approach.under),
            400,
            'Chair never drawn out'
          );
          if (!approach.under) {
            const { x, z } = G.player.pos, entry = seat.entry!;
            const route = walks.walkPath(x, z, entry.x, entry.z, G.player.radius);
            throw new Error(p.name + ' chair approach stopped at ' + [x, z] + ' toward ' + JSON.stringify(route));
          }
          const wrists = [G.player.model.joints!.handL, G.player.model.joints!.handR].map(j =>
            slide!.worldToLocal(j.getWorldPosition(new Vec3())));
          const gap = Math.min(...wrists.map(w => Math.hypot(Math.abs(w.x) - 0.205, w.y - rail!, w.z + 0.22)));
          if (gap > 0.115) throw new Error('Chair moved without a hand on the rail ' + JSON.stringify(wrists));
          await lab.until(() => G.player.sitting.sat, 480, 'Manual sit failed');
          if (slide!.position.z !== 0) throw new Error('Chair left out after sitting');
        }
        useOf(board.use).use(board);
        // The mage's hand goes out with the board open, before anyone is asked to play.
        await lab.step(60);
        checkGlow(false);
        if (id !== 'bertram') {
          await lab.step(SETTLE * 6);
          const here = G.camera.position.clone().sub(boardWorld()), near = sideOf(side);
          if (here.x * near.x + here.z * near.z < 0.1) throw new Error('Picker across from occupied chair ' + side);
          // The swan's head rises well above the carved horse's picking cylinder.
          if (id === 'hollis' && !(chessTable()!.heights.n >= 0.076))
            throw new Error('Glass knight head outside pick height');
        }
        const names = [...document.querySelectorAll<HTMLElement>('#chess .ch-name')];
        if (document.querySelector('#chess .ch-reward')?.textContent !== 'Win ' + rarityOf(p.prize).name + ' gear') {
          throw new Error('Missing reward tier for ' + p.name);
        }
        if (names[0]?.textContent !== p.name || names[1]?.textContent !== 'Invite a friend' ||
            document.querySelector('#chess .ch-ghost')) throw new Error('Wrong opponents in ' + p.home);
        // A previous visit can restore the keeper facing away via quaternion.
        if (id === 'bertram') builtRoom('tavern').keeper!()!.root.quaternion.setFromAxisAngle(new Vec3(0, 1, 0), 2.3);
        if (id === 'bertram') {
          // Already in a room so opening Friends won't probe the public relay.
          const previous = session.status;
          session.status = 'joined';
          try { names[1].click(); } finally { session.status = previous; }
          await lab.step(2);
          if (chessOpen() || !document.querySelector('#coop:not(.hidden)')) throw new Error('Missing Friends');
          document.querySelector<HTMLElement>('#btn-coop-close')!.click();
          await lab.step(3);
          if (!chessOpen()) throw new Error('Friends did not return to chess');
        }
        document.querySelector<HTMLElement>('#chess .ch-card')!.click();
        if (id !== 'bertram') G.player.sits = false;
      } else {
        const speaker = villageObject(p.speaker)!;
        await standAt(lab, ...speaker.stand, Math.PI);
        // keeperwelcome covers the first visit. Exercise a repeat resignation at the counter.
        if (id === 'bertram') (G.profile.talk ??= {}).keeper = { visits: 1, heard: ['start'], next: { resign: 1 } };
        openTalk(p.speaker);
        answer('Chess');
        if (document.querySelector('#talk')!.textContent?.includes('Meet at the tavern'))
          throw new Error('Away game offered');
        if (!document.querySelector('#talk')!.textContent?.includes('Win ' + rarityOf(p.prize).name + ' gear')) {
          throw new Error('Missing prize in conversation with ' + p.name);
        }
        answer(id === 'bertram' ? 'Play Bertram' : id === 'odo' ? 'Play Odo' : 'Play Hollis');
      }
      if (!offDuty(id)) throw new Error(p.name + ' is still on duty');
      if (direct) {
        await lab.step(12);
        const notice = document.querySelector('#ch-arrival:not(.hidden)');
        if (!notice?.textContent?.includes(p.name) || !boxOf(notice).width) throw new Error('Missing arrival notice');
        shots.push(await lab.screen('chess-' + id + '-arrival'));
      }
      const route = approachRoute ?? wayToSeat(id, chessTable()!.seats[side].entry!, !direct);
      if (id === 'hollis') {
        const rounds = builtRoom('library').rounds!()!;
        for (const beat of ['drawing his chair out', 'drawing his chair in']) {
          await lab.until(() => rounds.doing === beat, 2200, 'Missed ' + beat);
        }
      }
      const hands = id === 'hollis' ? builtRoom('library').folk!()!.hands
        : id === 'bertram' ? builtRoom('tavern').keeper!()!.handBones
        : Object.values(builtRoom('merchant').odo!()!.hands);
      await lab.until(() => {
        checkRestingHands(p.name, hands);
        return !!chessMatch()?.visitor || !visiting() || !!visiting()?.returning;
      }, 2100, p.name + ' never started');
      if (!chessMatch()?.visitor) throw new Error(p.name + ' lost seat at ' + G.player.pos.x + ',' + G.player.pos.z
        + ' on ' + JSON.stringify(route) + ' after ' + visiting()?.elapsed + ' s');
      const m = chessMatch()!;
      if (document.querySelector('#ch-arrival:not(.hidden)')) throw new Error('Stale arrival notice');
      if (!visiting()?.seated || m.ghost !== p.level || (chessSkin()?.owner ?? 'bertram') !== id) {
        throw new Error(p.name + ' has the wrong seat, board or strength');
      }
      await lab.until(() => G.player.sitting.sat, 150, 'Could not sit opposite ' + p.name);
      if (m.me !== side || G.player.sitting.seat !== chessTable()?.seats[side] || !G.player.sitting.guided)
        throw new Error('Wrong chair');
      if (id === 'bertram') checkKeeperFacing();
      checkRestingHands(p.name, hands);
      if (victory) {
        document.querySelector<HTMLElement>('#chess [data-view="room"]')!.click();
        await lab.step(SETTLE * 6);
        await winPrize(lab, id, async () => {
          problems.length = 0;
          shots = [await openingText(lab, 'chess' + id + 'Prize',
            '.ch-won-title,.ch-won-said,.ch-won-name,.ch-won-what,.ch-won-hint', problems)];
        });
        await lab.step(45);
        const box = boxOf(document.querySelector('#chess .ch-won')!);
        const panel = boxOf(document.querySelector('#chess .ch-box')!);
        if (panel.left < box.right && panel.right > box.left && panel.top < box.bottom && panel.bottom > box.top) {
          throw new Error('Victory popup overlaps the Game Over panel');
        }
        const dx = (box.left + box.right - innerWidth) / 2, dy = (box.top + box.bottom - innerHeight) / 2;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) throw new Error(`Victory popup off center by ${dx}, ${dy} CSS px`);
        return;
      }
      if (side === 'b') {
        document.querySelector<HTMLElement>('#chess [data-view="opponent"]')!.click();
        finishReply = watchReply(lab, p.name, 'opponent');
      }
      if (side === 'w') {
        const face = (id === 'bertram' ? builtRoom('tavern').keeper?.() : id === 'odo' ? builtRoom('merchant').odo?.()
          : builtRoom('library').folk?.())?.worn.face;
        const speaks = (): boolean => (face?.open ?? 0) > 0.05;
        for (let i = 0; i < 60 && !speaks(); i++) {
          await realWait(20);
          await lab.step(1);
        }
        if (!speaks()) throw new Error(p.name + ' never spoke from his chess chair');
      }
      if (side === 'w') {
        if (!direct) shots = await sleeveViews(lab, id, problems);
        const view = direct ? (id === 'odo' ? 'opponent' : 'seat') : 'room';
        document.querySelector<HTMLElement>(`#chess [data-view="${view}"]`)!.click();
        await lab.step(SETTLE * 6);
        const point = boardWorld().project(G.camera);
        await lab.mouseTo({ x: (point.x + 1) * innerWidth / 2, y: (1 - point.y) * innerHeight / 2 });
        await lab.step(3);
        if (labelSays(board).shown) throw new Error('Chess label over the game');
        checkGlow(false);
        finishReply = watchReply(lab, p.name, view);
        if (direct || id === 'hollis') await dragOpening(lab);
        else if (!moveMatch(squareAt('e2'), squareAt('e4'))) throw new Error('Could not play e4 against ' + p.name);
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
      await lab.until(() => {
        checkRestingHands(p.name, hand.busy ? [hand.resting] : hands);
        return hand.holding;
      }, 100, 'No pickup');
      if (hand.bend > 0.41 || hand.distance > 0.032) throw new Error(p.name + ' grip at pickup: ' + hand.distance);
      // The opening reply is a single carry. The mesh is already indexed by
      // its destination while the NPC is still closing the grip at the start.
      const carried = pieceOn(m.game.last!.to)!;
      const baseY = carried.position.y;
      await lab.step(1);
      const lift = carried.position.y - baseY;
      if (!(lift > 0 && lift < 0.008)) throw new Error(p.name + ' first frame after grip lifted ' + lift + ' m');
      await lab.step(13);
      if (carried.position.y < baseY + 0.03) throw new Error(p.name + ' never lifted the piece clear');
      if (!hand.holding || hand.bend > 0.41 || hand.distance > 0.032)
        throw new Error(p.name + ' grip in motion: ' + hand.distance);
      // The hand is followed home at once: it takes 46 frames, and `lab ui` reads more than that of a state before
      // it closes it. Board starts are pictured with both hands at rest, dialogue starts mid-carry too.
      if (!direct) shots.push(await lab.screenNow('chess-' + id + '-carry'));
      await checkReturn(lab, p.name);
      finishReply();
      if (direct && id !== 'bertram') checkOpponentView(side);
      if (direct) shots.push(await checkCastle(lab, id));
    },
    async close(lab) {
      const expectLine = (line: 'accept' | 'decline' | 'resign' | 'goodbye') => {
        const odoSays = id === 'odo' ? odoLine(`board${line}`).url : hollisLines[line];
        const url = id === 'bertram' ? bertramLine(line).url : odoSays;
        if (!url || !speaking(url)) throw new Error(p.name + ' missing chess line ' + line);
      };
      if (victory) {
        await lab.reduceMotion(true);
        document.querySelector<HTMLElement>('#chess .ch-won-ok')!.click();
        await lab.madeWhole();
        if (!boxOf(document.querySelector('#chess .ch-box')!).width) throw new Error('Game Over missing after Done');
        document.querySelector<HTMLElement>('#chess .ch-close')!.click();
        expectLine('goodbye');
        document.querySelector<HTMLElement>('#chess .ch-x')!.click();
        await lab.until(
          () => !visiting() && !G.player.sitting.under && !piecesMoving(),
          2000,
          p.name + ' never got back'
        );
        await goOut(lab);
        await standAt(lab, ...start);
        return;
      }
      if (!direct && id === 'bertram') {
        // Follow the body throughout the glide, including a quick reversal.
        for (const [view, frames] of [['side', 26], ['room', 72], ['side', 72], ['top', 72], ['room', 72]] as const) {
          document.querySelector<HTMLElement>(`#chess [data-view="${view}"]`)!.click();
          for (let i = 0; i < frames; i++) {
            await lab.step(1);
            if (!G.player.obj.visible || isViewModelActive(G.player.model))
              throw new Error('Body vanished going to ' + view);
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
      const before = owned();
      const resign = document.querySelector<HTMLElement>('#chess .ch-b2')!;
      const draw = document.querySelector<HTMLElement>('#chess .ch-b1')!;
      const game = chessMatch()!.game;
      draw.click();
      expectLine('decline');
      if (chessMatch()?.phase !== 'playing') throw new Error('Accepted an even opening');
      if (direct) {
        // Give the resident a clear material deficit, then repeat the offer on the same turn.
        const queen = game.pos.board.findIndex(piece => piece?.k === 'q' && piece.c !== side);
        if (queen < 0) throw new Error('Missing queen');
        game.pos.board[queen] = null;
        draw.click();
        expectLine('accept');
        if (game.ending?.why !== 'agreed' || game.ending.winner || owned().length !== before.length) {
          throw new Error('Expected a draw without a prize');
        }
      } else {
        resign.click();
        if (chessMatch()?.game.ending) throw new Error('Resigned without confirmation');
        resign.click();
        await lab.step(1);
        expectLine('resign');
      }
      if (id === 'bertram' && !direct) {
        const again = async () => {
          const old = chessMatch()!;
          if (old.phase !== 'over' || old.game.ending?.winner !== 'b') throw new Error('Expected a loss');
          resign.click();
          await lab.until(
            () => chessMatch()?.phase === 'playing' && chessMatch()?.id !== old.id && !piecesMoving(),
            480,
            'Rematch failed'
          );
          if (chessMatch()?.visitor?.id !== id || chessMatch()?.game.moves.length || !G.player.sitting.sat)
            throw new Error('Wrong rematch');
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
        await winPrize(lab, id);
        document.querySelector<HTMLElement>('#chess .ch-won-ok')!.click();
      }
      if (id === 'odo' && direct) {
        for (let i = 0; i < 60 && !addressing('odo'); i++) await realWait(20);
        if (!addressing('odo')) throw new Error('Odo never voiced the resignation');
        await lab.until(() => !visiting() && !piecesMoving(), 2000, 'Odo did not return');
        if (!chessOpen() || chessMatch()?.phase !== 'over' || !G.player.sitting.sat ||
            G.player.sitting.seat !== chessTable()?.seats[side]) throw new Error('Lost seat or results after reset');
        const at = G.player.pos.clone();
        await lab.step(95, () => ({ keys: ['s'] }));
        if (chessMatch() || G.player.idle || at.distanceTo(G.player.pos) < 0.03)
          throw new Error('Could not walk away after game');
      } else {
        document.querySelector<HTMLElement>('#chess .ch-close')!.click();
        await lab.step(6);
        if (!chessOpen() || chessMatch() || !document.querySelector('#chess .ch-card'))
          throw new Error('Leave skipped setup');
        if (!offDuty(id) || !G.player.sitting.sat || !piecesMoving())
          throw new Error('Lost seat or skipped return or board reset');
        document.querySelector<HTMLElement>('#chess .ch-x')!.click();
        const speaker = id === 'hollis' ? 'scholar' : id;
        for (let i = 0; i < 60 && !addressing(speaker); i++) await realWait(20);
        if (!addressing(speaker)) throw new Error('Reply cut short on exit');
        if (direct) {
          if (id === 'hollis') await lab.until(() => !G.player.sitting.under, 200, 'Still seated');
          await lab.step(2);
          if (!visiting()?.returning) throw new Error('Missed return walk');
          await lab.step(1, () => ({ keys: ['e'] }));
          await lab.step(2);
          if (!chessOpen()) throw new Error('E failed while ' + p.name + ' walked back');
          if (id === 'bertram') {
            document.querySelector<HTMLElement>('#chess [data-mode="four"]')!.click();
            await lab.until(
              () => !!document.querySelector('#chess .ch-card:not(:disabled)'),
              100,
              'Four-player seats still blocked'
            );
            if (!visiting()?.returning) throw new Error('Waited for the entire walk');
          }
          document.querySelector<HTMLElement>('#chess .ch-x')!.click();
        }
      }
      expectLine('goodbye');
      await lab.until(
        () => !visiting() && !G.player.sitting.under && !piecesMoving(),
        2000,
        p.name + ' never got back'
      );
      if (offDuty(id) || visiting() || chessMatch()) throw new Error(p.name + ' did not return to work');
      checkGlow(true);
      if (id === 'bertram' && direct) await checkCaptures(lab);
      await goOut(lab);
      await standAt(lab, ...start);
    },
    pictures: async () => shots,
    closed: () => ({ lines: [], problems }),
    check: (canary, lab) =>
      screenShown(
        'chess',
        victory
          ? {
              named: p.name + ' prize',
              root: '#chess',
              box: '#chess .ch-won',
              controls: '#chess .ch-won-ok',
              least: 1,
              also: ['#chess .ch-won-item', '#chess .ch-won-what'],
            }
          : {
              named: p.name + ' playing chess',
              root: '#chess',
              box: '#chess .ch-box',
              controls: '#chess .ch-eye, #chess .ch-min, #chess .ch-x, #chess .ch-view, #chess .btn',
              least: 5,
              also: ['#chess .ch-them', '#chess .ch-us'],
            },
        canary,
        lab
      ),
    canary: caught(SCREEN_CANARY),
  };
}

/** Exercise the actual controls after the Wisp answers. At 960x540 record at 20 fps. */
async function cameraViews(lab: Lab, pictures: Pictured[]): Promise<void> {
  const canvas = document.querySelector('#rust-canvas')!;
  const point = { bubbles: true, clientX: innerWidth * 0.38, clientY: innerHeight * 0.28 };
  const view = (name: string) => document.querySelector<HTMLElement>('#chess [data-view="' + name + '"]')!;
  if (!view('seat').classList.contains('on')) throw new Error('Wisp changed the camera on reply');
  const film = innerWidth === 960 && innerHeight === 540;
  const neck = G.player.model.joints!.neck;
  let frame = pictures.filter(p => p.label.startsWith('camera-')).length;
  const advance = async (frames: number, keys: string[] = [], crossing = false) => {
    for (let i = 0; i < frames; i += 3) {
      await lab.step(3, () => ({ keys }), () => {
        if (crossing && neck.getWorldPosition(new Vec3()).distanceTo(G.camera.position) < 0.42) {
          throw new Error('Top/Side crossed the player');
        }
      });
      if (film) pictures.push(await lab.screenNow('camera-' + String(frame++).padStart(3, '0')));
    }
  };
  const drag = (dx: number, dy: number) => {
    canvas.dispatchEvent(new PointerEvent('pointerdown', { ...point, button: 2, buttons: 2 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', {
      ...point, buttons: 2, clientX: point.clientX + dx, clientY: point.clientY + dy,
    }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { ...point, button: 2 }));
  };
  await lab.reduceMotion(false);
  view('top').click();
  await advance(72);
  view('side').click();
  await advance(72, [], true);
  view('top').click();
  await advance(72, [], true);
  const up = () => new Vec3(0, 1, 0).applyQuaternion(G.camera.quaternion);
  const initial = up();
  drag(-245, -90);
  await advance(39);
  if (initial.dot(up()) > 0.8 || Math.abs(up().y) < 0.2) throw new Error('Top did not rotate and tilt');
  if (!film) pictures.push(await lab.screenNow('chess-tilted'));
  view('side').click();
  await advance(72, [], true);
  const fov = G.camera.fov;
  canvas.dispatchEvent(new WheelEvent('wheel', { ...point, deltaY: -240 }));
  await advance(36);
  if (G.camera.fov > fov * 0.85) throw new Error('Side wheel did not zoom');
  if (!film) pictures.push(await lab.screenNow('chess-side-zoom'));
  const start = G.camera.position.clone(), hero = G.player.pos.clone();
  await advance(3, ['6']);
  if (!view('free').classList.contains('on') || start.distanceTo(G.camera.position) > 0.01)
    throw new Error('Free entry jumped');
  await advance(24, ['d', 's', 'space']);
  const high = G.camera.position.clone();
  if (high.y - start.y < 0.1 || Math.hypot(high.x - start.x, high.z - start.z) < 0.16)
    throw new Error('Free did not move');
  drag(55, 12);
  await advance(33);
  await advance(12, ['a', 'w', 'controlleft']);
  if (G.camera.position.y > high.y - 0.05 || G.player.pos.distanceTo(hero) > 0.01 || !G.player.sitting.sat) {
    throw new Error('Free descent or seated hero moved incorrectly');
  }
  if (!film) pictures.push(await lab.screenNow('chess-free'));
  view('side').click();
  await advance(72);
  view('top').click();
  await advance(72, [], true);
  if (initial.dot(up()) > 0.8) throw new Error('Lost the Top angle');
  await lab.reduceMotion(true);
}

/** Prepare home chess with an optional opponent picker. */
export function homeGame(picker = false): Omit<Steps, 'order'> {
  let before = 0;
  let reaches: Pictured[] = [];
  const problems: string[] = [], lines: string[] = [];
  return {
    pictures: async () => reaches,
    closed: () => ({ lines, problems }),
    async open(lab) {
      await goInto(lab, 'home');
      document.querySelector<HTMLButtonElement>('#perf-ask:not(.hidden) .pa-later')?.click();
      const board = villageObject('homeChess')!;
      await standAt(lab, ...board.stand, Math.PI);
      before = myRating().rating;
      useOf('chess').use(board);
      // (looked up at each click: the picker is made anew as the panel is drawn again, and the old one's do nothing)
      const stopsNow = () => document.querySelectorAll<HTMLElement>('#chess .ch-stop');
      if (stopsNow().length !== 4) throw new Error('Missing Wisp levels');
      if (!document.querySelector('#chess .ch-card')?.textContent?.includes('Invite a friend'))
        throw new Error('Missing home invitation');
      const colours = new Set<string>();
      if (picker) await lab.reduceMotion(false);
      for (const [i, score] of [500, 900, 1300, 1800].entries()) {
        stopsNow()[i].click();
        colours.add(document.querySelector<HTMLInputElement>('#chess .pill')!.dataset.colour!);
        if (picker) await lab.step(12);
        if (
          !stopsNow()[i].textContent?.includes(String(score)) ||
          !document.querySelector('#chess .ch-ghost-what')?.textContent?.includes('Est. ' + score)
        )
          throw new Error('Missing Wisp score ' + score);
      }
      if (colours.size !== 4) throw new Error('Wisp difficulty colours missing');
      stopsNow()[1].click();
      if (picker) {
        document.querySelector<HTMLElement>('#chess [data-view="room"]')!.click();
        await lab.step(SETTLE * 6);
        stopsNow()[3].click();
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
      reaches = await sleeveViews(lab, 'home', problems);
      const finishReply = watchReply(lab, 'Wisp', 'seat');
      await dragOpening(lab);
      // The normal check plays Medium. With --cost, repeat with the other
      // search levels on the same page to catch stale hand state on replay.
      for (const level of [m.ghost, ...GHOST_LEVEL_IDS.filter(l => asked.cost && l !== m.ghost)]) {
        if (level !== m.ghost) {
          resignMatch();
          await lab.step(120);
          playGhost(level, undefined, 'w');
          await lab.until(() => G.player.sitting.sat && !piecesMoving(), 360, 'Rematch seat');
          if (!moveMatch(squareAt('e2'), squareAt('e4'))) throw new Error('Rematch opening failed');
        }
        const game = chessMatch()!;
        if (game.ghost !== level) throw new Error('Missing practice level ' + level);
        const film = innerWidth === 960 && innerHeight === 540 && level === m.ghost;
        let i = 0;
        const frame = async () => {
          await lab.step(3);
          if (film) reaches.push(await lab.screenNow('camera-' + String(i).padStart(3, '0')));
          else if (i % 2) await realWait(25);
          i++;
        };
        for (; i < 340 && game.game.moves.length < 2;) await frame();
        if (game.game.moves.length !== 2) throw new Error('Wisp never answered');
        await lab.until(() => !!wispHand(), 50, 'No hand in practice');
        for (let j = 0; j < 12; j++) await frame();
        const lifted = wispHand();
        const target = pieceOn(game.game.last!.to);
        if (!lifted || !target?.userData.moving || target.position.y < BOARD.thick + 0.025)
          throw new Error('Missing Wisp lift');
        if (!document.querySelector('#chess .ch-view.on[data-view="seat"]'))
          problems.push('Practice changed camera');
        checkWisp(lifted, lines, problems);
        if (target.userData.piece.k === 'p') {
          // The pawn head is a 7.8 mm sphere. Check both opposing pads,
          // even if the camera hides the gap behind the other fingers.
          const mesh = lifted.children[0].children[0] as Mesh;
          const p = mesh.geometry.attributes.position;
          const centre = mesh.worldToLocal(target.localToWorld(new Vec3(0, .0365, 0)));
          const nearest = [Infinity, Infinity];
          for (let i = 0; i < p.count; i++) {
            const dz = p.getZ(i) - centre.z, side = dz > 0 ? 1 : 0;
            nearest[side] = Math.min(nearest[side], Math.hypot(p.getX(i) - centre.x, p.getY(i) - centre.y, dz));
          }
          const gaps = nearest.map(d => d * lifted.children[0].scale.x * 1000 - 7.8);
          const report = level + ' pawn gaps (mm) ' + gaps.map(g => g.toFixed(2)).join(', ');
          lines.push(report);
          if (gaps.some(g => !Number.isFinite(g) || g > 1 || g < -2)) problems.push(report);
        }
        reaches.push(await lab.screenNow('practice-' + level));
        await gripView(lab, lifted, 'practice-' + level, reaches);
        while (film && i < 540 && (piecesMoving() || wispHand())) await frame();
        await lab.until(() => !piecesMoving() && !wispHand(), 200, 'Practice move held');
        if (level === m.ghost) finishReply();
        lines.push(level + ' lifted and released in Seat view');
      }
      await cameraViews(lab, reaches);
      document.querySelector<HTMLElement>('#chess [data-view="opponent"]')!.click();
      await lab.step(SETTLE * 6);
      checkOpponentView('w');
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
      if (myRating().rating !== before || chessMatch()?.settled !== '')
        throw new Error('Practice settled as rated or paid');
      document.querySelector<HTMLElement>('#chess .ch-close')!.click();
      await lab.step(150);
      if (!chessOpen() || !G.player.sitting.sat || !document.querySelector('#chess .ch-ghost'))
        throw new Error('Practice lost seated setup');
      document.querySelector<HTMLElement>('#chess .ch-x')!.click();
      await lab.until(() => !G.player.sitting.under, 300, 'Still seated');
      await goOut(lab);
    },
    check: (canary, lab) =>
      screenShown(
        'chess',
        {
          named: 'Wisp practice',
          root: '#chess',
          box: '#chess .ch-box',
          controls: picker
            ? '#chess .ch-stop, #chess .ch-ghost-play, #chess .ch-eye, #chess .ch-min, #chess .ch-x, #chess .ch-view'
            : '#chess .ch-eye, #chess .ch-min, #chess .ch-x, #chess .ch-view, #chess .btn',
          least: picker ? 8 : 5,
          also: picker ? ['#chess .ch-level'] : ['#chess .ch-them', '#chess .ch-us'],
        },
        canary,
        lab
      ),
    canary: caught(SCREEN_CANARY),
  };
}
