// Like the Guardian's Deep, a private village encounter. A partner's
// damage and a regular run's loot, clock and votes never cross into it.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { on } from '../events';
import { sfx } from '../core/audio';
import { wagonRewardSound } from '../core/sounds/highroad';
import { betaOn, onBetaChange } from '../core/betaFeatures';
import { settleCamera, stageCamera, stagedOn } from '../core/renderer';
import { GATE_WALK, leavingZ, RAIDS, raidPositions, roadX } from '../data/wagon';
import { escortDelivery, escortThanks } from '../world/castle/bayQueue';
import { DELIVERY, freightAt } from '../world/castle/freightRoute';
import { besideGate, gateView } from '../world/castle/gateView';
import { GATE } from '../data/castlePlan';
import { WagonWalk } from './wagonWalk';
import type { Enemy } from '../entities/enemy';
import { spawnEnemy } from '../entities/spawner';
import { setRaidTarget } from '../entities/foes/raidCargo';
import { clearBurns } from '../combat/burn';
import { clearProjectiles } from '../combat/projectiles';
import { markFoeGridDirty } from '../world/foeGrid';
import type { WagonStage } from '../world/castle/wagonStage';
import { banner } from '../ui/hud';
import { wagonCaption, wagonComplete } from '../ui/wagon';
import { enterWard, gateOffset, highroad, joinHighroad, town } from './highroad';
export { walkHighroad } from './highroad';
import { leaveRoom, placeHero, roomOpeningNow } from './rooms';
import { roomReady } from './roomsAhead';
import { SceneCamera } from './sceneCamera';
import { skipHeld, skipShown } from './sceneSkip';
import { showUi } from './trialRise';
import { TRIAL } from './trialState';
import { atHandover, waitForEscort, WagonTrip } from './wagonTrip';
import { grantWagonReward, hasWagonReward } from './wagonReward';
import { CRIES, SET_OUT, THANKS_END } from '../data/wagonSpeech';
import { WagonAlarm } from './wagonAlarm';
import { ForestHunt } from './forestHunt';
import { stopWagonVoices, wagonVoice, waitingForWagonVoices, warmWagonVoices } from '../audio/wagon';
import { PARKED, waitByCart, WagonOpening } from './wagonOpening';

interface Escort {
  woods: ForestHunt;
  trip: WagonTrip;
  stage: WagonStage;
  band: Set<Enemy>;
  scene: SceneCamera | null;
  walk?: WagonWalk;
  thanks?: number;
  alarm?: WagonAlarm;
  failure?: SceneCamera;
  heldOnLoss?: boolean;
  opening?: WagonOpening;
  inTown?: Enemy[];
  wave: number;
  bridge?: { began: number; pause: number; passage?: boolean };
}

let escort: Escort | null = null;
let promised = false;
let parked: WagonStage | undefined;
export const wagonPending = () => promised;
export const canEscort = () => betaOn('castle') && !promised && !escort && G.arena.room === 'merchant';
const eye = new Vec3(), look = new Vec3();
export const wagonTrip = () => escort?.trip;
export const wagonOpeningTime = () => escort?.opening?.time;

function beginShot(f: Escort) {
  f.scene = new SceneCamera();
  if (!f.opening) f.scene.begin();
  const v = G.player.vel.clone();
  G.player.seize(f.opening ? SET_OUT + 28 : 16);
  G.player.vel.copy(v);
  G.player.walkTo = null;
  G.player.inScene = true;
  f.walk = new WagonWalk(G.player, f.thanks === undefined ? GATE.x : 6.65);
  G.player.sceneStep = f.walk.step;
  G.player.sceneLook = f.walk.look;
  showUi(false);
  skipShown(true);
}

function endShot(f: Escort) {
  if (!f.scene) return;
  f.scene.end(0.85);
  f.scene = null;
  f.opening = undefined;
  f.stage.conversation();
  stopWagonVoices();
  G.player.seizedUntil = -1;
  G.player.sceneStep = null;
  G.player.sceneLook = null;
  f.walk = undefined;
  wagonCaption();
  escortThanks();
  G.player.inScene = false;
  showUi(true);
}

