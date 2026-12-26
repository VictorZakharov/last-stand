// A resident is one model reparented at the door, never two independently ticking figures.
import { choreSound, remark, silenceNeighbours, updateRemark } from '../audio/neighbourSpeech';
import type { RoomId } from '../data/houses';
import { STREETS } from '../data/neighbours';
import type { Remark, Resident } from '../data/neighbourTalk';
import type { Node } from '../engine/api/index.ts';
import { G } from '../state';
import { day, householdClock, type Task } from './neighbourDay';
import { makeNeighbour, type Neighbour } from './neighbourModel';
import { moveNeighbour } from './neighbourMotion';

// First contact, then seconds between strokes. Footsteps follow the actual gait instead.
const beats: Partial<Record<Task, [number, number?]>> = {
  drink: [1.37], fill: [2.45, 1.23], press: [0.449, 1.795], scrub: [0.21, 0.425],
  sew: [1.85, 3.696], sit: [0.91], stir: [0.449, 1.795], toast: [0.41], wipe: [0.449, 0.898],
};
const remarks: Partial<Record<Task, Remark>> = {
  check: 'water', order: 'order', press: 'work', rest: 'rest', sew: 'work', sit: 'rest', stir: 'work', warm: 'rest', wipe: 'work',
};
interface Active { body: Neighbour; distance: number; task: Task; changed: boolean; bump: boolean; hello: boolean }

/** Attached to one arena. A party member hears their own nearby greetings without changing anyone's path. */
export function neighbourhood() {
  const clock = householdClock();
  const bodies = new Map<Resident, Neighbour>();
  const previous = new Map<Resident, { task: Task; at: number; distance: number; swing: number }>();
  const active: Active[] = [];
  let loading = false, scene: Node | undefined;
  let welcome = false, next = 0, bumpAfter = 0;
  let answer: { body: Neighbour; index: number; when: number } | undefined;
  let bumped: { body: Neighbour; until: number } | undefined;
  function request(id: Resident) {
    if (loading) return;
    loading = true;
    void makeNeighbour(id).then(body => {
      body.j.root.visible = false;
      bodies.set(id, body);
    }).finally(() => { loading = false; });
  }

  function speak() {
    updateRemark();
    if (!active.length) return;
    active.sort((a, b) => a.distance - b.distance);
    const nearest = active[0];
    if (welcome) {
      const host = active.find(a => a.body.id === 'orrin' || a.body.id === 'nessa') ?? nearest;
      if (remark(host.body, 'door') === undefined) return;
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
        answer = undefined;
        next = G.time + 4;
      }
      bumped = undefined;
    }
    if (answer && G.time >= answer.when) {
      if (answer.body.j.root.visible && answer.body.last.distanceTo(G.player.pos) < 7 && G.time < answer.when + 2) {
        if (remark(answer.body, 'answer', answer.index) === undefined) return;
      }
      answer = undefined;
    }
    const order = active.find(a => a.task === 'order' && a.changed && a.distance < 7);
    if (order && remark(order.body, 'order') !== undefined) {
      next = G.time + 5;
      return;
    }
    if (G.time < next) return;
    for (const a of active) {
      if (a.distance > 6) break;
      const friend = active.find(b => b !== a && b.body.last.distanceTo(a.body.last) < 2.9);
      if (friend && (a.task === 'wave' || a.task === 'point' || a.task === 'listen')) {
        const index = remark(a.body, 'ask');
        if (index !== undefined) {
          answer = { body: friend.body, index, when: G.time + 3.1 };
          next = G.time + 12;
          break;
        }
      }
      const topic = a.changed ? remarks[a.task] : undefined;
      if (topic || a.hello) {
        if (remark(a.body, topic ?? 'hello') !== undefined) next = G.time + (topic === 'order' ? 5 : 8);
        break;
      }
    }
  }

  return (group: Node | undefined, room: RoomId | null, dt: number) => {
    if (scene !== group) {
      silenceNeighbours();
      previous.clear();
      for (const b of bodies.values()) b.j.root.removeFromParent();
      answer = undefined;
      bumped = undefined;
      bumpAfter = 0;
      scene = group;
      next = 0;
      welcome = !!room && STREETS.some(id => id === room);
    }
    if (!group || !G.player) return;
    const time = clock();
    active.length = 0;
    for (const b of bodies.values()) b.j.root.visible = false;
    for (const home of STREETS) for (let member = 0; member < 2; member++) {
      const e = day(home, member, time, room);
      if (!e) continue;
      const distance = Math.hypot(e.x - G.player.pos.x, e.z - G.player.pos.z);
      if (distance > 19 && !room) continue;
      const body = bodies.get(e.id);
      if (!body) { request(e.id); continue; }
      const root = body.j.root;
      if (root.parent !== group) group.add(root);
      root.visible = true;
      const old = previous.get(e.id);
      moveNeighbour(body, e, dt, time, !old);
      const changed = old?.task !== e.task;
      const swing = body.gait.armSwing();
      if (distance < 6 && old && !changed) {
        const beat = beats[e.task];
        if (beat) {
          const [start, period = e.duration] = beat;
          if (Math.floor((old.at - start) / period) < Math.floor((e.at - start) / period)) choreSound(e.task, distance);
        } else if (e.speed > 0.25 && (swing < 0) !== (old.swing < 0)) choreSound(e.task, distance);
      }
      active.push({
        body, distance, task: e.task, changed, bump: distance < 0.71 && !!old && old.distance >= 0.71,
        hello: distance < 2.3 && !!old && old.distance >= 2.3
      });
      previous.set(e.id, { task: e.task, at: e.at, distance, swing });
    }
    for (const [id, b] of bodies) if (!b.j.root.visible) previous.delete(id);
    speak();
  };
}
