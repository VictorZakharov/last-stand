// The neighbours at the fountain and the workers on the Hall terrace
// take separate places under the portico before a storm.
import { TERRACE } from '../data/village';
import { Box3, Frustum, Mat4, Node, Vec3 } from '../engine/api/index';
import { hourNow } from '../game/clock';
import { socialActor } from '../game/social';
import { weather } from '../game/weatherState';
import { placeLife } from '../net/placeLife';
import { G } from '../state';
import { clamp, lerp, smooth } from '../util';
import { folkSteps, readyFolk, type Body, type Doing } from './castle/folk';
import { SUPPLY_POST } from './castle/outfit';
import { stairSwing } from './castle/stairSwing';
import { ALYS, EDWIN, flowerBoxes, terraceWalk, trimming, type HallJob } from './hallRounds';
import { heroesHere, type HeroHere } from './heroesHere';
import { greeting } from './neighbourFace';
import { movesInShadows, type Updater } from './props';
import { beforeStop, hallWalk, inTheWay } from './villageFootway';
import { changedAudience, VillageGreeting, type Audience } from './villageGreeting';

const ease = (v: number) => smooth(clamp(v, 0, 1));
const near = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const { front, stairFoot, high, x: centre } = TERRACE;
const braking = 5.1;
const view = new Frustum(), projection = new Mat4(), bounds = new Box3();

/** All four neighbours share the camera that will draw this frame. */
function squareView() {
  const camera = G.camera;
  if (!camera) return null;
  projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  return view.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth);
}

function inView(camera: Frustum, { x, y, z }: Vec3) {
  // Allow for outstretched hands, the shears and a turn into view.
  bounds.min.set(x - 2, y - 1, z - 2);
  bounds.max.set(x + 2, y + 4, z + 2);
  return camera.intersectsBox(bounds);
}

/** Start the portraits while the square and the Hall are being built.
 * Faces and hand geometry are shared with the keep's existing rigs. */
export async function prepareNeighbours() {
  await Promise.all([readyFolk('stablehand'), readyFolk('chronicler'), readyFolk('smith'), readyFolk('quartermaster')]);
  return neighbours;
}

function* neighbours(scene: Node): Generator<void | PromiseLike<unknown>, Updater, undefined> {
  const west = neighbour(scene, yield* folkSteps('stablehand'), -1);
  yield;
  const east = neighbour(scene, yield* folkSteps('chronicler', undefined, SUPPLY_POST), 1);
  yield;
  flowerBoxes(scene);
  yield;
  const alys = neighbour(scene, yield* folkSteps('smith', undefined, 0, ALYS), 2, 'planter');
  yield;
  const edwin = neighbour(scene, yield* folkSteps('quartermaster', undefined, 0, EDWIN), 3, 'hallKeeper');
  return () => {
    const heroes = heroesHere(), camera = squareView();
    west(heroes, camera);
    east(heroes, camera);
    alys(heroes, camera);
    edwin(heroes, camera);
  };
}