function departure(f: Escort, dt: number) {
  const t = f.trip.time;
  if (f.opening) {
    f.opening.time += dt;
    f.opening.meet(f.stage, f.scene!, G.player.pos, dt);
    if (t > 3.2) {
      f.stage.conversation();
      f.opening = undefined;
    }
  }
  // The axle travels from the east gate to the first bend at walking speed.
  // The player joins from the side of the road and stays off the shafts.
  const z = leavingZ(t);
  const x = roadX(z);
  if (!G.arena.room && gateOffset(G.player.pos.x, G.player.pos.z).inside <= 0) {
    joinHighroad();
    f.scene!.translate(-town.x, -town.z);
  }
  const ox = G.arena.room ? 0 : town.x, oz = G.arena.room ? 0 : town.z;
  f.stage.drive(z, dt, t + SET_OUT, null);
  // Let Rowan pass the escort before matching the cart's stride.
  const ax = x + ox, az = z + oz;
  f.walk!.depart(dt, ax, az, t);
  const u = t / GATE_WALK;
  if (t < 2.95) f.scene!.follow(17, eye.set(ax + 4.75, 1.93, az - 3.85),
    look.set(ax + 1.1, 1.17, az - 1.55), 49, dt);
  else f.scene!.follow(0, eye.set(ax - 4.4, 3.6 + 0.48 * u, az + 0.7 + u * 2.35),
    look.set(ax + 0.72 + 0.68 * u, 1.14, az - 1.02 - u * 0.4), 59, dt);
}

/** The village has its own enemy array entries (training dummies).
 * Keep road actors in the scenery behind the player, out of that
 * simulation, until crossing back. Never refill the cart or reroll a raid. */
function stepInside(f: Escort) {
  const held: Enemy[] = [];
  f.inTown = held;
  const wolf = f.woods.wolf;
  for (const foe of G.enemies.slice()) {
    if (foe !== wolf && !f.band.has(foe)) continue;
    G.enemies.splice(G.enemies.indexOf(foe), 1);
    held.push(foe);
    f.stage.group.add(foe.obj);
  }
  f.woods.pause();
  markFoeGridDirty();
  clearProjectiles();
  clearBurns();
  TRIAL.on = false;
}

function resumeRoad(f: Escort) {
  if (!f.inTown) return;
  for (const foe of f.inTown) {
    G.scene.add(foe.obj);
    G.enemies.push(foe);
  }
  markFoeGridDirty();
  f.inTown = undefined;
}

function clearBand(f: Escort) {
  resumeRoad(f);
  const wolf = f.woods.leave();
  if (wolf) f.band.add(wolf);
  for (const foe of f.band) {
    delete foe.brain.trial;
    const i = G.enemies.indexOf(foe);
    if (i < 0) continue; // already taken by the normal death queue
    G.enemies.splice(i, 1);
    foe.dispose();
  }
  f.band.clear();
  markFoeGridDirty();
  clearProjectiles();
  clearBurns();
}

function finish() {
  if (!escort) return;
  const f = escort;
  escort = null;
  if (f.failure && stagedOn(f.failure.staged)) stageCamera(null, true);
  if (f.heldOnLoss) G.player.seizedUntil = -1;
  f.stage.onFoot();
  endShot(f);
  if (f.trip.escort) {
    f.stage.conversation();
    stopWagonVoices();
    wagonCaption();
  }
  setRaidTarget(null);
  clearBand(f);
  TRIAL.on = false;
  if (!G.player.alive && G.mode === 'menu') G.player.raise(1);
}

const villageOdo = () => (G.arena?.rooms?.wagon as WagonStage | undefined)?.greeter;

// The promise and introduction both precede the road room. Disabling the
// beta there must also put the waiting team away, even while paused.
onBetaChange(() => {
  if (betaOn('castle')) return;
  villageOdo()?.hide();
  cancelPromise();
  finish();
});

