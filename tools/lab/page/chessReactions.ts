// Play the six buttons at every chessboard. GPU readback can take longer than
// a syllable, so queue the game's cues on the same clock that poses the hero.
import { playInto } from '../../../src/core/audio';
import { showPanels } from '../../../src/core/renderer';
import { CHEERS, CLAPS, GREETINGS, HUMS, NODS, SHAKES, emoteSounds } from '../../../src/core/sounds/emotes';
import { emoteOf } from '../../../src/data/emotes';
import { PLAYERS, type Venue } from '../../../src/chess/villagers';
import { toGroup } from '../../../src/entities/models/head';
import { emotePlaying } from '../../../src/game/emotes';
import { villageObject } from '../../../src/game/village';
import { useOf } from '../../../src/game/villageUses';
import { chessMatch } from '../../../src/net/chessMatch';
import { G } from '../../../src/state';
import { visiting } from '../../../src/world/chessVisit';
import { filmFrame } from './decorShots';
import { goInto, goOut, standAt } from './decorStand';
import { emoteLips } from './emoteLips';
import type { Lab } from './lab';
import { Quat, Vec3 } from './sceneApi';
import { watchSeatWalk } from './seatWalk';
import { base64Of } from './sound';
import { peakOf, wavBytes } from './soundMeasure';

const FPS = 30, RATE = 48000;
const clips = { wave: GREETINGS, cheer: CHEERS, clap: CLAPS, think: HUMS, nod: NODS, shake: SHAKES };
const button = (selector: string) => document.querySelector<HTMLButtonElement>('#chess ' + selector)!;
type Cue = { tick: number; play: () => void; gesture?: keyof typeof clips };

async function mix(cues: Cue[], frames: number) {
  const ctx = new OfflineAudioContext(2, frames * RATE / FPS, RATE);
  const restore = playInto(ctx);
  try {
    for (const { tick, play } of cues) void ctx.suspend(tick / 60).then(() => {
      play();
      return ctx.resume();
    });
    const audio = await ctx.startRendering();
    const channels = [audio.getChannelData(0), audio.getChannelData(1)];
    for (const { tick, gesture } of cues) {
      if (!gesture) continue;
      // Sample vocals after the sleeve rustle and claps before the next strike.
      const at = tick / 60 + (gesture === 'clap' ? 0 : .17);
      const { peak, broken } = peakOf(channels.map(c => c.subarray(at * RATE, (at + .22) * RATE)));
      if (broken || peak < .001) throw Error(gesture + ' produced no usable audio at ' + at + ' s');
    }
    return channels;
  } finally {
    restore();
  }
}

const boards = {
  tavern: 'bertram',
  merchant: 'odo',
  library: 'hollis',
  home: 'wisp',
  castleKeep: 'wisp',
} as const satisfies Record<Venue, string>;
type Options = { film: boolean; canary: boolean; venue?: Venue };
/** how long a castle room may take to open, by the browser's clock (ms): it's built on the browser's time, and
 *  counted as 3000 frames it ran out on a lent PC busy with other jobs */
const OPENS_WITHIN = 60_000;

/** He walks into `room`, sits down at its board and a game with whoever plays there begins. */
/** The hero gone into `room` and stood at its board, its villager (or a wisp) asked to play. */
export async function askOpponent(lab: Lab, room: Venue): Promise<void> {
  if (room === 'castleKeep') {
    const { enterRoom } = await import('../../../src/game/rooms');
    const { untilInRealTime } = await import('./villageWaits');
    for (const venue of ['castle', 'castleKeep'] as const) {
      enterRoom(venue);
      const until = window.__labClock.realNow() + OPENS_WITHIN;
      await untilInRealTime(lab, () => G.arena.room === venue || window.__labClock.realNow() > until, Infinity);
      if (G.arena.room !== venue) throw Error(`Cannot enter ${venue} within ${OPENS_WITHIN / 1000} s`);
      await lab.step(18);
    }
  } else await goInto(lab, room);
  const board = villageObject(room === 'tavern' ? 'chessTable' : room + 'Chess')!;
  await standAt(lab, ...board.stand, Math.PI, 'top', board.floor);
  useOf('chess').use(board);
  await lab.step(42);
  const foe = boards[room];
  if (foe === 'wisp') button('.ch-ghost-play').click();
  else {
    const card = button('.ch-card');
    if (!card.textContent?.includes(PLAYERS[foe].name)) throw Error('Wrong opponent in ' + room);
    card.click();
    if (visiting()?.id !== foe) throw Error(foe + ' did not accept the invitation');
  }
}

/** `askOpponent`, then the two of them sat with their match on. */
export async function sitWithOpponent(lab: Lab, room: Venue): Promise<void> {
  await askOpponent(lab, room);
  const foe = boards[room];
  const walk = watchSeatWalk();
  await lab.until(() => {
    walk.look();
    if (foe !== 'wisp' && (!visiting() || visiting()?.returning || !G.player.sitting.guided))
      throw Error(foe + ' lost the invitation at ' + JSON.stringify(G.player.pos) + ', elapsed ' + visiting()?.elapsed);
    return chessMatch()?.phase === 'playing' && G.player.sitting.sat;
  }, 2400, 'No match in ' + room).catch(e => {
    const { x, y, z } = G.player.pos;
    throw Error(e.message + ' at ' + [x, y, z].join(', ') + ' phase ' + chessMatch()?.phase +
      ' guided ' + G.player.sitting.guided + ' seat height ' + G.player.sitting.seat?.floor + '; ' + walk.said());
  });
  const match = chessMatch()!;
  if (match.venue !== room || (foe === 'wisp' ? !match.practice : match.visitor?.id !== foe || !visiting()?.seated))
    throw Error('Wrong match in ' + room);
}

