// Compare the actual per-recipient payloads. Play practice through the tavern's buttons on the lab clock.
import { aleBoost } from '../../../src/game/aleBoost';
import { emotePlaying } from '../../../src/game/emotes';
import { loadCardSounds, watchSounds } from '../../../src/core/sounds/wordwatch';
import { CHEERS, CLAPS, GREETINGS, HUMS, NODS, SHAKES, emoteSounds } from '../../../src/core/sounds/emotes';
import { frameRect, stageCamera } from '../../../src/core/renderer';
import { minimapDrawn } from '../../../src/ui/minimapColumn';
import { closeCoopRoom, openCoopRoom } from './uiCoopRoom';
import { guests } from '../../../src/game/home';
import { closeHomestead } from '../../../src/ui/screens/homestead/homestead';
import { type Mesh, Quat, Vec3 } from './sceneApi.ts';
import { emoteLips } from './emoteLips';
import { toGroup } from '../../../src/entities/models/head';
import { shot as roomShot } from './decorShots';
import { segmentDistance } from './geometry';
import { HOME_WORDWATCH } from '../../../src/data/houses/home';
import { G } from '../../../src/state';
import { putAway, setTraceConsent, traceConsent } from '../../../src/perf/consent';
import { FAMILIES } from '../../../src/data/wordwatch';
import { TABLES } from '../../../src/data/tavern';
import { handCapsules, type HandJoints } from '../../../src/entities/models/hands';
import { actor, deal, play, view } from '../../../src/ui/screens/wordwatch/rules';
import { approach, cells, part, sitDown } from './uiStates/wordwatch';
import { drawnCanvas } from './pixels';
import { boxOf, middleOf, type Lab, type Pictured, type Report } from './lab';
import { SCREENS } from './decorMenuText';
import { builtRoom } from './roomFrame';
import { goInto, standAt } from './decorStand';
import { pauseAtTable } from './tablePause';
import { writeHome } from '../../../src/game/rooms';
import { villageObject } from '../../../src/game/village';
import { SEAT, seatSpot } from '../../../src/world/seats';
import {
  fillStools,
  homeSetKept,
  selectWatch,
  tableSeat,
  watchRoom,
  watchTable,
} from '../../../src/world/wordwatchSeats';

async function layouts(lab: Lab, problems: string[], moments: Pictured[], canary: boolean): Promise<void> {
  const was = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  const sizes = [
    ...SCREENS.map(s => s.screen),
    { width: 384, height: 832, ratio: 3 },
    { width: 360, height: 740, ratio: 3 },
  ];
  await lab.reduceMotion(true);
  for (const size of sizes) {
    await lab.showOn(size);
    await lab.step(6);
    const name = size.width + 'x' + size.height;
    const top = boxOf(part('top')), bottom = boxOf(part('bottom'));
    // Measure the rendered slot against the kit's actual hit box, independently of the camera fit.
    let worst = 0;
    for (const [index, card] of cells().entries()) {
      const b = boxOf(card);
      if (b.left < -1 || b.right > innerWidth + 1 || b.top < top.bottom - 1 || b.bottom > bottom.top + 1
          || b.width < 35 || b.height < 35) problems.push(name + ' card out of reach');
      const paper = builtRoom(watchRoom()).group.getObjectByName('Wordwatch card ' + index)!;
      const at = paper.getWorldPosition(new Vec3()).project(G.camera);
      const dx = (at.x + 1) * innerWidth / 2 - (b.left + b.width / 2);
      const dy = (1 - at.y) * innerHeight / 2 - (b.top + b.height / 2);
      worst = Math.max(worst, Math.hypot(dx, dy));
      if (canary && index === 0 && Math.hypot(dx + b.width / 2, dy) <= 3)
        problems.push(name + ' missed a half-card offset');
    }
    if (!(worst <= 3)) problems.push(name + ' card centres off by ' + worst.toFixed(1) + ' px');
    const board = boxOf(part('grid'));
    if (size.width === 1280 || size.width === 1920) {
      if (board.width < .88 * size.width) problems.push(name + ' board leaves too much space at the sides');
      const sun = boxOf(part('sun-team')), moon = boxOf(part('moon-team')), prompt = boxOf(part('console'));
      if (!sun.width || !moon.width || sun.top < board.bottom || moon.top < board.bottom ||
          sun.right > prompt.left + 1 || moon.left < prompt.right - 1)
        problems.push(name + ' team banners missing or overlapping the board or prompt');
    }
    if (size.width === 384 || size.width === 844) {
      await lab.tap(middleOf(part('react')));
      await lab.step(12);
      if (part('cover').classList.contains('hidden')) problems.push(name + ' reactions did not open on tap');
      const paper = boxOf(part('paper'));
      for (const option of part('gestures').querySelectorAll<HTMLButtonElement>('.table-emote')) {
        const b = boxOf(option);
        if (b.width < 44 || b.height < 44 || b.left < paper.left - 1 || b.right > paper.right + 1 ||
            b.top < paper.top - 1 || b.bottom > paper.bottom + 1) problems.push(name + ' gesture out of reach');
      }
      moments.push(await lab.screen('reactions-' + name));
      part('back').click();
      await lab.step(4);
      await lab.tap(middleOf(part('rules')));
      await lab.step(8);
      if (part('cover').classList.contains('hidden')) problems.push(name + ' rules did not open on tap');
      moments.push(await lab.screen('rules-' + name));
      part('back').click();
      await lab.step(4);
      moments.push(await lab.screen('table-' + name));
    }
  }
  await lab.showOn(was);
  // Finish the Wisp's deal through the same buttons a player uses.
  for (let n = 0; n < 6 && part('go-label').textContent === 'End turn'; n++) {
    const clue = part('turn').textContent!.split('·')[1]?.split('×')[0].trim().toLowerCase();
    const words = FAMILIES.find(f => f[0].toLowerCase() === clue);
    if (!words) throw Error('Missing Wisp clue');
    for (const card of cells().filter(c => words.includes(c.ariaLabel!))) {
      await lab.clickOn(card);
      await lab.step(8);
    }
    if (part('go-label').textContent === 'End turn') {
      await lab.clickOn(part('go'));
      await lab.step(8);
    }
  }
  await lab.step(24);
  if (part('cover').classList.contains('hidden') || part('finale').classList.contains('hidden') ||
      part('outcome').textContent !== 'Sun wins' || !part('reason').textContent?.includes('final Sun'))
    throw Error('Missing victory popup after the eighth seal: ' + part('turn').textContent);
  for (const size of [was, { width: 360, height: 740, ratio: 1 }, { width: 640, height: 360, ratio: 1 }]) {
    await lab.showOn(size);
    await lab.step(12);
    for (const id of ['finale', 'review', 'rematch']) {
      const b = boxOf(part(id));
      if (!b.width || b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1)
        problems.push(size.width + ' victory ' + id + ' out of reach');
    }
    moments.push(await lab.screenNow('Victory-' + size.width));
  }
  await lab.showOn(was);
  await lab.step(6);
  await lab.clickOn(part('review'));
  await lab.step(6);
  if (!part('cover').classList.contains('hidden')) problems.push('Could not review the board');
}