on('roomLeft', (id, _quiet, viaRoad) => {
  if (viaRoad && id === 'wagon' && escort?.trip.escort &&
      (escort.trip.phase === 'escort' || escort.trip.phase === 'ambush')) {
    stepInside(escort);
    return;
  }
  if (id === 'wagon' || id === 'castle' && escort?.bridge) finish();
  if (id.startsWith('castle')) escortDelivery();
});
on('roomEntered', (id, from) => {
  if (id !== 'castle' || from !== 'wagon' || escort?.trip.phase !== 'arrival') return;
  const f = escort;
  const bridge = f.bridge = { began: G.time, pause: 0 };
  f.trip.time = 0;
  if (f.trip.escort) {
    escortDelivery(() => G.time - bridge.began - bridge.pause - 31);
    beginShot(f);
  }
});

function crossBridge(f: Escort, dt: number) {
  const { trip, bridge } = f;
  if (!bridge) return;
  trip.time += dt;
  const hero = G.player.pos;
  const time = G.time - bridge.began - bridge.pause - 31;
  if (f.scene && f.thanks === undefined && !bridge.passage) {
    finishWarning(f, dt);
    if (trip.time >= 5.6 || skipHeld()) endShot(f);
    else {
      const axle = freightAt(time);
      f.walk!.bridge(dt, GATE.x, axle.az, trip.time);
      if (trip.time < 2.8) {
        // Let the procession cross a fixed frame. A long glide from the
        // overhead view was still accelerating when the next angle cut in.
        f.scene.follow(0, eye.set(GATE.x - 5.55, 3.08, 40.35),
          look.set(GATE.x, 1.1, 42.8), 55, dt);
      } else {
        const frame = freightAt(-27.15);
        f.scene.follow(1, eye.set(GATE.x - 4.7, 4.38, frame.az + 4.2),
          look.set(GATE.x, 1.32, frame.az - 2.3), 59, dt);
      }
    }
  }
  if (trip.escort && time < 0.5) {
    const axle = freightAt(time);
    trip.waiting = waitForEscort(axle.az, hero.z, trip.waiting);
    if (trip.waiting) bridge.pause += dt;
    // Only take the shot if the player is beside Rowan as the guard lifts
    // the grille. A skip returns control without jumping the hero inside.
    if (bridge.passage === undefined && time >= DELIVERY.admitted - 1.6) {
      bridge.passage = besideGate(hero.x, hero.z);
      if (bridge.passage) beginShot(f);
    }
    if (bridge.passage && f.scene) {
      if (skipHeld() || trip.waiting) {
        bridge.passage = false;
        endShot(f);
      } else {
        const hold = time > DELIVERY.admitted + 1.12 && time < DELIVERY.admitted + 2.6;
        const shot = gateView(time, hold ? freightAt(DELIVERY.admitted + 1.12).az : axle.az);
        // Bring the bridge stride slightly in from the gate's stone jamb.
        f.walk!.bridge(dt, GATE.x - 0.11, axle.az, time - DELIVERY.admitted + 1.6);
        eye.set(shot.x, shot.y, shot.z);
        look.set(GATE.x + 0.12, 1.18, shot.lookZ);
        // A direct cut, never a glide through the roof or its sentry.
        if (shot.behind && f.scene.showing !== 4) f.scene.put(4, eye, look, 58);
        else if (shot.behind) f.scene.follow(4, eye, look, 58, dt);
        else f.scene.follow(5, eye, look, 55, dt);
      }
    }
  }
  if (trip.escort) {
    if (time < 0.5) return;
    bridge.pause += dt;
    if (f.thanks === undefined) {
      if (hero.z > GATE.z - 3 || Math.hypot(hero.x - 6.12, hero.z - 18.6) > 6) {
        if (bridge.passage) {
          bridge.passage = false;
          endShot(f);
        }
        return;
      }
      f.thanks = -0.8;
      warmWagonVoices();
      beginShot(f);
    }
    if (f.thanks < 0 && !skipHeld() && waitingForWagonVoices(dt)) return;
    const t = f.thanks += dt;
    escortThanks(hero, Math.max(0, t));
    // Leave the right side clear for the donkey and walk out of the gate
    // alongside Rowan. Face him as he acknowledges the escort.
    const side = f.walk!.side;
    f.walk!.thanks(dt, t);
    // Start with the two of them and the load safe inside. Cut on his breath
    // to the merchant, then widen as he watches the hero walk into the ward.
    if (t < 1.27) f.scene!.follow(1, eye.set(9.84, 2.12, 14.96),
      look.set(6.1, 1.26, 18.54), 50, dt);
    else if (t < THANKS_END) f.scene!.follow(2, eye.set(6.12 + side * 0.53, 1.66, 16.49),
      look.set(6.12, 1.49, 18.61), 39, dt);
    // Make the player's own view the last cut. A crane behind Rowan
    // enters the gatehouse and a half-turn back to play dips to black.
    else if (stagedOn(f.scene!.staged)) {
      settleCamera(hero);
      stageCamera(null, true);
    }
    if (t >= 0) {
      wagonVoice(t < THANKS_END ? 'home' : undefined, t);
      wagonCaption(t < 1.58 ? 'Thank you, my friend.' : t < 2.94 ? 'Odo and the other merchants'
        : t < THANKS_END ? 'will give you fifteen percent off from now on.' : '');
    }
    if (t < THANKS_END + 0.8 && !skipHeld()) return;
  } else if (hero.z > GATE.z - 3) return;
  trip.phase = 'delivered';
  finish();
  if (!trip.escort) return;
  const repeat = hasWagonReward();
  grantWagonReward();
  wagonRewardSound();
  wagonComplete(repeat);
}

