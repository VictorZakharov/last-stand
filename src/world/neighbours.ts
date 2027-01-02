// A resident is one model reparented at the door, never two independently ticking figures.
import { offStreetView, streetActor } from './streetActors';
import { drawWater } from './windlass';
import { groundHeight } from './ground';
import { bedSounds, choreSound, remark, silenceNeighbours, updateRemark } from '../audio/neighbourSpeech';
import type { RoomId } from '../data/houses';
import { HOMES, STREETS } from '../data/neighbours';
import type { Remark, Resident } from '../data/neighbourTalk';
import type { Node } from '../engine/api/index.ts';
import { G } from '../state';
import { day, householdClock, householdStudy, type Errand, type Task } from './neighbourDay';
import { onTheMove } from './behindWalls';
import { moveDoors } from './neighbourDoors';
import type { Neighbour } from './neighbourModel';
import { flowerpot, type Flowerpot } from './neighbourPlants';
import { moveNeighbour } from './neighbourMotion';
import { listening } from './housemate';
import { dogHead, invitation } from './dogGreeting';
import { LIFT_HOOP, SEAM } from './embroidery';
import { WAX_BEAT } from './candleBench';
import { THROW_BEAT } from './potterWheel';
import { PRESS_AT, STAMP_LIFT, stampPeriod } from './dyeBlock';
import { pressSounds } from './applePress';
import { FIRST_BITE, LAST_BITE } from './honeyCake';
import { clothCues } from './clothStroke';
import { stirCues } from './stew';
import { supper } from './supper';
import { workshop, type Workshop } from './workshop';

// First contact, then seconds between strokes. Footsteps follow the actual gait instead.
const beats: Partial<Record<Task, [number, number?]>> = {
  snack: [FIRST_BITE, LAST_BITE - FIRST_BITE],
  trim: [2.7, 1.6], water: [2.88, 0.39], layCloth: [1.07, 1.56],
  rollWax: [WAX_BEAT + 0.08, WAX_BEAT],
  turnClay: [1.02, THROW_BEAT / 2],
  drink: [1.37], fill: [1.96, 0.46],
  sew: [LIFT_HOOP + SEAM * 0.14, SEAM], sit: [0.91], toast: [0.41],
};
const remarks: Partial<Record<Task, Remark>> = {
  check: 'water', order: 'order', press: 'work', rollWax: 'work', turnClay: 'work', printCloth: 'work', sit: 'rest',
};
interface Active {
  body: Neighbour; distance: number; task: Task; at: number; partner?: Resident; changed: boolean;
  bump: boolean; hello: boolean; turn: number; question?: number;
}

