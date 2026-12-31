// Real chairs, menus, pointer picks and Wisp turns on both cross boards.
import { home } from '../../../../src/chess/four';
import { sfx } from '../../../../src/core/audio';
import { input } from '../../../../src/core/input';
import { G } from '../../../../src/state';
import { HOME_WORDWATCH } from '../../../../src/data/houses/home';
import { fourSeatsFit, problem } from '../../../../src/furniture/game/furniture';
import { writeHome } from '../../../../src/game/rooms';
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { pauseAtTable } from '../uiTablePause';
import { checkWisp, gripView, wispHand } from '../uiWisp';
import { stageCamera } from '../../../../src/core/renderer';
import { fourMatch, moveFour } from '../../../../src/net/fourChess';
import { chessTable, fourSeats, seatSpot } from '../../../../src/world/chessTable';
import { fourPoint, movingSide } from '../../../../src/world/fourBoard';
import { chessOpen } from '../../../../src/ui/screens/chess/chess';
import { shownBox } from '../../../../src/ui/kit/press';
import { selectedFour, squareAtFour } from '../../../../src/ui/screens/chess/fourPanel';
import { goInto, goOut, standAt } from '../decorStand';
import type { Pictured } from '../lab';
import { asked, caught, type Steps } from '../uiKit';

const wall = { name: 'Wall nook', what: 'treat the wall nook as four clear seats' };
const preview = { name: 'preview', what: 'leave the duel set on the table until the lobby opens' };
const shots: Pictured[] = [], lines: string[] = [], problems: string[] = [];
/** Activate the selected chess control. */
export function click(selector: string) {
  const button = document.querySelector<HTMLElement>('#chess ' + selector);
  if (!button) throw new Error('Missing chess control ' + selector);
  button.click();
}
/** Send a pointer event at a position on the cross board. */
export function point(type: string, rank: number, height = 0) {
  pointAt(type, home(0, 4, rank), height);
}
function pointAt(type: string, at: number, height: number, pointerType = 'mouse') {
  const foot = fourPoint(at);
  foot.y += height;
  const p = chessTable()!.board.localToWorld(foot).project(G.camera);
  document.querySelector('#rust-canvas')!.dispatchEvent(new PointerEvent(type, {
    pointerId: 1, pointerType, isPrimary: true, bubbles: true, buttons: type === 'pointerdown' ? 1 : 0,
    clientX: (p.x + 1) * innerWidth / 2, clientY: (1 - p.y) * innerHeight / 2,
  }));
}

function clearLayout() {
  // Move the War Table into the records hall so the chess chairs fit in the living room
  // clear of the Wordwatch table. Face the first chair into the living room.
  for (let z = 3.5; z >= 1; z -= .5) for (let x = -2; x <= 2; x += .5) {
    if (Math.hypot(x - HOME_WORDWATCH.x, z - HOME_WORDWATCH.z) < 2.6) continue;
    const draft = { chess: { x, z, turn: 2 }, war: { x: 0, z: 7, turn: 0 } };
    if (fourSeatsFit(draft) && !problem(draft)) return draft;
  }
  throw new Error('No accessible four-seat placement');
}

function dismissReport() {
  document.querySelector<HTMLButtonElement>('#perf-ask.asking .pa-later')?.click();
}