/** Accept at Odo's counter. The player walks from his door to the gate. */
export function acceptWagon() {
  if (!canEscort()) return;
  promised = true;
  leaveRoom();
  warmWagonVoices();
  banner('The Last Wagon', 'Meet Rowan at the east gate');
}

function cancelPromise() {
  if (promised) stopWagonVoices();
  promised = false;
  parked?.onFoot();
  parked = undefined;
}

function meetRowan(dt: number) {
  if (G.mode !== 'menu' || G.arena.place !== 'village') {
    cancelPromise();
    return;
  }
  if (G.arena.room || G.arena.hallShown || !roomReady('wagon')) return;
  const stage = G.arena.roomOf('wagon') as WagonStage;
  const { inside, across } = gateOffset(G.player.pos.x, G.player.pos.z);
  if (!stage.group.visible) return;
  // Pose the whole party on the first visible frame, even from across town.
  if (parked === stage && inside > 23) return;
  waitByCart(stage, G.player.pos, dt, parked !== stage);
  parked = stage;
  if (inside > 11.4 || Math.abs(across) > 3.2 || G.player.inScene || G.menuOpen || roomOpeningNow()) return;
  promised = false;
  parked = undefined;
  begin(true);
}

function begin(contract = false, returning = false) {
  const trip = new WagonTrip(contract, returning);
  const gear = Object.values(G.player.equipped);
  const wave = Math.min(16, 1 + Math.floor(gear.reduce((n, i) => n + i.ilvl, 0) / Math.max(1, 2 * gear.length)));
  const stage = G.arena.roomOf('wagon') as WagonStage;
  escort = { trip, stage, band: new Set(), wave, scene: null, woods: new ForestHunt(stage, wave) };
  if (!trip.escort) {
    stage.onFoot();
    TRIAL.on = true;
    return;
  }
  escort.opening = new WagonOpening();
  beginShot(escort);
  setRaidTarget(e => {
    if (trip.phase !== 'ambush' || !e.brain.looting) return null;
    const h = G.player.pos;
    if (Math.hypot(h.x - e.pos.x, h.z - e.pos.z) < 2.45) return null;
    return { x: trip.x + Math.sign(e.pos.x - trip.x) * 0.36, z: trip.z };
  }, () => {
    trip.strike();
    sfx.crumble();
  });
}

function ambush(f: Escort) {
  const { z, escort, raidIndex: index } = f.trip;
  const raid = RAIDS[index];
  if (escort) {
    if (f.alarm) f.alarm.nextRaid(f.trip.health);
    else f.alarm = new WagonAlarm(f.trip.health);
  }
  for (const { x, z: at, bow, looting } of raidPositions(index, G.player.pos.z, escort, f.trip.returning)) {
    const pos = new Vec3(x, 0, at);
    const facing = Math.atan2(f.trip.x - x, z - at);
    const e = spawnEnemy(bow ? 'outlaw' : 'brigand', pos, {
      wave: escort ? f.wave + 4 : f.wave, lifeMult: escort ? 1.45 : 1, facing, training: false, staged: true,
    });
    // Staging skips the magical rise and its usual end-of-rise unlock.
    // A highwayman reaches the road on foot, vulnerable from his first step.
    e.invulnerable = false;
    e.brain.trial = 1;
    e.brain.looting = looting ? 1 : 0;
    f.band.add(e);
  }
  banner(raid.name, escort ? 'Bandits ahead · Guard the supplies' : 'Bandits ahead');
}