/** Attached to one arena. A party member hears their own nearby greetings without changing anyone's path. */
export function neighbourhood(pause: () => Promise<void>) {
  const clock = householdClock();
  const planters = new WeakMap<Node, Flowerpot>();
  let plants: Flowerpot | undefined;
  const benches = new WeakMap<Node, Workshop>();
  let bench: Workshop | undefined;
  const kitchens = new WeakMap<Node, ReturnType<typeof supper>>();
  let kitchen: ReturnType<typeof supper> | undefined;
  const bodies = new Map<Resident, Neighbour>();
  const previous = new Map<Resident, { task: Task; at: number; distance: number; swing: number }>();
  const poseDelay = new Map<Resident, number>();
  const active: Active[] = [];
  let loading: Promise<void> | undefined, scene: Node | undefined;
  let welcome = false, next = 0, bumpAfter = 0;
  let answer: { body: Neighbour; asks: Resident; index: number; when: number } | undefined;
  let bumped: { body: Neighbour; until: number } | undefined;
  function request(id: Resident) {
    if (loading) return loading;
    loading = import('./neighbourModel').then(({ makeNeighbour }) => makeNeighbour(id, pause)).then(body => {
      // The village caches bounds at first sight, including the stowed tools at
      // the origin. A later walk must not leave the page or pail behind a wall.
      onTheMove(body.j.root);
      streetActor(id, body.j.root);
      body.j.root.visible = false;
      bodies.set(id, body);
    }).finally(() => { loading = undefined; });
    return loading;
  }

  // A cold guest can arrive while the outdoor queue is halfway through a
  // different family. Reuse any current build, then give the two residents
  // priority over the remaining street work. Never build the same rig twice.
  function readyHousehold(room: RoomId) {
    const home = STREETS.find(h => h === room);
    if (!home || HOMES[home].every(id => bodies.has(id))) return null;
    const family = HOMES[home];
    return (async () => {
      for (const id of family) while (!bodies.has(id)) await request(id);
    })();
  }

  // A lingering visitor gets one unsolicited line per encounter. Direct exchanges,
  // a door crossing and a genuine collision remain separate events.
  const heard = new Map<Resident, number>();
  function speak() {
    updateRemark();
    if (!active.length) return;
    active.sort((a, b) => a.distance - b.distance);
    const nearest = active[0];
    if (welcome) {
      const host = active.find(a => a.body.id === 'orrin' || a.body.id === 'nessa') ?? nearest;
      if (remark(host.body, 'door') === undefined) return;
      heard.set(host.body.id, G.time);
      welcome = false;
      next = G.time + 4;
      return;
    }
    if (nearest.bump && G.time >= bumpAfter) {
      bumped = { body: nearest.body, until: G.time + 2.7 };
      bumpAfter = G.time + 5;
    }
    if (bumped) {
      if (bumped.body.j.root.visible && G.time < bumped.until && bumped.body.last.distanceTo(G.player.pos) < 5) {
        if (remark(bumped.body, 'bump') === undefined) return;
        heard.set(bumped.body.id, G.time);
        answer = undefined;
        next = G.time + 4;
      }
      bumped = undefined;
    }
    if (answer && G.time >= answer.when) {
      const waiting = answer;
      if (active.some(a => a.body === waiting.body && a.partner === waiting.asks && a.task === 'nod')
        && answer.body.last.distanceTo(G.player.pos) < 7 && G.time < answer.when + 1) {
        if (remark(answer.body, 'answer', answer.index) === undefined) return;
      }
      answer = undefined;
    }
    const order = active.find(a => a.task === 'order' && a.changed && a.distance < 7);
    if (order && order.at < 0.4 && remark(order.body, 'order', order.turn % 6) !== undefined) {
      next = G.time + 5;
      return;
    }
    if (G.time < next) return;
    for (const a of active) {
      if (a.distance > 6) break;
      // A question needs a specific listener who has time to hear it and respond.
      // The returnee greets the worker, then acknowledges a request about the bench.
      const friend = active.find(b => b.body.id === a.partner && b.partner === a.body.id && b.task === 'wave');
      if (friend && a.question !== undefined && a.at >= 1.1 && a.at < 1.45) {
        const index = remark(a.body, 'ask', a.question);
        if (index !== undefined) {
          answer = { body: friend.body, asks: a.body.id, index, when: G.time + 3.08 };
          next = G.time + 12;
          break;
        }
      }
      const topic = a.changed && a.at < 0.3 ? remarks[a.task] : undefined;
      if (heard.has(a.body.id)) continue;
      if (topic || a.hello && a.task === 'walk') {
        // Water runs are four rounds apart. Step by visit so all six takes can play.
        const visit = Math.floor(a.turn / 4);
        const index = topic === 'water' ? (a.body.id === 'pip' ? [0, 2, 3, 4, 5][visit % 5]
          : a.body.id === 'lark' ? [1, 2, 4][visit % 3] : visit % 6)
          : a.task === 'rollWax' && a.body.id === 'fenn' ? 2 // The chapel candle, away from the hives.
          : a.task === 'press' ? (a.body.id === 'orrin' ? [1, 5] : [0, 2])[a.turn % 2]
          : a.task === 'printCloth' ? (a.body.id === 'pip' ? [1, 5] : [1, 2])[a.turn % 2]
          : a.task === 'turnClay' ? (a.body.id === 'bram' ? [0, 2, 4] : [1, 3, 4, 5])[a.turn % (a.body.id === 'bram' ? 3 : 4)]
          : topic ? a.turn % (topic === 'rest' ? 4 : 6) : undefined;
        if (remark(a.body, topic ?? 'hello', index) !== undefined) {
          next = G.time + 12;
          heard.set(a.body.id, G.time);
        }
        break;
      }
    }
  }

  const open = new Map<RoomId, number>();
  const update = (group: Node | undefined, room: RoomId | null, dt: number, hour: number) => {
    invitation.who = undefined;
    invitation.contact = 0;
    if (scene !== group) {
      silenceNeighbours();
      previous.clear();
      for (const b of bodies.values()) b.j.root.removeFromParent();
      answer = undefined;
      bumped = undefined;
      bumpAfter = 0;
      scene = group;
      next = 0;
      const home = STREETS.find(id => id === room);
      welcome = !!home;
      plants = group && planters.get(group);
      bench = group && benches.get(group);
      kitchen = group && kitchens.get(group);
      if (group && home && !plants) {
        kitchen = supper(group, home);
        kitchens.set(group, kitchen);
        bench = workshop(home, group);
        if (bench) benches.set(group, bench);
        plants = flowerpot(home);
        group.add(plants.root);
        planters.set(group, plants);
      }
    }
    if (!group || !G.player) return;
    const time = clock();
    hour = householdStudy.hour ?? hour;
    open.clear();
    active.length = 0;
    let tending = false, drawing = 0;
    let craft: Errand | undefined;
    let cook: Errand | undefined;
    for (const b of bodies.values()) b.j.root.visible = false;
    for (const home of STREETS) for (let member = 0; member < 2; member++) {
      const e = day(home, member, time, room, hour);
      if (!e) continue;
      if (e.task === 'rollWax' || e.task === 'turnClay' || e.task === 'printCloth' || e.task === 'layCloth' || e.task === 'press') {
        craft = e;
        bench?.update(e, time, hour);
      }
      if (e.door) open.set(e.door.house, e.door.open);
      const distance = Math.hypot(e.x - G.player.pos.x, e.z - G.player.pos.z);
      if (distance > 9 && G.time - (heard.get(e.id) ?? Infinity) > 45) heard.delete(e.id);
      const body = bodies.get(e.id);
      if (!body) { request(e.id); continue; }
      if (e.task === 'fill') drawing = e.at;
      if (e.task === 'stir') cook = e;
      const root = body.j.root;
      // Point-shadow texels are larger than facial detail at arm's length.
      // Let the hair and headwear cast indoors, without projecting bands
      // from the skin back across its own cheeks and neck.
      if (body.head.face.castShadow === !!room) {
        body.head.face.castShadow = !room;
        body.j.neck.traverse(n => { if (n.name === 'neck') n.castShadow = !room; });
        for (const eye of body.head.eyes) eye.castShadow = !room;
      }
      if (e.visitDog !== undefined) {
        invitation.who = e.id;
        invitation.time = e.visitDog;
        if (e.visitDog >= 0) {
          const head = dogHead();
          const ready = head && (e.at < 4.5 || body.affection > 0);
          body.affection = Math.max(0, Math.min(1, body.affection + dt * (ready ? 0.91 : -1.94)));
          if (body.affection) {
            e.task = 'scratch';
            e.petHead = head ?? undefined;
            invitation.contact = body.affection;
          }
        } else body.affection = 0;
      } else body.affection = 0;
      if (e.partner) {
        const peer = day(home, member ? 0 : 1, time, room, hour);
        if (!bodies.has(e.partner) || !listening(e, peer)) {
          e.task = 'rest';
          e.partner = undefined;
          e.focus = undefined;
          e.indicated = undefined;
          e.question = undefined;
        } else if (peer.task === 'point') e.indicated = peer.indicated;
      }
      if (root.parent !== group) group.add(root);
      root.visible = true;
      const old = previous.get(e.id);
      const tool = e.task === 'printCloth' ? bench?.work
        : e.task === 'water' || e.task === 'trim' ? plants?.update(time, e, root.scale.x < 0.8) : undefined;
      if (tool && e.task !== 'printCloth') tending = true;
      // Keep schedules, props and sounds live. Only skip repeat solves of an
      // uninterrupted action, never its start, end, partner or a camera close-up.
      const elapsed = dt + (poseDelay.get(e.id) ?? 0);
      const steady = !room && distance > 8 && old?.task === e.task && !e.door && !e.partner
        && !body.attention && !e.bed && !e.petHead && !tool && Math.abs(e.at - old.at - dt) < 0.08;
      const range = steady ? Math.min(distance, G.camera.position.distanceTo(root.position)) : 0;
      const interval = range > 8 && offStreetView(root) ? 0.125 : range > 26 ? 1 / 12 : range > 13 ? 1 / 24 : 0;
      if (dt > 0 && elapsed < interval) {
        root.position.set(e.x, groundHeight(e.x, e.z) + (e.lift ?? 0), e.z);
        root.rotation.y = e.facing;
        body.last.copy(root.position);
        poseDelay.set(e.id, elapsed);
      } else {
        poseDelay.delete(e.id);
        moveNeighbour(body, e, elapsed, time, !old, tool);
      }
      if (import.meta.env.DEV) {
        root.userData.chore = e.task;
        root.userData.waitingBehind = e.waitingBehind;
        root.userData.resident = body;
        root.userData.carried = tool ? tool.name : body.pail.visible ? (body.water.visible ? 'pail' : 'empty pail') : body.cup.visible ? 'cup'
          : body.bundle.visible ? 'parcel' : body.note.visible ? 'note' : body.sewing.work.visible ? 'hoop'
          : e === craft && bench?.work.visible ? bench.work.name
          : body.spoon.visible ? 'spoon' : body.rag.visible ? 'cloth' : '';
      }
      const changed = old?.task !== e.task;
      if (e.bed) {
        if (e.task === 'sleep') previous.delete(e.id);
        else {
          if (old && !changed) bedSounds(e.task === 'wake', distance, old.at, e.at);
          previous.set(e.id, { task: e.task, at: e.at, distance, swing: 0 });
        }
        continue;
      }
      const swing = body.gait.armSwing();
      if (distance < 6 && old && !changed) {
        const beat = beats[e.task];
        if (e.task === 'press') {
          pressSounds(old.at, e.at, e.duration, (_, splash) => choreSound('press', distance, Number(splash)));
        } else if (e.task === 'stir') {
          stirCues(old.at, e.at, e.duration, () => choreSound(e.task, distance));
        } else if (e.task === 'wipe' || e.task === 'scrub') {
          clothCues(old.at, e.at, e.duration, e.task === 'scrub', () => choreSound(e.task, distance));
        } else if (e.task === 'printCloth') {
          const period = stampPeriod(e.duration);
          const stroke = (at: number) => (at - STAMP_LIFT) / period;
          if (e.at > STAMP_LIFT && e.at < e.duration - STAMP_LIFT + 0.1) {
            for (const strike of [PRESS_AT, 0.997]) {
              if (stroke(e.at) >= strike && Math.floor(stroke(old.at) - strike) < Math.floor(stroke(e.at) - strike))
                choreSound(e.task, distance, strike);
            }
          }
        } else if (beat && (e.task !== 'layCloth' || e.at < 3.9) && (e.task !== 'trim' || (e.at >= 2.6 && e.at < 4.55))
          && (e.task !== 'rollWax' || e.at < e.duration - WAX_BEAT)
          && (e.task !== 'turnClay' || e.at < e.duration - 1)
          && (e.task !== 'sew' || (e.at >= LIFT_HOOP && e.at < e.duration - LIFT_HOOP))
          && (e.task !== 'water' || (e.at >= 2.81 && e.at < 5.42))
          && (e.task !== 'fill' || (e.at >= 1.94 && e.at < 6.05))) {
          const [start, period = e.duration] = beat;
          if (Math.floor((old.at - start) / period) < Math.floor((e.at - start) / period)) choreSound(e.task, distance, e.at);
        } else if (e.speed > 0.25 && (swing < 0) !== (old.swing < 0)) choreSound(e.task, distance);
      }
      if (e.task !== 'scratch' && e.task !== 'snack') active.push({
        body, distance, task: e.task, changed, partner: e.partner, at: e.at, question: e.question,
        turn: Math.floor(time / 340) + e.id.charCodeAt(0),
        bump: distance < 0.71 && !!old && old.distance >= 0.71 && !e.door && e.task !== 'drink',
        hello: distance < 2.3 && !!old && old.distance >= 2.3
      });
      previous.set(e.id, { task: e.task, at: e.at, distance, swing });
    }
    if (!room) drawWater(group, drawing);
    if (!tending) plants?.update(time);
    kitchen?.update(cook?.at, cook?.duration);
    if (!craft) bench?.update(undefined, time, hour);
    moveDoors(group, room, open);
    // Get housemates ready before the next threshold crossing. One sliced build at a time.
    if (!loading && !room) {
      const pending = STREETS.flatMap(h => HOMES[h]).find(id => !bodies.has(id));
      if (pending) request(pending);
    }
    for (const [id, b] of bodies) if (!b.j.root.visible) previous.delete(id);
    if (!active.length && previous.size === 0 && hour < 6) welcome = false;
    speak();
  };
  return Object.assign(update, { readyHousehold });
}