function checkDeals(canary: boolean, problems: string[]): void {
  for (const size of [2, 3, 4, 5, 6, 7, 8]) {
    const seats = ['Ash', 'Oak', 'Pine', 'Yew', 'Maple', 'Elm', 'Birch', 'Fir']
      .slice(0, size)
      .map(name => ({ id: name, name }));
    const d = deal(seats);
    if (new Set(d.cards.map(c => c.word)).size !== 25) problems.push('Duplicate word');
    for (const [i, seat] of seats.entries()) {
      const sent = JSON.parse(JSON.stringify(view(d, seat.id))) as ReturnType<typeof view>;
      if (i === 0 || size >= 4 && i % 2 === 0) {
        if (sent.cards.some(c => !c.seal)) problems.push('Missing keeper seal');
      } else {
        if (canary) sent.cards[0].seal = 'sun';
        const leaked = sent.cards.some(c => 'seal' in c) || 'pairs' in sent;
        if (leaked !== canary) problems.push(canary ? 'Leak canary missed' : 'Key reached reader');
      }
    }
    const clue = { kind: 'clue', word: 'Sunward', count: 2 } as const;
    const pick = (index: number) => ({ kind: 'pick', index } as const);
    const fog = d.cards.findIndex(c => c.seal === 'fog');
    if (play(d, 'Oak', 0, clue) || !play(d, 'Ash', 0, clue) || play(d, 'Ash', 1, pick(fog))
        || play(d, 'Oak', 0, pick(fog)) || !play(d, 'Oak', 1, pick(fog))) problems.push('Out-of-turn action');
    const next = size >= 4 ? 'Pine' : 'Ash';
    if (!play(d, next, 2, clue) || actor(d) !== Math.min(size, 4) - 1) problems.push('Wrong second seat');
    if (view(d, 'Oak').cards.filter(c => c.seal).length !== 1) problems.push('Wrong reveal count');
  }
}

// Count the visible quads in the merged print, independently of the live
// deal. A forgotten set of backs under the deal must fail this check too.
function checkTable(playing: boolean, problems: string[], when: string, canary = false): void {
  const room = builtRoom(watchRoom()).group;
  const furniture = watchRoom() === 'home' ? homeSetKept().backs : undefined;
  let backs = 0, faces = 0;
  const visible = () => {
    backs = faces = 0;
    room.traverseVisible(node => {
      // The home set batches two base slabs and three boxes per card.
      if (node === furniture) {
        let boxes = 0;
        node.traverseVisible(part => {
          const mesh = part as Mesh;
          if (mesh.isMesh) boxes += mesh.geometry.index!.count / 36;
        });
        backs += (boxes - 2) / 3;
      }
      if (node.name === 'Wordwatch backs') backs += (node as Mesh).geometry.index!.count / 6;
      if (node.name.startsWith('Wordwatch card ')) faces++;
    });
    return playing ? faces === 25 && !backs : backs === 25 && !faces;
  };
  if (!visible()) {
    problems.push(`${when}: ${playing ? 'wrong live Wordwatch cards' : 'expected 25 face-down cards only'}, `
      + `${backs} backs and ${faces} faces shown`);
  }
  if (canary) {
    const mesh = furniture ?? room.getObjectByName('Wordwatch backs')!;
    mesh.visible = false;
    if (visible()) problems.push('Missed the empty table canary');
    mesh.visible = true;
  }
}