function react(f: Escort, dt: number) {
  const { alarm, trip, stage } = f;
  if (!alarm) return;
  const fighting = trip.phase === 'ambush';
  // The word Rowan is saying belongs to the line, not the bandit's
  // lifetime. Let the last syllable, lip pose and subtitle end together.
  if (!fighting && trip.phase !== 'lost' && !alarm.alarm) {
    alarm.step(dt, trip.health, Infinity, false, false, false);
    return;
  }
  let range = Infinity, target = G.player.pos, archer = false;
  for (const e of f.band) if (fighting && e.alive) {
    const distance = Math.hypot(e.pos.x - trip.x, e.pos.z - trip.z);
    if (distance < range) {
      range = distance;
      target = e.pos;
    }
    if (e.type === 'outlaw') archer = true;
  }
  alarm.step(dt, trip.health, range, archer, trip.phase === 'lost', fighting);
  const cry = alarm.alarm;
  // Look back to the load when it breaks, or appeal to the escort for help.
  const focus = cry === 'lost' ? trip : cry === 'please' ? G.player.pos : target;
  if (fighting || cry === 'lost' || cry === 'please') {
    alarm.hero.x = focus.x;
    alarm.hero.z = focus.z;
  }
  if (cry === 'lost' && !trip.health) {
    // He looks over the outside shoulder towards the nearest corner of
    // the broken load. Keep his eyes and the camera clear of the donkey.
    const driver = stage.driver;
    const theta = driver.rotation.y, x = Math.cos(theta), z = -Math.sin(theta);
    const p = driver.position;
    alarm.hero.x = p.x + 0.18 * x + 2.1 * z;
    alarm.hero.z = p.z + 0.18 * z - 2.1 * x;
    if (!f.failure) {
      f.failure = new SceneCamera();
      f.failure.begin();
      const y = p.y + 1.39;
      f.failure.put(19, eye.set(p.x + 1.77 * x + z, y + 0.24, p.z + 1.77 * z - x),
        look.set(p.x - 0.20 * x, y, p.z - 0.20 * z), 43);
      G.player.walkTo = null;
      f.heldOnLoss = G.player.seize(CRIES.lost.end);
    }
  }
  stage.conversation(cry ? alarm : undefined);
  wagonCaption(cry ? CRIES[cry].text : '');
  wagonVoice(cry, alarm.elapsed);
}

// The last cry can span the arch in either direction. The camera shot
// outlasts the recording. Remove its text with the last spoken syllable.
function finishWarning(f: Escort, dt: number) {
  const alarm = f.alarm;
  if (!alarm?.alarm) return;
  alarm.step(dt, f.trip.health, Infinity, false, false, false);
  wagonVoice(alarm.alarm, alarm.elapsed);
  if (!alarm.alarm) {
    f.stage.conversation();
    wagonCaption();
  }
}