const STATE: Steps = {
  order: 217,
  async open(lab) {
    shots.length = lines.length = problems.length = 0;
    for (const room of ['tavern', 'home'] as const) {
      await goInto(lab, room);
      dismissReport();
      if (room === 'home') {
        writeHome({});
        if (asked.canary || fourSeats().length || fourSeatsFit({})) problems.push('Wall nook accepted four chairs');
        const draft = clearLayout();
        writeHome(draft);
        lines.push('Four chairs at ' + draft.chess.x + ', ' + draft.chess.z);
        if (fourSeatsFit({ ...draft, stool: { ...draft.chess, z: draft.chess.z + .8 } })) {
          problems.push('Furniture in the fourth chair was ignored');
        }
      }
      const seats = fourSeats();
      if (seats.length !== 4 || seats.some(s => !seatSpot(s))) throw new Error('Missing chairs in ' + room);
      const spot = seatSpot(seats[0])!;
      await standAt(lab, spot.fx, spot.fz, spot.yaw);
      G.player.sitting.takeSeat(G.player, spot);
      await lab.until(chessOpen, 1200, 'Sitting did not open chess in ' + room + ' at ' + spot.fx + ', ' + spot.fz);
      await lab.step(65);
      shots.push(await lab.screen(room + '-seated'));
      // Inspect both sets at a grazing angle for floating or overlapping trim.
      const corner = async (cross: boolean) => {
        if (innerWidth <= innerHeight) return;
        const pointAt = (x: number, y: number, z: number) => chessTable()!.board.localToWorld(new Vec3(x, y, z));
        const camera = G.camera;
        const previous = {
          pos: camera.position.clone(),
          look: camera.getWorldDirection(new Vec3()).add(camera.position),
          fov: camera.fov,
        };
        stageCamera(
          {
            pos: pointAt(0.302, 0.155, 0.37),
            look: pointAt(0.181, 0.021, cross ? 0.198 : 0.166),
            fov: 36,
            near: 0.03,
          },
          true
        );
        try {
          await lab.step(2);
          shots.push(
            await lab.screenNow(room + (cross ? '-corner' : '-duel-corner'), [], {
              x: 0,
              y: 0,
              width: Math.round(innerWidth * 0.74),
              height: innerHeight,
            })
          );
        } finally {
          stageCamera(previous, true);
        }
        await lab.step(3);
      };
      await corner(false);
      const board = chessTable()!.board;
      const tray = () => board.parent!.children.find(node =>
        node.visible && node.children.filter(child => child.userData.piece).length === 64);
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      await lab.reduceMotion(false);
      try {
        if (!asked.canary) click('[data-mode="four"]');
        await lab.step(1);
        const cross = tray();
        const width = cross?.scale.x;
        if (board.visible || !cross || fourMatch()) problems.push(room + ' missing preview before choosing a game');
        await lab.step(10);
        if (cross && width && !(width < cross.scale.x && cross.scale.x < 1)) {
          problems.push(room + ' tray did not expand smoothly');
        }
        await lab.step(60);
        if (cross && (cross.scale.x !== 1 || tray() !== cross || fourMatch())) {
          problems.push(room + ' tray did not settle before setup');
        }
      } finally {
        await lab.reduceMotion(reduced);
      }
      click('[data-mode="duel"]');
      await lab.step(70);
      if (!board.visible || tray() || fourMatch()) problems.push(room + ' duel did not return');
      click('[data-mode="four"]');
      await lab.step(70);
      dismissReport();
      await lab.step(5);
      shots.push(await lab.screen(room + '-modes'));
      if (room === 'tavern') {
        const original = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
        try {
          const sizes = [[1920, 1080], [1024, 700], [844, 390], [1180, 820], [820, 1180], [384, 832], [360, 740]];
          for (const [width, height] of sizes) {
            await lab.showOn({ width, height, ratio: 1 });
            await lab.step(65);
            const panel = shownBox(document.querySelector('#chess .ch-box')!);
            const right = width > height ? panel.left : width;
            const foot = width > height ? height : panel.top;
            for (let side = 0; side < 4; side++) {
              const p = board.localToWorld(fourPoint(home(side, 4, 0))).project(G.camera);
              const x = (1 + p.x) * width / 2;
              const y = (1 - p.y) * height / 2;
              if (x < 0 || x > right || y < 0 || y > foot) {
                problems.push('Clipped army ' + side + ' at ' + width + 'x' + height);
              }
            }
          }
        } finally {
          await lab.showOn(original);
          await lab.step(65);
        }
      }
      const mode = room === 'home' ? 'Teams of two' : 'Free-for-all';
      function chooseMode() {
        const options = [...document.querySelectorAll<HTMLButtonElement>('#chess .ch-card')];
        const choice = options.find(button => button.textContent!.includes(mode));
        if (!choice) throw new Error('Missing ' + mode + ' in ' + options.map(button => button.textContent));
        choice.click();
      }
      chooseMode();
      await lab.step(65);
      const lobbyTray = tray();
      click('.ch-b1');
      await lab.step(1);
      if (!lobbyTray || lobbyTray !== tray() || board.visible || fourMatch() || lobbyTray.scale.x !== 1) {
        problems.push(room + ' lobby Back interrupted the cross');
      }
      chooseMode();
      await lab.step(65);
      const level = room === 'home' ? 'revenant' : 'wraith';
      const slider = document.querySelector<HTMLInputElement>('#chess .ch-level input');
      if (!slider || document.querySelector('#chess .ch-ghost-play'))
        throw new Error('Missing lobby difficulty or extra Play');
      click('.ch-stop[data-at="0"]');
      if (fourMatch()?.level !== 'wisp') throw new Error('Easy stop did not select Easy');
      slider.value = room === 'home' ? '3' : '2';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      await lab.step(20);
      if (fourMatch()?.level !== level) throw new Error('Wisp slider missed ' + level);
      shots.push(await lab.screen(room + '-setup'));
      await corner(true);
      click('.ch-b2');
      await lab.step(65);
      const t = fourMatch();
      if (t?.phase !== 'play' || t.game.teams !== (room === 'home')) throw new Error('Wrong mode in ' + room);
      if (t.level !== level || document.querySelector('#chess .ch-level'))
        throw new Error('Changeable or wrong difficulty in play');
      lines.push(room + ' · locked Wisp level ' + level);
      click('.ch-eye');
      await lab.step(5);
      if (document.querySelector('#chess .ch-cam.hidden')) throw new Error('Camera drawer did not open');
      click('[data-view="seat"]');
      await lab.step(65);
      shots.push(await lab.screen(room + '-cross'));
      for (let click = 0; click < 2; click++) {
        point('pointerdown', 1, .027);
        point('pointerup', 1, .027);
        if (selectedFour !== (click ? -1 : home(0, 4, 1))) {
          throw new Error('Seat pick missed the pawn in ' + room + ' on click ' + click + ', got ' + selectedFour);
        }
      }
      click('.ch-eye');
      click('[data-view="top"]');
      await lab.step(65);
      const tooltip = () => document.querySelector('#tooltip:not(.hidden) .piece-name')?.textContent;
      if (!input.touchMode) {
        // A slow frame can bring this dialog up over the far rank after we have entered the room.
        dismissReport();
        const aim = chessTable()!.board.localToWorld(fourPoint(home(2, 3, 0)));
        aim.y += .025;
        await lab.step(5, () => ({ aim }));
        if (tooltip() !== 'Emerald queen') {
          const { x, y, overUI } = input.mouse;
          throw new Error('Wrong hover label ' + JSON.stringify({ room, x, y, overUI, hit: squareAtFour(x, y, true),
            expected: home(2, 3, 0), tooltip: document.querySelector('#tooltip')?.outerHTML.slice(0, 220) }));
        }
        shots.push(await lab.screenNow(room + '-hover'));
        await lab.step(2, () => ({ aim: chessTable()!.board.localToWorld(fourPoint(home(0, 4, 4))) }));
        if (tooltip()) throw new Error('Empty square kept the label');
      }
      pointAt('pointerdown', home(1, 1, 0), .02, 'touch');
      await lab.step(3);
      if (tooltip() !== 'Sapphire knight') throw new Error('Wrong touch label ' + tooltip());
      pointAt('pointerup', home(1, 1, 0), .02, 'touch');
      await lab.step(2);
      if (tooltip()) throw new Error('Touch release kept the label');
      point('pointerdown', 1);
      await lab.step(6);
      point('pointerup', 3);
      await lab.step(18);
      if (room === 'tavern') shots.push((await pauseAtTable(lab, 'chess', 'four-pause'))!);
      else await lab.step(16);
      if (t.game.ply !== 1) throw new Error('Pawn pick failed in ' + room);
      if (room === 'tavern') {
        await lab.step(24);
        shots.push(await lab.screen('four-tavern'));
      }
      // A move in the rules precedes the physical carry. Check all three
      // reaches in the scene, including the last one after our turn begins.
      const hand = wispHand;
      for (let ply = 2; ply <= 4; ply++) {
        // Use the browser clock for game-frame CPU work, excluding the lab's
        // screen reads. Keep the first visible frame separate from the carry.
        const now = window.__labClock.realNow;
        let begin = 0;
        const before = () => {
          begin = now();
          return {};
        };
        await lab.until(() => t.game.ply === ply && !!hand(), 126, 'Missing Wisp hand on ply ' + ply, before);
        const first = now() - begin;
        const elapsed = () => now() - begin;
        const times = await lab.step(25, before, elapsed);
        const start = hand()?.position.clone();
        times.push(...await lab.step(13, before, elapsed));
        if (asked.cost) {
          times.sort((a, b) => a - b);
          lines.push(room + ' Wisp ' + ply + ' · CPU ms first ' + first.toFixed(2) +
            ', median ' + times[19].toFixed(2) + ', p95 ' + times[36].toFixed(2));
        }
        const lifted = hand();
        if (!start || !lifted || lifted.position.y < start.y + .04) throw new Error('Wisp did not lift on ply ' + ply);
        if (movingSide(t.game) !== ply - 1) throw new Error('Wrong moving army on ply ' + ply);
        if (room === 'tavern') shots.push(await lab.screenNow('wisp-' + ply));
        else if (ply === 4) shots.push(await lab.screenNow('wisp-seat'));
        checkWisp(lifted, lines, problems);
        if (ply === 2) await gripView(lab, lifted, room, shots);
        await lab.step(ply === 2 ? 37 : 38);
        await lab.until(() => !hand() && movingSide(t.game) == null, 10, 'Wisp did not release on ply ' + ply);
        if (ply === 2 && room === 'home') click('[data-view="seat"]');
      }
      if (t.game.turn !== 0 || t.game.board.filter(Boolean).length > 64) problems.push('Broken turn order');
      lines.push(room + ' · auto-open, ' + mode + ', pawn and three Wisp replies');
      const g = t.game;
      const popup = () => document.querySelector('#chess .ch-won:not(.hidden)');
      const checkResult = async (title: string, message: string) => {
        await lab.until(() => !!popup(), 82, 'Missing ' + title);
        if (
          movingSide(g) != null ||
          popup()?.querySelector('.ch-won-title')?.textContent !== title ||
          !popup()?.textContent?.includes(message) ||
          popup()?.querySelector('.ch-won-item')
        )
          throw new Error('Wrong result ' + popup()?.textContent);
        await lab.step(6);
        shots.push(await lab.screen('four-' + title.toLowerCase()));
        click('.ch-won-ok');
        await lab.step(4);
        if (popup() || !G.player.sitting.sat || fourMatch() !== t) throw new Error('Result failed to dismiss in place');
        lines.push(title + ' · dismissed while seated');
      };
      // The legal mate from four.test.ts, through the host's ordinary move and frame path.
      const mate = (side: number, target: number) => {
        g.board.fill(null);
        for (let i = 0; i < 4; i++) if (!g.out.has(i)) g.board[home(i, 4, 0)] = { side: i, kind: 'k' };
        g.board[home(target, 4, 2)] = { side, kind: 'r' };
        const from = home(target, 2, 1), to = home(target, 4, 1);
        g.board[from] = { side, kind: 'q' };
        return { from, to };
      };
      const play = sfx.chessOut;
      let cues = 0;
      try {
        sfx.chessOut = () => {
          cues++;
          play();
        };
        const first = mate(0, 1);
        moveFour(first.from, first.to);
        if (g.teams) {
          await checkResult('Victory', 'Ruby and Emerald');
        } else {
          await lab.step(70);
          const out = document.querySelector('#chess .ch-seat.ch-out');
          if (popup() || !g.out.has(1) || out?.querySelector('.ch-army')?.textContent !== 'Sapphire' ||
              out.querySelector('.ch-badge')?.textContent !== 'Out' || out.classList.contains('ch-active') ||
              out.querySelector('path')?.getAttribute('fill') !== '#989592') throw new Error('Missing grey Out seat');
          shots.push(await lab.screen('four-out'));
          // Rotate the same ending to script two legal Wisp finishes. Watch from the eliminated seat.
          g.turn = 3;
          const choose = g.choose;
          try {
            const second = mate(3, 0);
            g.choose = () => second;
            await lab.until(() => g.out.has(0), 30, 'Silver did not mate Ruby');
            await checkResult('Eliminated', 'Ruby is out');
            const last = mate(2, 3);
            g.choose = () => last;
            await lab.until(() => g.over, 90, 'Emerald did not finish the match');
            await checkResult('Defeat', 'Emerald');
          } finally { g.choose = choose; }
        }
        if (cues !== (g.teams ? 1 : 3)) throw new Error('Elimination cue count ' + cues);
      } finally { sfx.chessOut = play; }
      const chair = G.player.sitting.seat;
      click('.ch-close');
      await lab.step(70);
      if (!G.player.sitting.sat || G.player.sitting.seat !== chair) problems.push('Lost chair in ' + room);
      if (fourMatch() || !chessTable()?.board.visible) problems.push('Duel set did not return');
      if (!document.querySelector('#chess:not(.hidden) .ch-modes:not(.hidden)'))
        problems.push('Leave skipped mode selection');
      if (room === 'home') break;
      click('[data-mode="four"]');
      await lab.step(4);
      click('.ch-x');
      if (!board.visible || tray()) problems.push('Closing the picker kept the cross');
      await lab.until(() => !G.player.sitting.under, 1200, 'Could not stand after closing picker');
      await goOut(lab);
    }
  },
  pictures: async () => shots,
  check: () => ({ lines, problems }),
  canary: caught(wall, preview),
  async close(lab) {
    click('.ch-x');
    await lab.step(70);
    writeHome();
    await goOut(lab);
  },
};
export default STATE;