/** Play the practice deal and compare what each recipient receives. */
export async function watch(
  lab: Lab,
  options: { service: boolean; late?: number; film: boolean; canary: boolean }
): Promise<Report> {
  const problems: string[] = [],
    moments: Pictured[] = [];
  checkDeals(options.canary, problems);
  const home = G.arena.room === 'home';
  if (!home) {
    await lab.abandonRun();
    await approach(lab);
  }
  await lab.reduceMotion(false);
  const canvas = document.createElement('canvas');
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const drawing = lab.drawing;
  let checkSlot: (() => void) | undefined;
  const reaches: string[] = [];
  async function take(frames: number, name?: string): Promise<void> {
    if (!options.film) {
      await lab.step(frames * 3, undefined, checkSlot);
      if (name) moments.push(await lab.screenNow(name));
      return;
    }
    for (let i = 0; i < frames; i++) {
      lab.drawing = false;
      await lab.step(2, undefined, checkSlot);
      lab.drawing = true;
      await lab.step(1, undefined, checkSlot);
      const { left, top, width, height } = frameRect();
      ctx.drawImage(drawnCanvas(), left, top, width, height, 0, 0, canvas.width, canvas.height);
      const png = canvas.toDataURL('image/png');
      moments.push({
        label: (options.service ? 'service-' : 'wordwatch-') + moments.length,
        notes: [],
        tiles: [{ view: 'screen', png, width: canvas.width, height: canvas.height }],
      });
      if (moments.length % 20 === 0) await window.__labClock.realFrame();
    }
  }
  // A slow boot can put the report prompt over the toolbar mid-game, stealing the phone taps.
  // Reuse the tavern camera angles at the table's actual placed position.
  const shot: typeof roomShot = (lab, label, notes, aims, showHero) => {
    if (home) for (const aim of Object.values(aims)) {
      aim.at.x = watchTable().x;
      aim.at.z = watchTable().z;
    }
    return roomShot(lab, label, notes, aims, showHero);
  };
  const reports = traceConsent();
  const sounds = { ...emoteSounds };
  const original = { ...watchSounds }, cues: string[] = [];
  const cheers: number[] = [], strikes: number[] = [], waves: number[] = [];
  const hums: number[] = [], nods: number[] = [], shakes: number[] = [];
  try {
    watchSounds.hover = () => {
      cues.push('hover');
      return original.hover();
    };
    watchSounds.pick = () => {
      cues.push('pick');
      return original.pick();
    };
    watchSounds.reveal = (correct, crow) => {
      cues.push(crow ? 'crow' : correct ? 'right' : 'wrong');
      return original.reveal(correct, crow);
    };
    emoteSounds.clap = (near, strike) => {
      strikes.push(strike ?? -1);
      return sounds.clap(near, strike);
    };
    emoteSounds.cheer = (near, take) => {
      cheers.push(take ?? -1);
      return sounds.cheer(near, take);
    };
    emoteSounds.nod = (near, take) => {
      nods.push(take ?? -1);
      return sounds.nod(near, take);
    };
    emoteSounds.shake = (near, take) => {
      shakes.push(take ?? -1);
      return sounds.shake(near, take);
    };
    emoteSounds.think = (near, take) => {
      hums.push(take ?? -1);
      return sounds.think(near, take);
    };
    emoteSounds.wave = (near, take) => {
      waves.push(take ?? -1);
      // Play the first greeting normally. Muted replays use the deterministic gesture clock
      // for the close-ups, since real Web Audio can advance several frames during a readback.
      if (waves.length === 1) return sounds.wave(near, take);
    };
    setTraceConsent('off');
    putAway();
    if (!options.service) {
      await take(16);
      checkTable(false, problems, 'before the deal', options.canary);
      if (!options.film) moments.push(shot(lab, 'wordwatch-idle', [], {
        room: { at: new Vec3(-3.2, .67, -1.6), from: new Vec3(1, .82, .58), distance: 1.94, fov: 48 },
        overhead: { at: new Vec3(-3.2, .76, -1.6), from: new Vec3(0, 1, .01), distance: 1.35, fov: 46 },
      }));
      if (home && !options.film) moments.push(chairShot(lab, false));
    }
    sitDown();
    await take(options.service ? 28 : 55, 'deal');
    if (home && !options.film) moments.push(chairShot(lab, true));
    if (!await loadCardSounds()) problems.push('Wordwatch card recordings did not decode');
    if (cues.some(c => c !== 'hover')) problems.push('Card cue before a pick');
    checkTable(true, problems, 'dealt');
    if (options.service) {
      const keep = builtRoom('tavern').tavern?.()!;
      const here = () => keep.cupState();
      // What he was at and from when, so a slow order says where its time went.
      const steps: { at: number; what: string }[] = [];
      const noteStep = () => {
        const { job, step } = keep.doing(), what = job + ' ' + step;
        if (steps.at(-1)?.what !== what) steps.push({ at: window.__labClock.t, what });
      };
      const waitFor = async (test: () => boolean, limit: number, why: string) => {
        for (let i = 0; i < limit; i++) {
          noteStep();
          if (test()) return;
          if (options.film && (here() === 'Returning' || here() === 'Drinking' ||
              ['deliver', 'collect'].includes(keep.doing().step) ||
              here() === 'Coming' || (keep.doing().walking && here() === 'Empty' && keep.doing().wayLeft < 1.8))) {
            await take(1);
            i += 2;
          } else await lab.step(1, undefined, checkSlot);
        }
        const d = keep.doing();
        throw Error(why + ' · ' + here() + ' · ' + d.job + '/' + d.step + ' · ' + d.where);
      };
      await waitFor(() => G.player.sitting.sat, 480, 'Never seated');
      await lab.clickOn(part('drinks'));
      await take(19, 'menu');
      // (at another moment of his day he comes from another task, and by another way)
      if (options.late) await lab.step(options.late, undefined, checkSlot);
      const orderedAt = window.__labClock.t;
      await lab.clickOn(part('orders').children[1] as HTMLElement);
      await take(6);
      if (!here()) throw Error('Missing order');
      await lab.clickOn(part('look'));
      const keeper = builtRoom('tavern').keeper!()!;
      const { chest, handL, elbowL } = keeper.joints;
      const previous = [new Vec3(), new Vec3()], local = new Vec3();
      const { x, z, top, r } = TABLES.partyTable;
      const center = builtRoom('tavern').group.localToWorld(new Vec3(x, top, z));
      const guest = G.player.model.joints!, server = keeper.joints;
      function handsAtTable(label: string) {
        if (options.film) return;
        const forward = new Vec3(Math.sin(G.player.facing), 0, Math.cos(G.player.facing));
        const at = center.clone().addScaledVector(forward, -.69);
        at.y += .17;
        moments.push(shot(lab, label, [], {
          front: { at, from: forward.clone().setY(.46), distance: 1.58, fov: 49 },
          above: { at, from: forward.clone().setY(3), distance: 1.58, fov: 49 },
        }, true));
      }
      // Check the full walk, including the turn away with the empty. Hands alone miss
      // a sleeve through a guest's shoulder or a knee through the edge of the table.
      const bodies = [
        ['chest', .16], ['shoulderL', .085], ['shoulderR', .085], ['head', .13], ['kneeL', .085], ['kneeR', .085],
      ] as const;
      const places = bodies.map(() => new Vec3());
      const hands = G.player.model.hands!;
      // A serving arm can cross the resting forearm without either elbow touching a shoulder.
      // Include the whole sleeve and the open hand on both sides of the table.
      const arms = (j: typeof guest, left: HandJoints, right: HandJoints) => {
        const limbs = [left, right].flatMap((hand, i) => {
          const shoulder = i ? j.shoulderR : j.shoulderL, elbow = i ? j.elbowR : j.elbowL;
          const wrist = i ? j.handR : j.handL;
          return [
            { from: shoulder, to: elbow, radius: j.P.upperR, name: i ? 'right upper arm' : 'left upper arm' },
            { from: elbow, to: wrist, radius: j.P.foreR, name: i ? 'right forearm' : 'left forearm' },
            { from: wrist, to: hand.f[1].j[2], radius: .048, name: i ? 'right hand' : 'left hand' },
          ];
        }).map(limb => ({ ...limb, a: new Vec3(), b: new Vec3() }));
        return () => {
          for (const limb of limbs) {
            limb.from.getWorldPosition(limb.a);
            limb.to.getWorldPosition(limb.b);
          }
          return limbs;
        };
      };
      const guestArms = arms(guest, hands.L, hands.R),
        keeperArms = arms(server, keeper.handBones[0], keeper.handBones[1]);
      const joints = [
        ['chest', .17], ['hips', .17], ['kneeL', .09], ['kneeR', .09], ['elbowL', .065], ['elbowR', .065],
        ['handL', .065], ['handR', .065], ['shoulderL', .065], ['shoulderR', .065],
      ] as const;
      const hereAt = new Vec3();
      let nearest = '', nearestTable = '';
      let playerGap = Infinity, tableGap = Infinity, nearFrames = 0, collecting = 0;
      const clearanceOfBody = () => {
        if (chest.getWorldPosition(hereAt).distanceToSquared(center) > 4) return;
        nearFrames++;
        if (keep.doing().step === 'collect' && here() === 'Empty') collecting++;
        bodies.forEach(([name], i) => guest[name].getWorldPosition(places[i]));
        const resting = guestArms();
        for (const arm of keeperArms()) {
          for (const other of resting) {
            const gap = segmentDistance(arm.a, arm.b, other.a, other.b) - arm.radius - other.radius;
            if (gap < playerGap) {
              playerGap = gap;
              nearest = keep.doing().step + ' ' + (here() ?? 'cleared') + ' ' + arm.name + ' to ' + other.name;
            }
          }
        }
        joints.forEach(([name, radius]) => {
          server[name].getWorldPosition(hereAt);
          const past = Math.hypot(hereAt.x - center.x, hereAt.z - center.z) - r, over = hereAt.y - center.y;
          // (the true way to its board: under its rim, the larger of out and down alone called a knee 88 mm off 81)
          const down = Math.abs(over + .04) - .04;
          const gap = Math.hypot(Math.max(past, 0), Math.max(down, 0)) + Math.min(Math.max(past, down), 0) - radius;
          if (gap < tableGap) {
            tableGap = gap;
            const root = keeper.root.position;
            nearestTable = keep.doing().step + ' ' + (here() ?? 'cleared') + ' ' + name + ' ' + Math.round(past * 1000)
              + ' mm past its rim, ' + Math.round(over * 1000) + ' over its top, he at ' + root.x.toFixed(2) + ', '
              + root.z.toFixed(2) + ' facing ' + keeper.root.rotation.y.toFixed(2);
          }
          places.forEach((p, k) => {
            const gap = p.distanceTo(hereAt) - radius - bodies[k][1];
            if (gap < playerGap) {
              playerGap = gap;
              nearest = keep.doing().step + ' ' + (here() ?? 'cleared') + ' ' + name + ' to ' + bodies[k][0];
            }
          });
        });
      };
      let walking = 0, stride = 0, wrist = 0, elbow = 0;
      checkSlot = () => {
        clearanceOfBody();
        if (here() !== 'Coming' || !keep.doing().walking) {
          stride = 0;
          return;
        }
        for (const [i, joint] of [handL, elbowL].entries()) {
          chest.worldToLocal(joint.getWorldPosition(local));
          if (stride) {
            const step = local.distanceTo(previous[i]);
            if (i) elbow = Math.max(elbow, step);
            else wrist = Math.max(wrist, step);
          }
          previous[i].copy(local);
        }
        stride++;
        walking++;
      };
      await take(30, 'room');
      handsAtTable('resting');
      await waitFor(() => keep.doing().step === 'deliver', 3600, 'No delivery');
      // Starting the walk at the tap before settling the mug hit the rig's
      // 20 mm wrist limit. A steady carry peaked at 8 mm per frame at 60 Hz.
      if (walking < 60 || wrist > .015 || elbow > .015) problems.push('Check carrying arm over ' + walking + ' frames');
      const mug = keep.mugs.mugs.find(m => m.place.at === 'keeper' && m.brew === 'cider');
      if (!mug || mug.full < .95) throw Error('Bertram reached the table without the cider');
      const id = mug.id, facing = G.player.facing;
      const samples = [hands.L, hands.R, ...keeper.handBones].map(h => handCapsules(h));
      const a = new Vec3(), b = new Vec3(), point = new Vec3(), scale = new Vec3(), lowest = new Vec3();
      const clearance = new Map<string, number>();
      const closestHand = new Map<string, string>();
      let labelled = '', since = 0;
      // Read palm edges and finger joints against the top and the curved rim, even
      // between pictures. The mug alone stays above the table when a hand clips.
      const measure = () => {
        const label = here() ?? 'cleared';
        since = label === labelled ? since + 1 : 0;
        labelled = label;
        for (const [i, parts] of samples.entries()) {
          const key = i < 2 ? label + (i ? ' R' : ' L') : 'Bertram ' + (i === 2 ? 'L' : 'R');
          let min = clearance.get(key) ?? Infinity;
          for (const [[ja, pa], [jb, pb], radius] of parts) {
            ja.localToWorld(a.copy(pa));
            jb.localToWorld(b.copy(pb));
            const radiusM = radius * ja.getWorldScale(scale).x;
            for (let u = 0; u <= 1; u += .5) {
              point.lerpVectors(a, b, u).sub(center);
              const edge = Math.hypot(point.x, point.z) - r;
              const off = Math.max(edge, point.y) - radiusM;
              if (off >= min) continue;
              min = off;
              lowest.copy(point);
            }
          }
          if (i >= 2 && min < (clearance.get(key) ?? Infinity)) {
            const at = keep.keeper()!.root.position,
              turned = keep.keeper()!.root.rotation.y;
            closestHand.set(
              key,
              `${keep.doing().step} ${label}, he at ${at.x.toFixed(2)}, ${at.z.toFixed(2)} facing ` +
              `${turned.toFixed(2)}, ` +
                `his hand ${lowest.x.toFixed(2)}, ${lowest.y.toFixed(2)}, ${
                  lowest.z.toFixed(2)
                } off the table's middle, ` +
                `${keep.body()[i === 2 ? 'left' : 'right'] ? 'at work' : 'hanging free'}`
            );
          }
          if (i < 2 && min < (clearance.get(key) ?? Infinity)) {
            const { casting: cast, sitting, cls } = G.player;
            closestHand.set(
              key,
              `${since} frames in, the ${cls.id}'s, ${lowest.x.toFixed(2)}, ${lowest.y.toFixed(2)}, ` +
              `${lowest.z.toFixed(2)} off ` +
                `the table's middle, ${
                  cast
                    ? `${cast.skill.def.name} at ${cast.t.toFixed(2)} of ${cast.dur.toFixed(2)} s`
                    : 'casting nothing'
                }, ` +
                (sitting.sat ? 'sat' : 'not sat')
            );
          }
          clearance.set(key, min);
        }
      };
      let last = keep.mugAt(id), worst = 0, phase = '', at = '', lowering = 0, delivery = 0;
      checkSlot = () => {
        clearanceOfBody();
        measure();
        if (keep.doing().step === 'deliver') {
          delivery++;
          if (here() === 'Coming') lowering++;
        }
        if (Math.cos(G.player.facing - facing) < .99 && !problems.includes('Turned away from table'))
          problems.push('Turned away from table');
        const next = keep.mugAt(id);
        const gap = last.distanceTo(next);
        if (gap > worst) {
          worst = gap;
          at = phase + ' to ' + here();
        }
        last = next;
        phase = here() ?? 'cleared';
      };
      await take(7, 'delivery');
      await waitFor(() => here() === 'Served', 270, 'No mug placed');
      const servedAt = window.__labClock.t, seconds = (servedAt - orderedAt) / 1000;
      const spent = steps.map(({ at: from, what }, i) => {
        const until = steps[i + 1]?.at ?? servedAt;
        return until > orderedAt ? what + ' ' + ((until - Math.max(from, orderedAt)) / 1000).toFixed(1) : '';
      }).filter(Boolean).join(', ');
      handsAtTable('set-down');
      const releaseAt = keep.mugAt(id);
      await take(2);
      const landedAt = keep.mugAt(id);
      if (!options.film) moments.push(await lab.screenNow('contact'));
      await take(20, 'served');
      if (options.canary) {
        const normal = new Map(clearance);
        center.y += .2;
        measure();
        center.y -= 0.2;
        if (!['Served L', 'Served R'].some(key => clearance.get(key)! < -0.003))
          problems.push('Missed the raised table canary');
        clearance.clear();
        for (const [key, d] of normal) clearance.set(key, d);
      }
      const spot = keep.mugAt(id);
      const across = Math.abs((spot.x - center.x) * Math.cos(facing) - (spot.z - center.z) * Math.sin(facing));
      const onRim = Math.hypot(spot.x - center.x, spot.z - center.z);
      if (across < 0.33 || onRim > r - 0.05)
        problems.push('Unsafe mug position, sideways ' + across + ', radius ' + onRim);
      const miss = releaseAt.distanceTo(spot);
      if (!lowering || lowering > 35 || delivery > 60) problems.push('Slow or missing mug delivery');
      if (seconds > 18) problems.push('Order took ' + seconds.toFixed(2) + ' s');
      for (const key of ['Served L', 'Served R']) {
        if ((clearance.get(key) ?? Infinity) > .003) problems.push(key + ' hovering above table');
      }
      if (miss > .04 || landedAt.distanceTo(spot) > .003) problems.push('Mug did not settle under his hand');
      if (!keep.mugMesh(id).visible || mug.place.at !== 'table' || !mug.full) problems.push('Missing cider on table');
      await lab.clickOn(part('board'));
      await take(12);
      const midway = G.camera.position.clone();
      await take(20, 'board');
      if (midway.distanceTo(G.camera.position) < .1) problems.push('Room to Board finished too soon');
      part('grab').click();
      if (here() !== 'Served' || !part('tray').classList.contains('hidden')) problems.push('Grab from Board');
      await lab.clickOn(part('angle'));
      await take(30, 'tilt');
      part('grab').click();
      if (here() !== 'Served' || !part('tray').classList.contains('hidden')) problems.push('Grab from Tilt');
      await lab.clickOn(part('look'));
      await take(30);
      const grab = async (name: string) => {
        await lab.clickOn(part('grab'));
        await waitFor(() => here() === 'Holding', 120, 'Did not grab');
        await take(24, name);
        const rise = keep.mugAt(id).y - spot.y;
        if (rise < .08 || !keep.mugMesh(id).visible) problems.push('Held below the table, rise ' + rise.toFixed(3));
      };
      await grab('held');
      await lab.clickOn(part('down'));
      await waitFor(() => here() === 'Served', 180, 'Full cup did not return');
      await take(12, 'down');
      if (mug.full < 0.95 || mug.dirty || spot.distanceTo(keep.mugAt(id)) > 0.005 || aleBoost.waiting)
        problems.push('Put down consumed or moved the drink');
      await grab('held-again');
      await lab.clickOn(part('sip'));
      await take(18, 'sip');
      await waitFor(() => here() === 'Empty', 360, 'No empty mug');
      await take(12, 'empty');
      if (!aleBoost.waiting || aleBoost.brew !== 'cider' || !mug.dirty || !G.player.sitting.sat)
        problems.push('Drink did not finish seated');
      await waitFor(() => mug.place.at === 'keeper', 3000, 'Bertram missed pickup');
      await take(26, 'collect');
      if (here() || !G.player.sitting.guided || !G.player.sitting.sat) problems.push('Seat lost after pickup');
      if (worst > 0.12) problems.push('Mug jumped ' + worst.toFixed(3) + ' m ' + at);
      const gaps =
        'Mug ' +
        Math.round(across * 1000) +
        ' mm sideways. Keeper clearance over ' +
        nearFrames +
        ' frames, guest ' +
        Math.round(playerGap * 1000) +
        ' mm (' +
        nearest +
        '), pickup ' +
        collecting +
        ' frames, table ' +
        Math.round(tableGap * 1000) +
        ' mm (' +
        nearestTable +
        ')';
      if (!nearFrames || playerGap < 0 || tableGap < 0) problems.push(gaps);
      const report = [...clearance].map(([key, d]) => key + ' ' + Math.round(d * 1000) + ' mm');
      for (const phase of ['Served', 'Holding', 'Returning', 'Drinking', 'Empty']) {
        if (!clearance.has(phase + ' L')) problems.push('No hand samples during ' + phase);
      }
      for (const [key, d] of clearance) {
        if (d < -0.003)
          problems.push(
            key + ' hand through tabletop ' + (closestHand.get(key) ?? '') + ' by ' + Math.round(-d * 1000) + ' mm'
          );
      }
      return {
        text:
          'Cider ' +
          id +
          ' served, lifted twice, set down full, drunk, collected. Largest step ' +
          Math.round(worst * 1000) +
          ' mm ' +
          at +
          '\nCarrying for ' +
          walking +
          ' frames, largest wrist / elbow step ' +
          Math.round(wrist * 1000) +
          ' / ' +
          Math.round(elbow * 1000) +
          ' mm\nHis time from the order (s): ' +
          spent +
          '\nOrder to table ' +
          seconds.toFixed(2) +
          ' s. Delivery at 60 Hz: ' +
          lowering +
          ' frames to contact, ' +
          delivery +
          ' including release, ' +
          Math.round(miss * 1000) +
          ' mm from rest\n' +
          gaps +
          '\nTable clearance: ' +
          report.join(', '),
        problems,
        moments,
      };
    }
    const clue = part('turn').textContent!.split('·')[1]?.split('×')[0].trim().toLowerCase();
    const words = FAMILIES.find(f => f[0].toLowerCase() === clue);
    if (!clue || !words) throw Error('No Wisp clue at the table');
    if (
      part('flash').classList.contains('hidden') ||
      part('amount').textContent !== '× 2' ||
      !part('giver').textContent?.includes('Your turn')
    )
      problems.push('Missing first clue popup');
    const targets = cells().filter(c => words.includes(c.ariaLabel!));
    if (targets.length !== 2) throw Error('Wisp did not name two cards');
    // Always exercise the reported top-centre crossing and the longest diagonal,
    // regardless of which targets the Wisp happened to draw.
    const picks = new Set([...targets, cells()[2], cells()[0]]);
    for (const [index, card] of Array.from(picks).entries()) {
      const slot = cells().indexOf(card);
      const paper = builtRoom(watchRoom()).group.getObjectByName('Wordwatch card ' + slot)!;
      const home = paper.getWorldPosition(new Vec3()), at = new Vec3();
      let drift = 0;
      checkSlot = () => {
        paper.getWorldPosition(at);
        drift = Math.max(drift, Math.hypot(at.x - home.x, at.z - home.z));
      };
      if (options.canary && slot === 2) {
        // Reproduce a slide toward the card below, then restore it before drawing.
        const z = paper.position.z;
        paper.position.z += .08;
        checkSlot();
        paper.position.z = z;
        if (drift <= .0001) problems.push('Missed the sliding card canary');
        drift = 0;
      }
      cues.length = 0;
      await lab.mouseTo(middleOf(card));
      await take(8);
      if (cues.some(c => c !== 'hover')) problems.push('Hover disclosed a result');
      await lab.clickOn(card);
      if (cues.filter(c => c !== 'hover').join() !== 'pick') problems.push('Missing pick or premature result');
      await take(11, 'reach' + index);
      if (!(part('react') as HTMLButtonElement).disabled) problems.push('Reactions available during a tap');
      const hands = G.player.model.hands!;
      const misses = [hands.L, hands.R].map(h => {
        const d = h.f[0];
        const pad = d.j[2].localToWorld(new Vec3(0, -d.len[2] + d.r * .42, 0));
        pad.y -= d.r * h.vis.getWorldScale(new Vec3()).x;
        return pad.distanceTo(paper.getWorldPosition(at));
      });
      const miss = Math.min(...misses);
      if (miss > .028) problems.push('Reader missed slot ' + slot + ' by ' + Math.round(miss * 1000) + ' mm');
      await take(18, 'shown' + index);
      const outcome = card.ariaLabel?.endsWith(', Crow, revealed') ? 'crow'
        : card.ariaLabel?.endsWith(', Sun, revealed') ? 'right' : 'wrong';
      if (cues.filter(c => c !== 'hover').join() !== 'pick,' + outcome) problems.push('Wrong card cues: ' + cues);
      reaches.push('Slot ' + slot + ' · ' + cues.join(' → '));
      checkSlot = undefined;
      if (drift > 0.0001) problems.push('Card left slot ' + slot + ' by ' + Math.round(drift * 1000) + ' mm');
      reaches.push(
        'Slot ' +
          slot +
          ' · drift ' +
          Math.round(drift * 1000) +
          ' mm · fingertip ' +
          Math.round(miss * 1000) +
          ' mm'
      );
      if (G.player.chessPose) problems.push('Reach still owns the seated pose');
      if (!card.ariaLabel?.includes(index < 2 ? 'Sun, revealed' : ', revealed')) problems.push('Word missed by click');
      // Either extra reach can hit the single Crow. Deal again for the remaining checks.
      if (card.ariaLabel?.endsWith(', Crow, revealed')) {
        if (part('go-label').textContent !== 'Again') throw Error('Crow did not end the watch');
        await lab.clickOn(part('rematch'));
        await take(55);
      }
      if (index === 1) {
        if (!part('score').textContent?.includes('2/8')) problems.push('Pair did not score');
        if (!part('turn').textContent?.toLowerCase().includes(clue) || part('go-label').textContent !== 'End turn'
          || cells().filter(c => !c.disabled).length !== 23) problems.push('Clue number stopped the Reader');
        await lab.clickOn(part('go'));
        await take(20, 'next-clue');
        if (part('flash').classList.contains('hidden') || part('clue').textContent?.toLowerCase() === clue)
          problems.push('End turn did not announce the next clue');
        await lab.clickOn(part('flash'));
        await lab.step(2);
        if (!part('flash').classList.contains('hidden')) problems.push('Clue popup stayed after dismissal');
      }
    }
    if (home) {
      if (minimapDrawn()) problems.push('Homestead minimap covers the cards');
      part('drinks').click();
      if (!part('drinks').classList.contains('hidden') || !part('cover').classList.contains('hidden'))
        problems.push('Drinks available at home');
    } else {
      await lab.clickOn(part('drinks'));
      await lab.step(12);
      if (part('cover').classList.contains('hidden')) problems.push('Drinks did not open');
      if (!options.film) moments.push(await lab.screenNow('drinks'));
      part('back').click();
      await lab.step(4);
    }
    const gestures = ['wave', 'cheer', 'clap', 'think', 'nod', 'shake'];
    const clips = [...CHEERS, ...CLAPS, ...HUMS, ...NODS, ...SHAKES, ...GREETINGS];
    await Promise.all(clips.map(clip => clip.want()));
    if (clips.some(clip => !clip.buffer)) throw Error('Missing reaction audio');
    for (const [i, id] of gestures.entries()) {
      if (i === 0) await lab.step(1, () => ({ keys: ['x'] }));
      else await lab.clickOn(part('react'));
      await take(i ? 5 : 18, i ? undefined : 'reactions');
      const buttons = [...part('gestures').querySelectorAll<HTMLButtonElement>('.table-emote')];
      if (part('cover').classList.contains('hidden') || buttons.map(b => b.dataset.emote).join() !== gestures.join())
        throw Error('Missing Wordwatch reactions for ' + id);
      await lab.clickOn(buttons[i]);
      await take(23, id);
      if (emotePlaying() !== id || !part('look').classList.contains('active'))
        problems.push('No Room preview for ' + id);
      const manual = id === 'shake' && !options.film;
      if (manual) await lab.clickOn(part('angle'));
      await take(id === 'think' ? 54 : 46);
      if (!part(manual ? 'angle' : 'board').classList.contains('active') || emotePlaying())
        problems.push('Wrong view after ' + id);
      if (manual) await lab.clickOn(part('board'));
    }
    if (strikes.join() !== '0,1,2,3,4,5,6' || hums.join() !== '0' || cheers.join() !== '0')
      problems.push('Unexpected reaction sounds: strikes ' + strikes + ', hums ' + hums + ', cheers ' + cheers);
    if (!options.film) {
      // Interleave the answers to prove they do not advance one another.
      const repeats = ['think', 'nod', 'shake', 'cheer', 'wave'];
      for (const id of [...repeats, ...repeats, ...repeats, 'think', 'nod', 'shake']) {
        await lab.clickOn(part('react'));
        await lab.step(15);
        await lab.clickOn(part('gestures').querySelector<HTMLButtonElement>('[data-emote="' + id + '"]')!);
        if (id !== 'wave') {
          await lab.step(id === 'think' ? 260 : 205);
          continue;
        }
        const head = G.player.model.joints!.head;
        const measure = emoteLips(G.player.model);
        let opened = false, closed = false, rounded = false;
        await lab.step(205, undefined, () => {
          // (his mouth open on the first word, and shut again to the second)
          const { open } = measure();
          if (opened && open < .2) closed = true;
          if (open < .3) return;
          const wide = !opened;
          if (!wide && (rounded || !closed)) return;
          if (wide) opened = true;
          else rounded = true;
          if (waves.length > 3) return;
          const at = head.localToWorld(toGroup(0, 85, 95));
          const from = new Vec3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new Quat()));
          moments.push(roomShot(lab, 'hello-' + (waves.at(-1)! + 2) + (wide ? '-he' : '-lo'), [],
            { face: { at, from, distance: .43, fov: 36 } }, true));
        });
        if (!opened || !rounded || !measure().restored)
          problems.push('Wave lips failed to open, round and close for take ' + waves.at(-1));
      }
      if (waves.join() !== '0,1,0,1') problems.push('Wrong greeting rotation: ' + waves);
      if (cheers.join() !== '0,1,2,0') problems.push('Wrong cheer rotation: ' + cheers);
      if (nods.join() !== '0,1,0,1,0') problems.push('Wrong nod alternation: ' + nods);
      for (const [gesture, heard] of Object.entries({ hums, shakes })) {
        if (heard.join() !== '0,1,2,3,0') problems.push('Wrong rotation for ' + gesture + ': ' + heard);
      }
      await lab.clickOn(part('book'));
      await take(9, 'log');
      if (!part('info').querySelector('.ww-record-head')) problems.push('Log missing clue');
      part('back').click();
      await lab.step(4);
      await pauseAtTable(lab, 'wordwatch', moments);
    }
    await lab.clickOn(part('rules'));
    await take(56, 'rules');
    part('back').click();
    await take(26);
    if (!options.film) await layouts(lab, problems, moments, !!options.canary);
  } finally {
    Object.assign(emoteSounds, sounds);
    Object.assign(watchSounds, original);
    setTraceConsent(reports);
    lab.drawing = drawing;
    await lab.reduceMotion(true);
    part('leave').click();

  }
  checkTable(false, problems, 'after leaving');
  return {
    text:
      watchRoom() +
      ' · Checked 2–8 seats, private views, turns, two Wisp picks and all six reactions.\n' +
      reaches.join('\n'),
    problems,
    moments,
  };
}