function neighbour(scene: Node, person: Body, side: number, job?: HallJob) {
  const { root, j } = person, west = side < 0, gardener = job === 'planter';
  const id = job ?? (west ? 'westNeighbour' : 'eastNeighbour');
  const name = job ? (gardener ? 'Alys' : 'Edwin') : west ? 'Piers' : 'Giles';
  const greet = greeting(person, job ? (gardener ? 'smith' : 'quartermaster') : west ? 'stablehand' : 'chronicler', west);
  const terrace = job && terraceWalk(job), work = gardener && trimming(person);
  const route = terrace || hallWalk(side), { length, park } = route;
  const stairs = 'atBend' in route ? route : null;
  let checked = false;
  const from = new Vec3(), to = new Vec3(), next = new Vec3(), look = new Vec3();
  const speed = new Vec3();
  root.name = job ? name : west ? 'Fountain neighbour west' : 'Fountain neighbour east';
  root.traverse(node => {
    node.userData.noBake = node.userData.noMerge = true;
  });
  person.head?.setHair(job ? (gardener ? [0.32, 0.12, 0.045] : [0.39, 0.32, 0.24]) :
    west ? [0.38, 0.23, 0.15] : [0.47, 0.42, 0.36]);
  movesInShadows(root);
  scene.add(root);
  const social = socialActor({ root, head: j.head, role: job ?? 'villager',
    id: job ? 'village:' + name.toLowerCase() : west ? 'village:west' : 'village:east',
    room: 'village', named: false, name, female: gardener });
  const greetingTurn = new VillageGreeting(id);
  type Listener = Audience | null;
  const offShift = () => terrace ? terrace.offShift(hourNow()) : false;
  const night = offShift(), start = night ? length : west || gardener ? 0 : park;
  if (night && work) work.leave();
  let life = { at: start, goal: terrace ? start : west ? park : 0, yaw: terrace ? terrace.facing(start) : west ? Math.PI : 1,
    pace: 0, wait: terrace ? terrace.dwell(start, 0, hourNow()) : west ? 2.4 : 0.35, night, tending: 0,
    storm: false, blocked: '', beat: 0, shift: 0, listener: null as Listener };
  const point = (at: number, p: Vec3) => route.point(at, p, life.shift);
  let owed = 0, listening = 0, speaking = 0;
  const offset = west ? 0 : side / 4;
  let lastTick = -1, lastClip = 0, settle = 0;
  function placeRoot() {
    // A distant lead still decides who is in the way. A visitor may be
    // looking at this neighbour up close on the other game's screen.
    point(life.at, root.position);
    root.rotation.y = life.yaw;
  }
  placeRoot();

  function request(storm: boolean, night: boolean) {
    life.storm = storm;
    life.night = night;
    life.tending = 0;
    life.wait = work && life.at === length ? 2.65 : storm ? (west ? 0.24 : 1.25) : (west ? 3.4 : 1.1);
    life.goal = storm || night ? length : terrace ? park : 0;
  }

  function travel(dt: number) {
    if (work) work.advance(dt, (life.storm || life.night) && life.at === length);
    const d = life.goal - life.at, sign = Math.sign(d);
    point(life.at, from);
    const stair = terrace ? 0 : ease((stairFoot + 0.91 - from.z) / 0.85) * ease((from.z - front + 0.6) / 0.58);
    const hurrying = life.storm && (terrace || from.z > stairFoot);
    const pace = terrace ? (gardener ? 1.06 : hurrying ? 2.07 : 1.29) :
      hurrying ? (west ? 2.67 : 2.46) : west ? 1.41 : 1.26;
    const limit = lerp(pace, life.storm ? 1.06 : 0.88, stair);
    if (!life.listener) life.wait = Math.max(0, life.wait - dt);
    let heading: number;
    if (life.listener && Math.abs(life.pace) < 0.4) {
      heading = Math.atan2(life.listener.x - from.x, life.listener.z - from.z);
    } else if (sign) {
      point(beforeStop(life.at, life.goal, 0.43), to);
      heading = Math.atan2(to.x - from.x, to.z - from.z);
    } else heading = terrace ? terrace.facing(life.at) : life.storm ? -side * 0.48 : Math.atan2(-from.x, -from.z);
    const angle = near(heading - life.yaw);
    life.yaw += clamp(angle * (1 - Math.exp(-10 * dt)), -4.1 * dt, 4.1 * dt);
    if (terrace && !sign && !life.listener && !life.night && !life.storm && Math.abs(angle) < 0.04) life.tending += dt;
    const clear = !life.blocked && !life.wait && !life.listener;
    const want = clear ? sign * Math.min(limit, Math.sqrt(7 * Math.abs(d))) * ease((1.55 - Math.abs(angle)) / 0.97) : 0;
    life.pace += clamp(want - life.pace, -braking * dt, braking * dt);
    const step = route.advance(life.at, life.shift, life.pace * dt, from);
    if (Math.abs(d) <= Math.abs(step) && sign === Math.sign(life.pace) && sign) {
      life.at = life.goal;
      life.pace = 0;
      life.wait = life.storm || life.night ? 0 : terrace ? terrace.dwell(life.at, life.beat, hourNow()) :
        (west ? 5.6 : 4.2) + 1.3 * Math.sin(life.beat * 3.57);
      life.beat++;
      placeLife.beat(id);
    } else if (!sign && !life.wait && !life.storm && !life.night && !life.listener) {
      life.tending = 0;
      life.goal = life.goal ? 0 : park;
    } else life.at = clamp(life.at + step, 0, length);
  }

  function live(dt: number) {
    // On late joins replay only the route, in steps small enough to brake at either end.
    while (dt > 0) {
      const step = Math.min(dt, 1 / 30);
      travel(step);
      dt -= step;
    }
    placeRoot();
  }

  type Cue = {
    storm: boolean; night: boolean; blocked: string; listener: Listener; shift: number;
    stride?: [at: number, pace: number];
  };
  function cue(c: Cue) {
    if (life.storm !== c.storm || life.night !== c.night) request(c.storm, c.night);
    life.blocked = c.blocked;
    life.listener = c.listener;
    life.shift = c.shift;
    // A late join plays up to the time of the cue before applying it.
    // The lead has already started braking or stepping off by then.
    // Recover that stride undrawn only. Never shift a visible walker.
    if (placeLife.catchingUp && c.stride) {
      [life.at, life.pace] = c.stride;
      placeRoot();
    }
  }
  placeLife.lives('village', id, {
    arrive() { greetingTurn.clear(); lastTick = -1; },
    said: (who, what) => greetingTurn.said(who, what),
    whole: () => ({ ...life, clip: work ? work.progress : 0 }),
    take(data) {
      const { clip, ...state } = data as typeof life & { clip: number };
      life = state;
      placeRoot();
      if (work) work.seek(clip ?? 0);
    },
    cue(data) { cue(data as Cue); },
    live,
    settle() { person.gait.place(); lastTick = -1; },
    agrees(a, b) {
      type Stop = typeof life & { clip: number };
      const us = a as Stop, them = b as Stop;
      // Same flower box, different shifts. Take the lead's chosen dwell
      // when one simulation reached the bed just before eleven.
      return us.beat === them.beat && us.goal === them.goal && us.shift === them.shift &&
        us.storm === them.storm && us.night === them.night && !changedAudience(us.listener, them.listener) &&
        Math.abs(us.wait - them.wait) < 0.25 && Math.abs(us.clip - them.clip) < 0.08;
    },
  });

  return (heroes: HeroHere[], camera: Frustum | null) => {
    const dt = placeLife.livedBy(id);
    const outside = G.arena.place === 'village' && !G.arena.room && !G.arena.hallShown;
    const busy = (placeLife.leads ? weather.shelter : life.storm) && life.at !== length;
    const local = social.step(dt, outside, busy, busy || greetingTurn.occupied(life.listener));
    const listener = greetingTurn.decide(heroes, root.position, life.listener, local, busy);
    let traffic: Cue | undefined;
    if (placeLife.leads) {
      const sign = Math.sign(life.goal - life.at);
      // The usual half stride is shorter than a running stop. Allow for
      // braking and a crossing step, then keep the normal space to stand.
      // As the braking stride shortens, leave a few centimetres before
      // setting off again. Otherwise a crossing hero can appear clear
      // for just one frame and trigger another stop immediately.
      const ahead = Math.max(0.55, life.pace * life.pace / (2 * braking) + 0.16) + (life.blocked ? 0.04 : 0);
      const checkAt = beforeStop(life.at, life.goal, ahead);
      point(checkAt, next);
      // A visitor may walk onto the landing while we wait or cross
      // the square. Check once more before either turn. The lead shares
      // only a changed choice, so partners never choose for themselves.
      const bend = !!stairs && !life.wait && !life.listener && stairs.atBend(root.position.z, next.z);
      const leaving = weather.shelter !== life.storm && (life.at <= park || life.at === length);
      let shift = life.shift;
      if (stairs && (leaving || bend && !checked)) {
        shift = stairs.passage(heroes.map(h => h.player.pos));
        if (shift !== life.shift) stairs.point(checkAt, next, shift);
      }
      checked = bend;
      const blocked = sign && heroes.find(({ player }) => inTheWay(player, root.position, next));
      const name = blocked ? blocked.id : '';
      const moved = changedAudience(life.listener, listener);
      const night = offShift();
      if (name !== life.blocked || weather.shelter !== life.storm || night !== life.night || moved || shift !== life.shift) {
        const event = { storm: weather.shelter, night, blocked: name, listener, shift };
        if (name !== life.blocked) traffic = event;
        cue(event);
        if (!traffic) placeLife.cue(id, event);
      }
    }
    const talk = outside && listener && greetingTurn.occupied(listener) ? greetingTurn.observe(listener) : local;
    greet(talk);
    const face = talk?.active && talk.look;
    const walking = !!life.pace;
    live(dt);
    if (traffic) {
      traffic.stride = [life.at, life.pace];
      placeLife.cue(id, traffic);
    }
    owed += dt;
    if (!owed) return;
    const { y, z } = root.position;
    const clip = work ? work.progress : 0;
    const cutting = work && !face && !life.listener && life.wait > 0.8 && Math.abs(near(life.yaw)) < 0.04;
    const cutTime = cutting ? life.tending - 1.15 : -1;
    // Only sample joint and garment solves. Keep both hands live throughout
    // the shears' 4.1 s cut and every transfer between the apron and hands.
    const handling = clip !== lastClip || cutTime >= 0 && cutTime < 4.1;
    lastClip = clip;
    const far = G.camera && G.camera.position.distanceToSquared(root.position) > 28 * 28;
    // Keep the ordinary gait through the turn to set off and until
    // both feet finish planting. A sampled stop can swap the leading foot.
    const leaving = life.wait < 0.4 && (life.goal !== life.at || (!life.storm && !life.night));
    settle = walking ? 0.7 : Math.max(0, settle - dt);
    const close = G.player && G.player.obj.position.distanceToSquared(root.position) < 5 * 5;
    let tick = -1;
    if (camera && !close && !talk?.active && !life.listener && !life.blocked && !handling &&
        walking === !!life.pace && (far || !settle && !leaving)) {
      const hidden = !inView(camera, root.position);
      // Stagger the four solves at 12 Hz. Even beyond the usual 28 m,
      // the first pose on turning towards someone must be fresh.
      if (hidden || far) tick = 2 * Math.floor(placeLife.time * 12 + offset) + Number(hidden);
    }
    if (tick >= 0 && tick === lastTick && owed < 0.1) return;
    lastTick = tick;
    const shelter = (life.storm || life.night) && life.at === length;
    const moving = Math.abs(life.pace);
    const pressing = !shelter && life.storm ? ease(moving / 1.85) : 0;
    const t = placeLife.time + side;
    const hero = heroes.find(h => h.id === life.blocked);
    if (face) look.set(face.x, face.y, face.z);
    else if (life.listener) look.set(life.listener.x, y + 1.52, life.listener.z);
    else if (hero) look.copy(hero.player.pos).setY(y + 1.52);
    else if (terrace && shelter) look.set(7.8 + Math.sin(t * 0.45), high + 0.9, -11.35);
    else if (shelter) look.set(centre + Math.sin(t * 0.58) * 2.1, high + 1.02, front + 3.2);
    else if (terrace && life.at === life.goal) {
      if (gardener) look.set(root.position.x + 0.21 * Math.sin(t * 0.82), y + 1.1, front + 0.18);
      else if (life.at === park) look.set(1.23 + Math.sin(t * 0.93) * 2.2, 1.05, -6.83);
      else look.set(4.7, high + 2.2 + 1.26 * Math.sin(life.tending * 0.56), -19.74);
    } else if (!life.storm && !moving) look.set(0, 1.15, 0);
    else point(life.at + Math.sign(life.goal - life.at) * 1.35, look).y += 1.37;
    speed.set(Math.sin(life.yaw), 0, Math.cos(life.yaw)).multiplyScalar(moving);
    const doing: Doing = {
      speed: moving, goal: speed, lean: 0.032 + 0.155 * pressing, turn: 0.054 * Math.sin(t * 1.16),
      roll: -0.07 * weather.gust * pressing, nod: 0.085 * weather.rain * pressing,
      left: null, right: null, look,
    };
    const frame = Math.min(owed, 0.12);
    // A short response as the other person finishes. Keep a cutting hand
    // on the shears and let the shared solver ease the head back to rest.
    listening = face && !talk.speaking ? listening + frame : 0;
    speaking = face && talk.speaking ? speaking + frame : 0;
    if (face && !moving) {
      const nod = Math.sin(Math.PI * clamp((listening - 0.31 - 0.04 * side) / 0.53, 0, 1)) ** 2;
      const emphasis = Math.sin(Math.PI * clamp((speaking - 0.12) / 0.61, 0, 1)) ** 2;
      doing.nod = 0.105 * nod - 0.062 * emphasis;
      doing.roll = (west || gardener ? 1 : -1) * (0.038 * nod + 0.025 * emphasis);
      if (!work) doing.lean += 0.044 * nod + 0.026 * emphasis;
    }
    if (work) work.work(doing, cutTime);
    else if (terrace && life.tending && !life.listener) {
      // Existing survey pose. Rest a hand at the hip while checking each course.
      const scan = Math.sin(life.tending * 0.84);
      doing.turn = 0.2 * scan;
      doing.left = to.set(0.23, 1.06 + 0.015 * scan, 0.07);
    }
    person.pose(frame, t, doing);
    if (work) work.pose(frame);
    if (!terrace) {
      const steps = ease((stairFoot + 0.42 - z) / 0.42) * ease((z - front + 0.46) / 0.46);
      stairSwing(j, steps, moving);
    }
    owed = 0;
  };
}
