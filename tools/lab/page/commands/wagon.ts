import type { Geometry, InstancedGeometry, Mesh } from '../sceneApi.ts';
import type { Lab, Pictured, Report } from '../lab';

interface Options {
  canary: boolean;
  film: boolean;
  walk: boolean;
  approach: boolean;
  bow?: boolean;
  bandits?: boolean;
  map?: boolean;
  departure?: boolean;
  detour?: boolean;
  elder?: boolean;
  forest?: boolean;
  woodland?: boolean;
  portals?: boolean;
  combat?: boolean;
}

/** Ask Odo at his counter, walk beside the cart and test either end of the contract. */
export async function wagon(lab: Lab,
  { canary, film, walk, approach, map, departure, detour, elder,
    forest, woodland, portals, combat, bow, bandits }: Options):
  Promise<Report> {
  if (portals) return (await import('../wagonPortals')).wagonPortals(lab);
  if (map) return (await import('../wagonMap')).wagonMap(lab);
  const { toVillage } = await import('../village');
  const { standAt } = await import('../decorStand');
  const { untilInRealTime } = await import('../villageWaits');
  const { canvasOf, readOpaque } = await import('../pixels');
  const { G } = await import('../../../../src/state');
  const { villageObject, objectNear } = await import('../../../../src/game/village');
  const { wagonPending, wagonTrip, wagonOpeningTime } = await import('../../../../src/game/wagon');
  const { wagonLine, SET_OUT } = await import('../../../../src/data/wagonSpeech');
  const { activeWagonTake } = await import('../../../../src/audio/wagon');
  const { hasWagonReward } = await import('../../../../src/game/wagonReward');
  const { TRIAL, trialFoe } = await import('../../../../src/game/trialState');
  const { RAIDS, roadSlope, roadX, WAGON_END, BANK } = await import('../../../../src/data/wagon');
  const { wagonNotice } = await import('../../../../src/ui/wagon');
  const { GATE } = await import('../../../../src/data/castlePlan');
  const { town } = await import('../../../../src/game/highroad');
  const { roadLines } = await import('../../../../src/world/villagePlan');
  const { remembered } = await import('../../../../src/entities/models/armIK');
  const { shoulderExcess, measureBody, breaches } = await import('../../../../src/entities/models/anatomy');
  const moments: Pictured[] = [], lines: string[] = [];
  const send = (window as Window & { __wagonFrame?: (jpeg: string, take?: string) => Promise<void> }).__wagonFrame;
  const area = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  let frames = 0, effects: Awaited<ReturnType<typeof import('../wagonTrack').wagonTrack>> | undefined;
  const capture = async (shop?: 'offer') => {
    if (!send) return;
    effects?.frame(frames);
    frames++;
    await send(canvasOf(readOpaque(area)).toDataURL('image/jpeg', 0.95).split(',')[1], shop ?? activeWagonTake());
  };
  const { holdHour, heldHour } = await import('../../../../src/game/clock');
  const hour = heldHour();
  holdHour(hour ?? 14);
  await toVillage(lab);
  if (bandits) holdHour(12);
  await lab.reduceMotion(false);
  const { enterRoom, roomOpeningNow } = await import('../../../../src/game/rooms');
  const { atGate } = await import('../../../../src/data/villageGrown');
  if (villageObject('wagonContract')) throw Error('Obsolete roadside contract');
  if (hasWagonReward()) throw Error('Expected an unearned reward');
  const stride = forest ? (await import('../wagonForest')).forestStride() : null;
  if (stride) lab.beforeFrame.push(stride.watch);
  if (walk) {
    const gate = villageObject('castleArch')!;
    await standAt(lab, ...gate.stand, Math.PI / 2);
    const { takePublicRoad } = await import('../publicRoad');
    moments.push(await lab.screenNow('Public road'));
    await takePublicRoad(lab);
  } else {
    const { pickReply, talkRevealed, talkShown } = await import('../odoTalk');
    enterRoom('merchant');
    if (!await untilInRealTime(lab, () => G.arena.room === 'merchant', 900)) throw Error('Missing shop');
    await standAt(lab, ...villageObject('shopCounter')!.stand, Math.PI);
    // His talk prompt follows him while he finishes a chore, then returns to his desk.
    await lab.until(() => {
      const life = G.arena.rooms.merchant?.odo?.()?.life;
      return !!life?.serving && life.walker.arrived && objectNear()?.id === 'shopCounter';
    }, 900, 'Odo never returned to his counter');
    await lab.step(1, () => ({ keys: ['e'] }));
    // The talk buttons exist during the camera flight but only become
    // clickable after the lens lands and the choices have faded in.
    const { sinceLanding } = await import('../../../../src/game/talkCam');
    await lab.until(() => sinceLanding() > 0.4, 240, 'Odo camera never landed');
    moments.push(await lab.screenNow('Ask Odo'));
    const { hush, STAGED, speechPose } = await import('../../../../src/audio/speech');
    if (film && departure) hush();
    if (film && departure) for (let i = 0; i < 30; i++) {
      await lab.step(2);
      await capture();
    }
    if (!await pickReply(lab, 'The Last Wagon')) throw Error('Missing offer ' + talkShown().replies);
    if (!await talkRevealed(lab) || talkShown().node !== 'wagon' || wagonPending() || wagonTrip()) {
      return { text: JSON.stringify(talkShown()), problems: ['Expected Odo’s offer before accepting'], moments };
    }
    moments.push(await lab.screenNow('Odo offers the escort'));
    if (film && departure) {
      // The encoder advances in exact frames. Never let real-time audio run ahead of a slow capture.
      hush();
      const { recording } = await import('../../../../src/audio/odo/poses');
      const { decode } = await import('../../../../src/audio/recording');
      const offer = recording('wagon');
      const { duration } = await decode(new OfflineAudioContext(1, 1, 48000), offer);
      const clock = { of: offer.said, at: 0, long: duration };
      STAGED.speaker = 'odo';
      STAGED.line = clock;
      let spoken = 0;
      try {
        for (let i = 0; i < Math.ceil(duration * 30) + 6; i++) {
          clock.at = i / 30;
          await lab.step(2);
          if (speechPose('odo').open > 0.08) spoken++;
          await capture('offer');
        }
      } finally {
        STAGED.speaker = null;
        STAGED.line = undefined;
      }
      if (spoken < 25) throw Error('Missing speech at the counter');
      lines.push('Odo offer ' + duration.toFixed(2) + ' s, mouth open in ' + spoken + ' frames');
    }
    if (!await pickReply(lab, 'Escort Rowan') || !wagonPending() || G.arena.room || wagonTrip()) {
      throw Error('Expected the walk to Rowan ' + JSON.stringify([talkShown(), wagonPending(), G.arena.room]));
    }
    // Cut from the counter to the end of the walk from the shop. Approach
    // the waiting team from the fountain side using ordinary movement.
    const { roomReady } = await import('../../../../src/game/roomsAhead');
    if (!await untilInRealTime(lab, () => roomReady('wagon') && G.arena.roomOf('wagon').group.visible, 1400)) {
      throw Error('The east gate was not visible from town');
    }
    await lab.step(2);
    const road = G.arena.roomOf('wagon').group;
    if (!road.getObjectByName('Odo at the dispatch')?.visible || !road.getObjectByName('Last Wagon')?.visible) {
      throw Error('The party was missing before the approach to the arch');
    }
    await standAt(lab, ...atGate(-0.5, 13.3), Math.PI * 0.7);
    const [x, z] = atGate(0, 9);
    G.player.walkTo = G.player.pos.clone().set(x, 0, z);
    if (film && departure) for (let i = 0; i < 50 && !wagonTrip(); i++) {
      await lab.step(2);
      await capture();
    }
  }
  if (!await untilInRealTime(lab, () => !!wagonTrip(), 1400)) {
    throw Error('No departure, room ' + G.arena.room + ', opening ' + roomOpeningNow());
  }
  const w = wagonTrip()!;
  const hero = G.player;
  if (w.escort === walk) throw Error('Wrong road mode');
  const load = G.scene.getObjectByName('Infirmary stores');
  const team = G.arena.roomOf('wagon').group.getObjectByName('Last Wagon');
  const greeter = G.arena.roomOf('wagon').group.getObjectByName('Odo at the dispatch');
  if (!walk && !load?.children.length) throw Error('Cargo merged into static scenery');
  if (walk && team?.visible) throw Error('There is a second cart on the road');
  if (combat) {
    try { return await (await import('../wagonCombat')).wagonCombat(lab, canary); }
    finally { holdHour(hour); }
  }
  let target: (typeof G.enemies)[number] | undefined;
  let defeated = 0, checked = 0, paused = 0;
  let lost = false, heardLoss = false, gateOpen = false, crossing = false;
  const { deliveryTime } = await import('../../../../src/world/castle/bayQueue');
  let fixed = 0, moving = 0, samples = 0;
  if (bow && (hero.cls.id !== 'ranger' || departure || canary || walk || approach)) {
    throw Error('Use wagon --bow --class ranger for a defended journey');
  }
  const peaks = new Map<string, number>(), outside = new Set<string>();
  const volleys = new Set<number>();
  let filmingBow = false, follow = 0;
  const joints = hero.model.joints!;
  const rotation = joints.chest.quaternion.clone(), arm = rotation.clone();
  // Keep sampling while lowering the bow, including the turn back toward
  // Rowan after a kill. The aiming samples alone missed the worst frame.
  let between = 0, betweenPeak = 0;
  let reversal = 0, crossed = 0;
  const shin = hero.pos.clone();
  function turning() {
    for (const thigh of [joints.thighL, joints.thighR]) {
      shin.set(0, -1, 0).applyQuaternion(thigh.quaternion);
      const inward = Math.asin(Math.min(1, Math.max(-1, thigh === joints.thighL ? -shin.x : shin.x)));
      crossed = Math.max(crossed, inward * 180 / Math.PI);
    }
    reversal++;
  }
  function carrying() {
    const q = joints.chest.getWorldQuaternion(rotation).invert().multiply(joints.shoulderL.getWorldQuaternion(arm));
    betweenPeak = Math.max(betweenPeak, shoulderExcess(q, true));
    between++;
  }
  function shoulder() {
    const sh = joints.shoulderR;
    const turn = remembered(sh).girdle?.[1] ?? 0;
    const q = joints.chest.getWorldQuaternion(rotation).invert().multiply(sh.getWorldQuaternion(arm));
    fixed = Math.max(fixed, shoulderExcess(q, false));
    moving = Math.max(moving, shoulderExcess(q, false, turn));
    samples++;
    if (bow || walk) {
      volleys.add(w.encountered);
      const angles = measureBody(joints);
      for (const name of ['shoulderL.excess', 'neck.rotation', 'spine.rotation',
        'ankleL.twist', 'ankleR.twist', 'kneeL.twist', 'kneeR.twist', 'hipL.flexion', 'hipR.flexion']) {
        peaks.set(name, Math.max(peaks.get(name) ?? 0, Math.abs(angles[name])));
      }
      for (const b of breaches(angles, 0.01)) {
        if (b.name === 'shoulderL.excess' && b.by <= 5) continue;
        if (peaks.has(b.name) || b.name === 'shoulderR.excess') outside.add(b.name);
      }
    }
  }
  const seen = new Set<string>();
  // Brief site views on the public walk. Switch only the camera, never
  // the player, so the same crossing checks still cover each threshold.
  const { stageCamera, frameDarkened } = await import('../../../../src/core/renderer');
  let darkest = 0, revealFrames = 0, previousShade = 0;
  let grassFrames = 0;
  const sites = [
    { name: 'Woodland', at: 102, eye: [roadX(102) - 1.7, 1.75, 104], aim: [roadX(97), 0.5, 97] },
    { name: 'Old wayhouse', at: 74, eye: [6.1, 2.15, 75.7], aim: [13, 1.2, 73.8] },
    { name: 'Cottage path', at: 63.8, eye: [-3.6, 2.12, 67.4], aim: [-12, 1.98, 64.5] },
    { name: 'Woodcutter', at: 61, eye: [-8.38, 1.59, 62.74], aim: [-10.63, 1.37, 63.62] },
    { name: 'Bridge approach', at: -6, eye: [-4.2, 2.9, -2.3], aim: [-3, 1.3, -18] },
    { name: 'River bank', at: 40.5, eye: [15, 2.1, 44.4], aim: [7, -0.15, 39.3] },
  ];
  async function checkMap(page: 'castle' | 'region') {
    lab.drawing = true;
    hero.walkTo = null;
    const key = () => ({ keys: ['m'] });
    await lab.step(1, key);
    await lab.step(96);
    const map = document.getElementById('vmap')!;
    if (!map.classList.contains('flat') || map.dataset.map !== page) throw Error('Wrong map on ' + page);
    moments.push(await lab.screenNow(page + ' from M'));
    await lab.step(1, key);
    await lab.step(98);
    if (map.classList.contains('flat')) throw Error('Map stayed open');
    lines.push('Opened ' + page + ' on foot');
  }
  const walked = { departure: 0, bridge: 0, thanks: 0 };
  const global = () => {
    const { x, z } = hero.pos;
    if (!G.arena.room) return [x - town.x, z - town.z];
    return G.arena.room === 'castle' ? [x - GATE.x + roadX(WAGON_END), z - BANK + WAGON_END] : [x, z];
  };
  let previous = global();
  const drawing = lab.drawing;
  if (film && send) effects = await (await import('../wagonTrack')).wagonTrack();
  try {
    if (stride) {
      const { wagonForest } = await import('../wagonForest');
      return await wagonForest(lab, canary, stride, film ? capture : undefined);
    }
    // Hold the sun and the audio capture through the last bandit frame.
    // Returning the promise directly runs the cleanup before frame one.
    if (bandits) return await (await import('../wagonBandits')).wagonBandits(lab, film ? capture : undefined);
    if (detour) {
      const { shownPlace } = await import('../../../../src/core/webgpu');
      const { walkHighroad } = await import('../../../../src/game/highroad');
      if (walk || !team || !load) throw Error('Take the loaded wagon from Odo first');
      for (let i = 0; w.phase === 'departure' && i < 600; i += 3) {
        await lab.step(3, () => (wagonOpeningTime() ?? -1) > 1.35 ? { keys: ['e'] } : {});
      }
      if (w.phase !== 'escort' || G.arena.room !== 'wagon') throw Error('Could not leave town');
      await lab.step(24);
      previous = global();
      let waited = 0, inside = false, back = false, moving = 0, stopped = 0;
      const goods = load.children.length, hp = w.health;
      walkHighroad();
      for (let tick = 0; tick < 660; tick++) {
        await lab.step(2);
        const now = global();
        if (shownPlace() !== G.arena.shownGroup()) throw Error('Backdrop lights active at ' + tick);
        if (Math.hypot(now[0] - previous[0], now[1] - previous[1]) > 0.42) throw Error('Skipped across arch');
        previous = now;
        if (wagonTrip() !== w || !team.visible || !team.parent?.visible ||
            w.health !== hp || load.children.length !== goods) throw Error('Lost the wagon on crossing at ' + tick);
        if (!G.arena.room) {
          if (TRIAL.on) throw Error('Combat followed us into the square');
          inside = true;
          if (w.waiting && w.speed === 0 && ++waited === 25) {
            stopped = w.z;
            lines.push('Same team waiting at ' + stopped.toFixed(2) + ', health ' + hp);
            if (!film) moments.push(await lab.screenNow('waiting'));
            walkHighroad();
          }
        } else if (inside) {
          if (!TRIAL.on || waited < 25) throw Error('Early return or controls missing');
          if (!back) {
            back = true;
            hero.walkAt(hero.pos.clone().set(roadX(stopped - 1), 0, stopped - 1), 3.1);
          }
          if (!w.waiting && w.speed > 1) moving++;
          if (moving >= 35 && w.z < stopped - 1.2) break;
        }
        if (film) await capture();
      }
      if (!back || moving < 35 || w.z > stopped - 1.2) throw Error('No restart ' +
        JSON.stringify({ inside, back, waited, moving, now: global(), z: w.z }));
      lines.push('Resumed at ' + w.z.toFixed(2) + ', same cargo and encounter');
      if (!film) moments.push(await lab.screenNow('resumed'));
      // Exercise a retreat with a live band and a damaged axle. The
      // close-up of the gate above is a single walk, so only jump to
      // this second setup once recording has ended.
      if (!film) {
        const { roomReady, pinRooms, roomsPinned } = await import('../../../../src/game/roomsAhead');
        if (!await untilInRealTime(lab, () => roomReady('castle') && G.arena.roomHeld('castle'), 1200)) {
          throw Error('Castle never arrived behind the bend');
        }
        // Let go of the far end only after the real build. A mesh on
        // the near side may share exactly the same GPU geometry.
        const near = new Map<Geometry, string>();
        for (const group of [G.arena.groupOf('village'), G.arena.roomOf('wagon').group]) {
          group.traverse(node => {
            const g = (node as Mesh).geometry;
            if (g) near.set(g, node.name || 'unnamed ' + g.attributes.position?.count);
          });
        }
        const shared = new Map<Geometry, string>();
        G.arena.roomOf('castle').group.traverse(node => {
          const g = (node as Mesh).geometry;
          if (near.has(g)) shared.set(g, near.get(g)! + ' / ' + node.name);
        });
        const freed = new Set<string>();
        if (!shared.size) throw Error('No shared scenery in loaded castle');
        const z = RAIDS[0].z - 0.5;
        await standAt(lab, roadX(z), z, Math.PI);
        const band = G.enemies.filter(e => trialFoe(e) && e.alive && e.type !== 'roadWolf');
        if (!band.length || wagonTrip()?.phase !== 'ambush') throw Error('No live band to leave behind');
        w.strike();
        const damage = w.health;
        const [x, y] = atGate(0, -1);
        await standAt(lab, x - town.x, y - town.z, 0);
        const release = [...shared].map(([geometry, label]) => geometry.onDispose(() => freed.add(label)));
        const pinned = roomsPinned();
        pinRooms(false);
        try {
          walkHighroad();
          await lab.until(() => !G.arena.room, 180, 'Did not step inside the arch');
          await lab.step(45);
        } finally {
          for (const stop of release) stop();
          pinRooms(pinned);
        }
        if (TRIAL.on || G.enemies.some(trialFoe)) throw Error('Raiders in town');
        if (damage >= hp || w.health !== damage || wagonTrip() !== w) throw Error('Damage reset');
        if (G.arena.roomHeld('castle')) throw Error('Castle never released');
        if (freed.size) throw Error('Disposed visible geometry: ' + [...freed].slice(0, 10).join(', '));
        lines.push(shared.size + ' shared geometries survive releasing the ward');
        walkHighroad();
        await lab.until(() => G.arena.room === 'wagon', 180, 'Did not come back out');
        if (wagonTrip() !== w || !TRIAL.on || w.health !== damage || w.encountered !== 1 ||
            w.cleared || !band.every(e => G.enemies.includes(e))) throw Error('Fresh raid after returning');
        lines.push('Same ' + band.length + ' raiders, ' + damage + ' HP and no free clear after retreat');
      }
      return { text: lines.join('\n'), moments, problems: [] };
    }
    if (woodland) {
      const { showUi } = await import('../../../../src/game/trialRise');
      const wood = G.arena.roomOf('wagon').group.getObjectByName('Highwarden wildlife');
      if (!wood || G.arena.room !== 'wagon' || !G.arena.groupOf('village').visible) {
        throw Error('The public road is missing the village or its woodland');
      }
      const point = (x: number, y: number, z: number) => hero.pos.clone().set(x, y, z);
      const gate = (distance: number, y: number) => {
        const [x, z] = atGate(0, -distance);
        return point(x - town.x, y, z - town.z);
      };
      const shots = [
        { name: 'Wood rabbit', z: 127, across: -3.78, height: 0.32, back: 2.75, eye: 1.02, fov: 39 },
        { name: 'Woodland raven', z: 118, across: 4.07, height: 1.25, back: 4.55, eye: 1.54, fov: 36 },
        { name: 'Roe doe', z: 110, across: 3.45, height: 0.68, back: 3.25, eye: 1.16, fov: 33 },
      ];
      lab.drawing = true;
      showUi(false);
      try {
        await standAt(lab, roadX(136.5), 136.5, Math.PI);
        stageCamera({ pos: gate(7.4, 2.16), look: gate(0, 3.18), fov: 41, glide: Infinity }, true);
        for (let i = 0; i < 72; i++) {
          await lab.step(2);
          if (film) await capture();
          if (i === 40) moments.push(await lab.screenNow('Warden Hallow from the road'));
        }
        for (const shot of shots) {
          const { name, z, back, height, eye, fov } = shot;
          const x = roadX(z) + shot.across;
          const animal = wood.children.find(node => node.name === name && node.position.z === z);
          if (!animal?.visible) throw Error('Missing ' + name);
          const doe = name === 'Roe doe', start = z + (doe ? 9.2 : 7.6);
          await standAt(lab, roadX(start), start, Math.PI);
          // The doe also looks up of her own accord. Wait out a glance to
          // show the change from grazing to watching the approaching hero.
          const neck = animal.children[0];
          if (doe) await lab.until(() => neck.rotation.x > 2.4 && Math.sin(G.time * 0.38) < 0.1,
            800, 'The doe did not resume grazing');
          stageCamera({ pos: point(x + (doe ? 1 : 0), eye, z + back), look: point(x, height, z),
            fov, glide: Infinity }, true);
          const home = animal.position.clone();
          let lift = 0, reach = 0, reacted = false;
          for (let i = 0; i < 126; i++) {
            if (i === 20) hero.walkTo = point(roadX(z + 3), 0, z + 3);
            await lab.step(2);
            if (film) await capture();
            if (i === 12) moments.push(await lab.screenNow(name + ' at rest'));
            lift = Math.max(lift, animal.position.y);
            reach = Math.max(reach, Math.abs(animal.position.x - home.x));
            if (!reacted && (doe ? neck.rotation.x < 0.12 : lift > (z === 127 ? 0.12 : 1.58))) {
              reacted = true;
              moments.push(await lab.screenNow(name + ' reacts'));
            }
          }
          if (!reacted || start - hero.pos.z < 2 || !doe && reach < 2.45 || w.encountered) {
            throw Error(name + ' missed approach ' + [start, hero.pos.z, lift, reach]);
          }
          lines.push(name + ' at ' + z + ' m, hero walked ' + (start - hero.pos.z).toFixed(2) + ' m');
        }
      } finally {
        hero.walkTo = null;
        stageCamera(null, true);
        showUi(true);
      }
      return { text: lines.join('\n'), moments, problems: [] };
    }
    if (elder) {
      const { ELDER, STAFF } = await import('../../../../src/data/wagonStops');
      const { CRANK, STICK_GRIP, STICK_RADIUS } = await import('../../../../src/world/wagonStick');
      const { fistAxisLocal } = await import('../../../../src/entities/models/hands');
      const road = G.arena.roomOf('wagon').group;
      const man = road.getObjectByName('Old woodcutter');
      const handle = road.getObjectByName('Crank grip');
      const rig = man?.userData.motionRig as Pick<import('../../../../src/world/castle/folk').Body, 'hands'>;
      if (!man || !handle || !rig || G.arena.room !== 'wagon') throw Error('Missing grinding station');
      // Leave the hero on the safe approach. No ambush, quest or manual animation override.
      hero.walkTo = null;
      const { x, z } = ELDER;
      const pos = hero.pos.clone().set(x + 1.94, 1.64, z + 1.32);
      const look = pos.clone().set(x + 0.24, 1.06, z - 0.14);
      const pin = pos.clone(), at = pos.clone(), last = pos.clone();
      const stick = road.localToWorld(pos.clone().set(STAFF.x, STICK_GRIP, STAFF.z));
      const { L, R } = rig.hands;
      const scale = man.scale.x;
      const { useOffered } = await import('../../../../src/game/keyTakers');
      const { neighbours } = await import('../../../../src/game/social');
      let cane = 0, crank = 0, travel = 0, rest = 0, resumed = 0;
      lab.drawing = true;
      stageCamera({ pos, look, fov: 47, glide: Infinity }, true);
      try {
        for (let frame = 0; frame < 678; frame++) {
          if (frame === 390) {
            await standAt(lab, x + 2.03, z - 0.32, -Math.PI / 2);
            stageCamera({ pos: pos.clone().set(x + 1.33, 1.83, z + 3.18),
              look: look.clone().set(x + 0.98, 1.13, z), fov: 44, glide: Infinity }, true);
            await lab.until(() => useOffered()?.verb === 'Talk', 72, 'No porch conversation');
            useOffered()!.use();
          }
          if (frame === 552) {
            const words = document.querySelector('#neighbour-choices span')?.textContent;
            if (!words?.includes('stone') || useOffered()?.verb !== 'Leave')
              throw Error('The elder did not stay to talk ' + words);
            moments.push(await lab.screenNow('Meeting the woodcutter'));
            useOffered()!.use();
          }
          await lab.step(2);
          if (frame >= 390 && frame < 552 && !neighbours.get('wagon:elder')?.cue) {
            const guest = neighbours.get('wagon:elder');
            throw Error('Lost porch visitor ' + JSON.stringify({ frame, phase: w.phase, registered: !!guest,
              x: hero.pos.x, z: hero.pos.z, prompt: useOffered()?.verb, turn: man.rotation.y }));
          }
          if (film) await capture();
          handle.getWorldPosition(pin);
          if (frame) {
            const distance = pin.distanceTo(last);
            if (frame < 390) {
              travel += distance;
              if (distance < 0.0001) rest++;
            } else if (frame > 422 && frame < 552 && distance > 0.0001) {
              throw Error('Grindstone moved ' + distance.toFixed(6) + ' m while the elder listened at ' + frame);
            } else if (frame > 552) resumed += distance;
          }
          last.copy(pin);
          L.vis.localToWorld(fistAxisLocal(L, CRANK.radius / scale, at));
          crank = Math.max(crank, at.distanceTo(pin));
          R.vis.localToWorld(fistAxisLocal(R, STICK_RADIUS / scale, at));
          cane = Math.max(cane, at.distanceTo(stick));
          if (frame === 32 || frame === 290) moments.push(await lab.screenNow('Grindstone ' + frame));
        }
      } finally { stageCamera(null, true); }
      if (resumed < 0.15) throw Error('The elder never resumed sharpening');
      const text = '678 frames, crank travel ' + travel.toFixed(2) + ' m + ' + resumed.toFixed(2) + ' m, rest ' + rest +
        ' frames, maximum cane / crank error ' + (cane * 1000).toFixed(2) + ' / ' + (crank * 1000).toFixed(2) + ' mm';
      if (!(travel > 2 && rest > 24 && cane < 0.003 && crank < 0.003)) throw Error(text);
      return { text, moments, problems: [] };
    }
    if (walk && !film) await checkMap('region');
    const { roomReady, roomHanded } = await import('../../../../src/game/roomsAhead');
    const edge = () => [hero.pos.x, hero.pos.z, G.arena.room, roomReady('castle'), roomHanded('castle'),
      G.arena.roomIsBuilt('castle'), !!G.arena.rooms.castle?.painting].join(',');
    let approaching = 0;
    for (let i = 0; i < 210 * 30 && wagonTrip(); i++) {
      const { phase, z, time, encountered } = w;
      if (phase === 'delivered') break;
      if (phase === 'lost') lost = true;
      if (lost && phase === 'escort') throw Error('Failed quest resumed');
      const ward = G.arena.room === 'castle';
      if (phase === 'arrival' && !ward) {
        await window.__labProgress?.('Bridge handover ' + edge());
        hero.walkTo = hero.pos.clone().set(roadX(-11) + 1.25, 0, -11.2);
        lab.drawing = false;
        if (!await untilInRealTime(lab, () => G.arena.room === 'castle', 360)) {
          return { text: lines.join('\n'), problems: ['Missed bridge at ' + edge()], moments };
        }
        previous = global();
        continue;
      }
      if (walk && !ward && z < 4 && ++approaching % 90 === 0) {
        await window.__labProgress?.('Approaching bridge ' + edge());
        if (approaching > 270) return { text: lines.join('\n'), problems: ['Stuck on approach ' + edge()], moments };
      }
      const intro = wagonOpeningTime() ?? -1;
      if (phase === 'departure' && (!team?.visible || !greeter?.visible)) {
        throw Error('A member of the party vanished during the departure at ' + intro);
      }
      const cue = wagonLine(intro);
      const label = phase === 'departure' && wagonOpeningTime() === -1 ? 'Meeting Rowan'
        : intro >= 15.86 && intro < 17.24 ? 'Nod'
        : intro >= 0 && (intro < SET_OUT || cue) ? cue?.take ?? 'Introduction'
        : phase === 'departure' ? G.arena.room ? 'Highlands' : time < 2 ? 'Wardenhollow' : 'East road'
        : ward ? wagonNotice().caption ? wagonNotice().caption.startsWith('Thank') ? 'Gratitude' : 'Thanks'
          : time < 5.6 ? 'Bridge'
          : hero.pos.z < 28.8 ? 'Passage' : gateOpen ? 'Gate' : 'Inspection'
        : phase === 'ambush' ? RAIDS[encountered - 1].name : w.waiting ? 'Waiting' : phase + w.cleared;
      const first = phase === 'ambush' ? 1.8 : label === 'Highlands' ? 5.95 : label === 'East road' ? 2.6 : 0.9;
      const delay = cue?.take === 'easy' ? 1.7 : 1.26;
      const due = label === 'Nod' ? intro >= 16.34 : cue ? intro > cue.at + delay
        : label === 'Gratitude' ? activeWagonTake() === 'home' : time > first;
      const picture = !seen.has(label) && (label === 'Meeting Rowan' || due)
        && (label !== 'Waiting' || paused > 36);
      let aim: typeof hero.pos | undefined;
      if (bow && film && phase === 'ambush' && encountered === 1) follow = 43;
      const recording = film && (bow ? follow > 0
        : canary ? phase === 'ambush' || phase === 'lost' : !approach || ward || z < -4);
      if (bow && recording) {
        follow--;
        const { x, z } = hero.pos, y = hero.model.root.position.y;
        stageCamera({ pos: hero.pos.clone().set(x + 3.2, y + 1.34, z - 1.65),
          look: hero.pos.clone().set(x, y + 1.09, z - 0.16), fov: 40, glide: Infinity }, true);
        filmingBow = true;
      } else if (filmingBow) {
        stageCamera(null, true);
        filmingBow = false;
      }
      lab.drawing = recording || picture || ward && !bow && i % 3 === 0;
      if (ward) {
        const gate = G.arena.roomOf('castle').group.getObjectByName('main gate bars');
        if (!gate?.children.length) throw Error('Missing grille');
        if (gate.position.y > 2.02) gateOpen = true;
        if (hero.pos.z < 28.85 && !gateOpen) throw Error('Walked through closed gate');
        if (hero.pos.z < 28.85 && hero.pos.z > 25) crossing = true;
        if (time > 48) break;
        if (!hero.inScene && i % 6 === 0) {
          const next = gateOpen ? 21 : walk ? 30 : 35;
          hero.walkTo = hero.pos.clone().set(8.26, 0, next);
        }
      } else if (phase === 'escort' && i % 6 === 0) {
        if (canary && z < 135 && paused < 72) {
          hero.walkTo = hero.pos.clone().set(roadX(141) + 2, 0, 141);
          if (w.waiting) paused += 6;
        } else if (!walk && !encountered) {
          // Continue on the escort's side after control returns. Crossing
          // through the shafts here obscures the actual camera handoff.
          const at = z - 2.8 / Math.hypot(1, roadSlope(z));
          const slope = roadSlope(at), gap = 1.66 / Math.hypot(1, slope);
          hero.walkTo = hero.pos.clone().set(roadX(at) - gap, 0, at + slope * gap);
        } else {
          const at = z - (walk ? 3.5 : 0.85);
          hero.walkTo = hero.pos.clone().set(roadX(at) + (walk ? 0 : 2), 0, at);
        }
      }
      if (phase === 'ambush') {
        const band = G.enemies.filter(e => trialFoe(e) && e.alive && (e.type === 'brigand' || e.type === 'outlaw'));
        if (!TRIAL.on) throw Error('Missed interception');
        if (band.some(e => e.invulnerable)) throw Error('A raider cannot be struck');
        if (encountered > checked) {
          const raid = RAIDS[checked];
          const nearest = Math.min(...band.map(e => z - e.pos.z));
          const count = walk ? 1 + Math.min(raid.bows, 1) : raid.melee + raid.bows;
          if (band.length !== count || nearest < 22 ||
              band.some(e => hero.pos.z - e.pos.z < 22)) throw Error('Raider appeared too close or behind');
          lines.push('Ambush ' + (++checked) + ' starts ' + nearest.toFixed(1) + ' m ahead, ' + count + ' foes');
        }
        if (canary) {
          // Step behind the tailboard. Standing up the road intercepts the
          // approaching looter and legitimately draws him away from the wagon.
          hero.walkTo = hero.pos.clone().set(roadX(103) + 2, 0, 103);
          hero.life = hero.healthCap;
          if (time > 18 && w.health === 100) break;
        } else {
          // Keep a steady aim until release. Nockshot only fires on button up.
          if (!target?.alive) {
            if (target) defeated++;
            target = band.sort((a, b) => a.pos.distanceTo(hero.pos) - b.pos.distanceTo(hero.pos))[0];
          }
          if (target) {
            aim = target.pos.clone();
            aim.y += 1;
            // Circle the tailboard if a shot is blocked by the cargo.
            if (time > 3.5 && i % 12 === 0) {
              const back = z + 2.6;
              const x = roadX(back) + 2.6 * Math.cos(time * 0.92);
              hero.walkTo = hero.pos.clone().set(x, 0, back + Math.sin(time * 0.92));
            }
          }
        }
      }
      if (picture && hasWagonReward()) throw Error('Early reward');
      const site = sites[0];
      const inspect = walk && !film && site && ward === (sites.length === 1)
        && hero.pos.z <= site.at && !aim;
      if (inspect) {
        lab.drawing = true;
        stageCamera({
          pos: hero.pos.clone().fromArray(site.eye), look: hero.pos.clone().fromArray(site.aim),
          fov: 60, glide: Infinity,
        }, true);
      }
      const draw = hero.cls.id === 'ranger';
      const skip = canary && phase === 'departure' && (intro > 1.35 || time > 1.35);
      await lab.step(2, () => aim ? { m0: !draw || time % 1.4 < 0.67, aim } : skip ? { keys: ['e'] } : {},
        draw && aim ? shoulder : bow ? carrying : canary && phase === 'escort' ? turning : undefined);
      const now = global();
      if (departure && phase === 'departure') {
        const shade = frameDarkened();
        if (intro >= 0 && shade > 0.001) throw Error('Still fading during Odo’s introduction');
        if (intro < 0 && shade < previousShade && shade > 0.01) {
          if (previousShade - shade > 0.06) throw Error('Abrupt opening reveal');
          revealFrames++;
        }
        darkest = Math.max(darkest, shade);
        previousShade = shade;
        if (recording && G.arena.room === 'wagon' && w.phase === 'departure') {
          // The camera still frames both verges after the local origin changes.
          const grass = G.arena.village.meadow;
          const drawn = grass.children.some(m => ((m as Mesh).geometry as InstancedGeometry).instanceCount > 0);
          if (!grass.visible || !drawn) {
            throw Error('The village grass vanished at the arch at ' + w.time);
          }
          grassFrames++;
        }
      }
      const moved = Math.hypot(now[0] - previous[0], now[1] - previous[1]);
      if (hero.inScene) walked[ward ? time > 15 ? 'thanks' : 'bridge' : 'departure'] += moved;
      if (!canary && phase !== 'lost' && moved > 0.65) throw Error('Jumped ' + moved + ' at ' + label);
      previous = now;
      const cam = G.camera;
      if (canary && phase === 'lost' && !w.health && time > 0.4 && time < 3.45) {
        const face = team?.getObjectByName('provisions drover');
        if (!face || Math.hypot(face.position.x - cam.position.x, face.position.z - cam.position.z) > 2.6) {
          throw Error('Rowan outside the loss shot');
        }
        if (activeWagonTake() !== 'lost' || !wagonNotice().caption.includes('lost everything')) {
          throw Error('Lost the spoken reaction or caption at ' + time);
        }
        heardLoss = true;
      }
      if (canary && phase === 'departure') {
        if (time >= 4 || intro >= 4) throw Error('Did not skip the village departure');
        if (w.phase === 'escort') {
          if (G.arena.room !== 'wagon' || cam.position.z < w.z) throw Error('Skipped to the wrong view');
          lines.push('Skipped from village to road at ' + time.toFixed(2));
        }
      }
      if (!Number.isFinite(cam.fov) || !cam.matrixWorld.elements.every(Number.isFinite)) {
        throw Error('Invalid camera during ' + label + ' at ' + time);
      }
      if (label === 'Nod' && intro > 15.94 && intro < 17.17) {
        const distance = Math.hypot(cam.position.x - hero.pos.x, cam.position.z - hero.pos.z);
        if (distance < 1 || distance > 2.3) throw Error('Hero outside the reaction shot at ' + distance + ' m');
      }
      // Read the back buffer now. screenNow lets the browser present it,
      // after which a canvas read returns a black frame.
      if (recording && wagonTrip()) await capture();
      if (inspect) {
        await window.__labProgress?.(site.name + ' ' + edge());
        try { moments.push(await lab.screenNow(site.name)); }
        finally { stageCamera(null, true); }
        sites.shift();
      }
      if (departure && phase === 'escort' && time >= 8) {
        if (darkest < 0.99 || revealFrames < 36) throw Error('Missing gate fade: ' + [darkest, revealFrames]);
        lines.push('Gate reveal ' + revealFrames + ' frames at 30 fps');
        if (film && !grassFrames) throw Error('No filmed frames of the village from the road');
        if (film) lines.push('Village grass still drawn across ' + grassFrames + ' road frames');
        if (wagonNotice().caption) throw Error('Lingering conversation');
        const host = G.arena.roomOf('wagon').group.getObjectByName('Odo at the dispatch');
        const body = host?.children[0];
        if (!host?.visible || !body) throw Error('Odo vanished before reaching his shop');
        const { PARKED } = await import('../../../../src/game/wagonOpening');
        const distance = Math.hypot(body.position.x - roadX(PARKED), body.position.z - PARKED);
        if (distance < 10) throw Error('Odo stopped at the village gate');
        lines.push('Odo walked back toward the shop, ' + distance.toFixed(1) + ' m from the cart’s starting position');
        const missed = ['enter2', 'friend', 'cargo', 'warning', 'ask', 'leave2', 'easy'].filter(k => !seen.has(k));
        if (missed.length) return { text: lines.join('\n'), moments, problems: ['Missed dispatch lines ' + missed] };
        const village = G.arena.groupOf('village');
        const fill = village.getObjectByName('Meadow beyond the arch');
        if (!seen.has('Nod') || !seen.has('East road') || !seen.has('Highlands') || walked.departure < 6
          || G.arena.room !== 'wagon'
          || !village.visible || !fill || fill.visible || hero.inScene) throw Error('Incomplete gate crossing');
        lines.push('Walked ' + walked.departure.toFixed(2) + ' m through the gate onto the forest floor');
        return { text: lines.join('\n'), problems: [], moments };
      }
      if (picture) {
        const speaking = cue?.take ?? (label === 'Thanks' || label === 'Gratitude' ? 'home' : undefined);
        if (speaking && activeWagonTake() !== speaking) throw Error('Missing audio during ' + speaking);
        // Test the rendered head in world space while the road is still
        // offset beside the village. He addresses Odo, the escort, then the donkey.
        if (cue?.take === 'friend' || cue?.take === 'ask' || cue?.take === 'easy') {
          const head = team?.getObjectByName('provisions drover')?.getObjectByName('head pivot');
          const odo = G.arena.roomOf('wagon').group.getObjectByName('Odo at the dispatch')?.children[0];
          const halter = team?.getObjectByName('halter knot');
          if (!head || !odo || !halter) throw Error('Missing speakers during ' + cue.take);
          const at = head.getWorldPosition(hero.pos.clone());
          const listener = cue.take === 'friend' ? odo : cue.take === 'easy' ? halter : hero.obj;
          const to = listener.getWorldPosition(hero.pos.clone());
          const forward = head.localToWorld(hero.pos.clone().set(0, 0, 1)).sub(at);
          if (cue.take === 'easy' && forward.normalize().y > -0.16) {
            throw Error('Rowan never lowered his gaze to the halter');
          }
          const bearing = Math.atan2(to.x - at.x, to.z - at.z) - Math.atan2(forward.x, forward.z);
          const miss = Math.acos(Math.cos(bearing)) * 180 / Math.PI;
          lines.push('Rowan facing ' + cue.take + ' within ' + miss.toFixed(1) + ' degrees');
          if (!(miss < 17)) throw Error('Rowan looking away during ' + cue.take + ': ' + miss);
        }
        if (cue && wagonNotice().caption !== cue.text) {
          moments.push(await lab.screenNow(label));
          return {
            text: lines.join('\n'), moments,
            problems: ['Missing subtitle for ' + cue.take + ' at ' + intro + ' got ' + wagonNotice().caption],
          };
        }
        await window.__labProgress?.(label);
        const centre = load?.getWorldPosition(hero.pos.clone()) ?? hero.pos;
        if (label === 'Wardenhollow' || label === 'East road') {
          const lane = roadLines[0].line;
          if (G.arena.room || !lane.some(([x, z]) => Math.hypot(centre.x - x, centre.z - z) < 0.42)) {
            throw Error('Off the cobbles at ' + [label, centre.x, centre.z, hero.pos.x, hero.pos.z, G.arena.room]);
          }
        } else if (!walk && !ward && phase !== 'departure' && Math.hypot(centre.x - w.x, centre.z - w.z) > 2) {
          throw Error('Cargo left the wagon');
        }
        if (ward) lines.push('Bridge ' + hero.pos.z.toFixed(2) + ' wagon time ' + deliveryTime());
        seen.add(label);
        lines.push(label + ' ' + z.toFixed(2) + ' cargo ' + w.health + ' hp ' + hero.life);
        moments.push(await lab.screenNow(label));
      }
    }
    if (canary && lost) {
      lines.push('Turn back ' + reversal + ' poses, peak inward thigh angle ' + crossed.toFixed(2) + '°');
      if (!reversal || !(crossed <= 30.01)) throw Error('Invalid stride in the turn back: ' + crossed);
      if (!paused || !heardLoss || w.health || hasWagonReward() || wagonTrip()) throw Error('Failed escort survived');
      lines.push('Wagon destroyed. Returned to the village without a reward.');
    }
    if (wagonTrip() && w.phase !== 'delivered') {
      const where = G.enemies.filter(e => trialFoe(e) && e.alive && (e.type === 'brigand' || e.type === 'outlaw'))
        .map(e => [e.brain.looting, e.pos.x, e.pos.z, e.action?.name].join(','));
      return {
        text: lines.join('\n'), moments,
        problems: ['Stalled at ' + [w.phase, w.z, hero.pos.x, hero.pos.z, w.health, w.cleared, defeated, ...where]],
      };
    }
    lab.drawing = true;
    const landed = () => canary ? !G.arena.room : G.arena.room === 'castle';
    if (w.phase === 'lost' && !canary) return {
      text: lines.join('\n'), problems: ['Lost after ' + defeated + ' kills, cargo ' + w.health], moments,
    };
    if (!await untilInRealTime(lab, landed, 1400)) throw Error('Wrong landing ' + G.arena.room);
    if (canary ? !lost : w.phase !== 'delivered' || checked !== RAIDS.length || !crossing) {
      throw Error('Wrong outcome ' + [w.phase, w.health, checked, crossing]);
    }
    if (hasWagonReward() !== (!walk && !canary) || TRIAL.on || G.enemies.some(trialFoe)) {
      throw Error('Reward or cleanup');
    }
    for (let i = 0; i < (film ? 108 : 6); i++) {
      await lab.step(2);
      if (!bow) await capture();
    }
    if (!walk && !canary) {
      lines.push('Walked during scenes ' + JSON.stringify(walked));
      if (walked.departure < 6 || walked.bridge < 4 || walked.thanks < 2 ||
          !seen.has('Thanks') || !seen.has('Gratitude') ||
          !wagonNotice().reward.includes('15% off') || wagonNotice().caption) {
        throw Error('Incomplete ending ' + JSON.stringify([walked, wagonNotice()]));
      }
    }
    moments.push(await lab.screenNow(w.phase));
    if (walk && !film) {
      if (sites.length) throw Error('Missed road views ' + sites.map(s => s.name));
      await checkMap('castle');
      let last = global();
      for (let tick = 0; tick < 420 && G.arena.room === 'castle'; tick++) {
        if (tick % 6 === 0) hero.walkTo = hero.pos.clone().set(GATE.x + 1, 0, BANK + 3);
        lab.drawing = tick % 4 === 0;
        await lab.step(2);
        const now = global();
        if (Math.hypot(now[0] - last[0], now[1] - last[1]) > 0.65) throw Error('Jump on return bridge');
        last = now;
      }
      lab.drawing = true;
      await lab.step(8);
      const home = wagonTrip();
      if (G.arena.room !== 'wagon' || !home?.returning || home.escort || hasWagonReward()) {
        throw Error('Missed road home at ' + [G.arena.room, hero.pos.x, hero.pos.z]);
      }
      (await import('../publicRoad')).checkPublicCard();
      lines.push('Walked back onto the road without a quest prompt');
      moments.push(await lab.screenNow('Road home'));
    }
    lines.push(w.phase + ', reward ' + hasWagonReward() + ', cargo ' + w.health);
    if (samples) lines.push('Draw shoulder peak excess across ' + samples + ' samples, fixed ' + fixed.toFixed(2)
      + '°, with actual shoulder retraction ' + moving.toFixed(2) + '°');
    if (walk && outside.size) return { text: lines.join('\n'), problems: ['Walk ranges: ' + [...outside]], moments };
    if (bow) {
      lines.push('Ambushes ' + volleys.size + ', '
        + [...peaks].map(([name, n]) => name + ' ' + n.toFixed(2) + '°').join(', '));
      lines.push('Between shots ' + between + ' poses, left shoulder peak ' + betweenPeak.toFixed(2) + '°');
      if (volleys.size !== RAIDS.length || samples < 60 || between < 60 || film && frames < 60) {
        throw Error('Incomplete bow check');
      }
      if (!(betweenPeak <= 5)) outside.add('shoulderL.excess between shots');
      if (outside.size) return { text: lines.join('\n'), problems: ['Outside bow ranges: ' + [...outside]], moments };
    }
    return { text: lines.join('\n'), problems: [], moments };
  } finally {
    if (filmingBow) stageCamera(null, true);
    holdHour(hour);
    lab.drawing = drawing;
    await lab.reduceMotion(true);
    await effects?.finish(frames);
  }
}