async function checkInvites(lab: Lab, moments: Pictured[]) {
  await openCoopRoom(lab, false, true);
  try {
    document.querySelector<HTMLButtonElement>('#coop .coop-guests')!.click();
    await lab.step(20);
    const rows = document.querySelectorAll<HTMLButtonElement>('#home-rows .home-row');
    for (const [i, row] of rows.entries()) {
      if (i < 2) await lab.clickOn(row);
      else await lab.press('Digit' + (i + 1));
      await lab.step(2);
    }
    await lab.step(10);
    if (guests.size !== 7 || document.querySelectorAll('#home-rows .invited').length !== 7)
      throw Error('Invited ' + guests.size + ' guests from ' + rows.length + ' rows');
    moments.push(await lab.screenNow('Seven invitations'));
  } finally {
    closeHomestead();
    guests.clear();
    closeCoopRoom();
  }
}

function chairShot(lab: Lab, seated: boolean): Pictured {
  const root = tableSeat(0)!.outline[0].root;
  const at = root.getWorldPosition(new Vec3());
  at.y += seated ? .67 : .45;
  const aim = (x: number, y: number, z: number) => ({
    at, from: new Vec3(x, y, z).applyQuaternion(root.getWorldQuaternion(new Quat())),
    distance: seated ? 1.98 : 1.52, fov: 40,
  });
  return roomShot(lab, seated ? 'Seated' : 'Home chair', [], {
    side: aim(1, .5, .46), back: aim(.55, .34, -1),
  }, seated);
}