/** Exercise the reaction controls at the selected board. */
export async function reactionsAtBoard(lab: Lab, options: Options) {
  const venues = options.venue ? [options.venue] : Object.keys(boards) as Venue[];
  const lines: string[] = [], problems: string[] = [];
  let film;
  for (const [index, room] of venues.entries()) {
    const record = options.film && index === 0;
    const result = await playAtBoard(lab, room, index, record, options.canary);
    lines.push(room + ' • ' + boards[room], ...result.readings);
    problems.push(...result.problems.map(p => room + ' ' + p));
    if (result.film) film = result.film;
  }
  return { text: lines.join('\n'), problems, film };
}

async function playAtBoard(lab: Lab, room: Venue, index: number, record: boolean, canary: boolean) {
  const sounds = { ...emoteSounds }, drawing = lab.drawing;
  const cues: Cue[] = [], frames: string[] = [], readings: string[] = [], problems: string[] = [];
  await sitWithOpponent(lab, room);
  try {
    await lab.step(30);
    button('[data-view="room"]').click();
    await lab.step(140);
    if (!button('[data-view="room"]').classList.contains('on')) throw Error('Missing Room view');
    const { head, root } = G.player.model.joints!;
    const measure = emoteLips(G.player.model);
    const at = head.localToWorld(toGroup(0, 70, 65));
    const from = new Vec3(.09, -.06, 1).applyQuaternion(root.getWorldQuaternion(new Quat()));
    lab.drawing = false;
    showPanels(false);
    let tick = 0;
    for (const id of Object.keys(clips) as (keyof typeof clips)[]) {
      await Promise.all(clips[id].map(clip => clip.want()));
      if (clips[id].some(clip => !clip.buffer)) throw Error('Missing audio for ' + id);
      const heard: number[] = [], start = tick;
      emoteSounds.cloth = (...args) => { cues.push({ tick, play: () => sounds.cloth(...args) }); };
      emoteSounds[id] = (near, take) => {
        if (canary && id === 'clap' && take === 2) return;
        if (id === 'clap' && Math.abs((tick - start) / 60 - (.54 + .4 * (take ?? 0))) > 1 / 60)
          problems.push('Clap missed palm contact at frame ' + (tick - start));
        heard.push(take ?? -1);
        cues.push({ tick, gesture: id, play: () => sounds[id](near, take) });
      };
      button('.ch-react').click();
      button('[data-emote="' + id + '"]').click();
      if (emotePlaying() !== id) throw Error('Picker missed ' + id);
      const raised = id === 'cheer' || id === 'wave';
      const aim = { at: at.clone(), from, distance: raised ? 1.49 : id === 'clap' ? 1.18 : .73, fov: 39 };
      if (id === 'clap') aim.at.y -= .09;
      if (id === 'wave') aim.at.x -= .12 * from.z;
      let moving = 0, gap = 0;
      const length = Math.ceil((emoteOf(id)!.lasts! + .55) * FPS);
      for (let frame = 0; frame < length; frame++) {
        if (record) frames.push(filmFrame(lab, aim, true));
        await lab.step(60 / FPS, () => {
          tick++;
          return {};
        });
        const lips = measure();
        if (lips.moved > .1 || lips.open > .05) moving++;
        gap = Math.max(gap, lips.open);
        if (frame % FPS === 0) await window.__labClock.realFrame();
      }
      const opens = id === 'wave' || id === 'cheer';
      if ((id !== 'clap' && moving < 5) || (opens ? gap < .3 : gap > .05) || !measure().restored)
        problems.push(id + ' lips did not move or settle as expected');
      const expected = id === 'clap' ? '0,1,2,3,4,5,6' : String(index % clips[id].length);
      const missing = heard.join() !== expected;
      if (id === 'clap' && canary) {
        if (!missing || heard.join() !== '0,1,3,4,5,6') problems.push('Missed a dropped clap');
      } else if (missing) problems.push(id + ' played ' + heard.join() + ', expected ' + expected);
      readings.push(id + ': ' + heard.length + (heard.length === 1 ? ' cue, ' : ' cues, ') +
        moving + ' moving frames, ' + gap.toFixed(1) + ' mm gap');
    }
    const channels = await mix(cues, tick * FPS / 60);
    const film = record && { frames, fps: FPS, wav: base64Of(wavBytes(channels, RATE)) };
    return { readings, problems, film };
  } finally {
    Object.assign(emoteSounds, sounds);
    showPanels(true);
    lab.drawing = drawing;
    button('.ch-b2').click();
    button('.ch-b2').click();
    button('.ch-close').click();
    button('.ch-x').click(); // Leave the opponent picker as well as the finished game.
    await lab.until(() => !chessMatch() && !G.player.sitting.under && !visiting(), 2200, 'Still playing in ' + room);
    await goOut(lab);
    if (room === 'castleKeep') await goOut(lab);
  }
}