/** Called before the hero moves, after entering and leaving rooms. */
export function updateWagon(dt: number) {
  const returning = highroad(promised || escort?.trip.phase === 'departure') === 'returning';
  if (!betaOn('castle')) return;
  // The village remains on view behind the cart. Odo keeps his own pace,
  // even if the player skips the dialogue or walks back through the arch.
  if (G.mode !== 'menu' || G.arena.room === 'merchant') villageOdo()?.hide();
  else villageOdo()?.stepHome(dt);
  if (promised) meetRowan(dt);
  if (escort?.inTown && G.mode === 'menu' && G.arena.place === 'village') {
    if (G.arena.room !== 'wagon') {
      if (G.arena.room || G.arena.hallShown) return;
      const { x, z } = G.player.pos;
      const { trip, stage } = escort;
      trip.byVillage(dt, gateOffset(x, z).inside);
      finishWarning(escort, dt);
      stage.drive(trip.z, dt, trip.clock + SET_OUT, trip.waiting ? eye.set(x - town.x, 0, z - town.z) : null);
      return;
    }
    resumeRoad(escort);
    TRIAL.on = true;
  }
  if (returning) {
    finish();
    escortDelivery();
    begin(false, true);
  }
  if (escort?.bridge && G.arena.room === 'castle' && G.mode === 'menu') {
    crossBridge(escort, dt);
    return;
  }
  const leaving = escort?.trip.phase === 'departure' && !G.arena.room;
  if (G.mode !== 'menu' || (leaving ? G.arena.room || G.arena.hallShown : G.arena.room !== 'wagon')) {
    finish();
    return;
  }
  if (roomOpeningNow()) return;
  if (!escort) begin();
  const f = escort!, { trip, stage } = f;
  const was = trip.phase, encounters = trip.encountered;
  let enemies = 0;
  for (const e of f.band) if (e.alive) enemies++;
  const skipped = was === 'departure' && !!f.scene && skipHeld();
  if (f.opening && f.opening.time < SET_OUT && !skipped) {
    const intro = f.opening;
    const { inside, across } = gateOffset(G.player.pos.x, G.player.pos.z);
    const hx = roadX(PARKED) + town.x, hz = PARKED + town.z;
    if (intro.time < 0) {
      intro.meet(stage, f.scene!, G.player.pos, dt);
      const near = f.walk!.approach(dt, across, inside, hx, hz, intro.time);
      if (near && intro.revealed && !waitingForWagonVoices(dt)) intro.time = 0;
      return;
    }
    intro.time = Math.min(SET_OUT, intro.time + dt);
    intro.meet(stage, f.scene!, G.player.pos, dt);
    stage.drive(PARKED, dt, intro.time);
    f.walk!.approach(dt, across, inside, hx, hz, intro.time);
    return;
  }
  if (skipped) {
    stage.greeter.leave(town);
    stage.conversation();
  }
  const handover = atHandover(G.player.pos.z) && roomReady('castle');
  trip.step(dt, G.player.pos, G.player.alive, enemies, skipped, handover);
  if (trip.phase === 'departure') {
    departure(f, dt);
    return;
  }
  if (was === 'departure' && (skipped || !G.arena.room)) {
    // A skip can happen on either side of the arch. placeHero applies the
    // staged camera immediately, before endShot starts the glide back.
    if (!G.arena.room) joinHighroad();
    f.scene!.put(2, eye.set(trip.x - 3.5, 5.2, trip.z + 4.24), look.set(trip.x, 0.8, trip.z - 2.5), 56);
    placeHero({ x: trip.x - 1.4, z: trip.z - 1.25, facing: 2.22 });
  }
  // Do not count the part skipped at the arch as a single stride or wheel turn.
  if (trip.encountered > encounters) ambush(f);
  if (was !== trip.phase) {
    endShot(f);
    if (trip.phase === 'escort') {
      if (was === 'departure') warmWagonVoices(true);
      TRIAL.on = true;
      if (was === 'departure') banner('The Last Wagon', 'Guard the supplies on the way to Highwarden');
      else if (was === 'ambush') banner('Road clear', trip.escort ? 'Stay beside the wagon' : '');
    } else if (trip.phase === 'lost') {
      if (trip.escort) f.alarm ??= new WagonAlarm(trip.health);
      clearBand(f);
      TRIAL.on = false;
      banner(trip.health ? 'Fallen on the road' : 'Wagon destroyed',
        trip.escort ? 'Escort failed · Speak to Odo to try again' : 'Returning to Wardenhollow');
    }
  }
  // Discoveries at the edge of an ambush are only announced once.
  if (G.arena.room === 'wagon' && trip.phase !== 'lost') f.woods.step(dt, trip.phase === 'escort');
  if (trip.escort) {
    react(f, dt);
    stage.drive(trip.z, dt, trip.clock + SET_OUT, trip.waiting ? G.player.pos : null, skipped);
  }
  if (trip.phase === 'arrival' && handover) {
    clearBand(f);
    TRIAL.on = false;
    stage.onFoot();
    enterWard();
    return;
  }
  if (trip.phase === 'lost' && trip.time >= (trip.escort ? CRIES.lost.end : 2.6)) leaveRoom();
}