async function findSet(lab: Lab) {
  await goInto(lab, 'home');
  // (as a new home has it: laid at a spot of the lab's own it stood in the War Table)
  writeHome({});
  const { x, z } = HOME_WORDWATCH;
  const item = villageObject('homeWordwatch')!;
  if (item.away?.() || !selectWatch(true)) throw Error('Home table unavailable');
  if (item.at[0] !== x || item.at[1] !== z) throw Error('Home table away from its spot');
  const chairs = Array.from({ length: 8 }, (_, chair) => ({ chair, id: 'seat-' + chair }));
  fillStools(chairs);
  const spots = chairs.map(({ chair }) => {
    const seat = tableSeat(chair), spot = seat && seatSpot(seat, x, z, G.player.radius);
    if (!spot || !seat.outline[0].root.visible || Math.abs(Math.hypot(spot.x - x, spot.z - z) - 1.06) > .01)
      throw Error('Missing or misplaced home seat ' + chair);
    if (Math.abs(spot.hip - SEAT.hipOver - .48) > .003) throw Error('Changed seat height ' + chair);
    return [spot.x, spot.z].join();
  });
  if (new Set(spots).size !== 8) throw Error('Overlapping seats');
  fillStools([]);
  await standAt(lab, ...item.stand, Math.atan2(x - item.stand[0], z - item.stand[1]));
  stageCamera({ pos: new Vec3(x + 1.1, 2.85, z + 2.2), look: new Vec3(x, .55, z), fov: 46 }, true);
}

/** Play Wordwatch at home and optionally record the table. */
export async function homeWatch(
  lab: Lab,
  options: { film: boolean; canary: boolean; reactions?: boolean }
): Promise<Report> {
  await lab.abandonRun();
  const moments: Pictured[] = [];
  if (!options.film && !options.reactions) await checkInvites(lab, moments);
  await findSet(lab);
  await lab.step(12);
  if (options.reactions) {
    stageCamera(null, true);
    return (await import('./reactionFilm')).reactionFilm(lab);
  }
  if (!options.film) moments.push(await lab.screenNow('Home table'));
  stageCamera(null, true);
  const flags = { ...options, service: false };
  const result = await watch(lab, flags);
  return { ...result, moments: [...moments, ...result.moments ?? []] };
}
