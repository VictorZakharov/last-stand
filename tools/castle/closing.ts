// Follow the drawn tools through a short supper call, from the active
// grip to its support and back, on the first stop of the working round.
import { type Node, Vec3 } from '../../src/engine/api/index.ts';
import { fistAxisLocal } from '../../src/entities/models/hands';
import { particles } from '../../src/fx/particles';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import type { Company } from '../../src/world/castle/company';
import type { Body } from '../../src/world/castle/folk';
import { transitions } from './transitions';

function change(actor: Node) {
  const { hands, j } = actor.userData.motionRig as Body;
  const smith = actor.name === 'castle smith';
  const hammer = actor.getObjectByName('hammer head');
  const handles: Node[] = [];
  if (smith) handles.push(actor.getObjectByName('smith tongs')!, hammer!.parent!);
  else actor.traverse(part => { if (part.name === 'shears blade') handles.push(part); });
  if (handles.length !== 2) throw Error('Missing tools for ' + actor.name);
  const watch = handles.map((handle, index) => ({
    handle, hand: index ? hands.R : hands.L, radius: smith && index ? 0.015 : 0.014,
    tool: smith ? handle : handle.parent!, mount: smith ? handle.parent : actor,
    end: smith ? index ? hammer! : handle.getObjectByName('hot shoe')! : handle.getObjectByName('shears cutting edge')!,
    last: new Vec3(), held: true, released: 0, picked: 0, gap: 0, jump: 0, free: 0, when: '',
  }));
  const grip = new Vec3(), point = new Vec3();
  const movement = transitions(actor);
  let hidden = 0, height = 0, horn = Infinity, blade = Infinity, opening = 0;
  return {
    sample() {
      // Count the hands at the actual handoff in both directions and the
      // tool tip movement in the same frame, when a parent changes.
      movement.sample(G.time);
      for (const item of watch) {
        const { handle, hand, tool, mount, end } = item;
        const held = tool.parent === mount;
        if (!tool.visible || !handle.visible || !end.visible || !tool.parent) hidden++;
        handle.localToWorld(grip.set(0, 0, smith ? 0 : -0.18));
        hand.vis.localToWorld(fistAxisLocal(hand, item.radius, point));
        const gap = point.distanceTo(grip);
        end.localToWorld(point.set(0, 0, smith ? 0 : 0.265));
        if (held !== item.held) {
          if (held) item.picked++;
          else item.released++;
          item.jump = Math.max(item.jump, point.distanceTo(item.last));
        }
        if ((held || item.held) && gap > item.gap) {
          item.gap = gap;
          item.when = G.time.toFixed(2);
        }
        if (!held && gap > 0.2) item.free++;
        if (!held && !smith) {
          // Both points shut, hanging clear of the apron even as the hips turn.
          if (item === watch[1]) opening = Math.max(opening, point.distanceTo(watch[0].last));
          blade = Math.min(blade, j.hips.worldToLocal(grip.copy(point)).z);
        }
        if (!held && smith) {
          // The hot shoe lies flat on the face. The hammer must clear the
          // top of the horn, even at the low corner of its striking face.
          const floor = tool.parent!.parent!.getWorldPosition(grip).y;
          if (end === hammer) {
            for (const x of [-0.041, 0.041]) for (const y of [-0.039, 0.039]) for (const z of [-0.075, 0.075]) {
              horn = Math.min(horn, end.localToWorld(grip.set(x, y, z)).y - floor - 0.834);
            }
          } else height = Math.max(height, Math.abs(point.y - floor - 0.85));
        }
        item.held = held;
        item.last.copy(point);
      }
    },
    report(measured: string[], faults: string[]) {
      movement.report(measured, faults);
      if (smith) {
        measured.push(`Rests shoe height error ${height.toFixed(4)}, horn clearance ${horn.toFixed(4)}`);
        if (height > 0.003 || horn < 0) faults.push('Anvil contact at rest');
      } else {
        measured.push(`Stowed shear tips ${opening.toFixed(4)} apart, ${blade.toFixed(4)} ahead of hips`);
        if (opening > 0.009 || blade < 0.3) faults.push('Exposed blades or apron clipping');
      }
      for (const item of watch) {
        const side = item.hand === hands.L ? 'left' : 'right';
        measured.push(`${actor.name} ${side} parked ${item.released}, picked ${item.picked}, free ${item.free}, `
          + `grip error ${item.gap.toFixed(4)} at ${item.when}, tip step ${item.jump.toFixed(4)}`);
        if (hidden || item.picked !== 1 || item.released !== 1 || item.gap > 0.008 || item.jump > 0.018
          || !item.free || !item.held) faults.push('Tool handoff ' + actor.name + ' ' + side);
      }
    },
  };
}

/** Call both workers away during their first task. End the break early to
 * see both pickups. The full routes are exercised in the ward by motion. */
export function closing(group: Node, company: Company, hz: number) {
  Object.assign(G.arena, { obstacles: [], wall: { most: 72, clearInterior() {}, standsIn: () => true } });
  const monitors = ['gardener', 'smith'].map(id => change(group.getObjectByName('castle ' + id)!));
  for (let frame = 1; frame <= hz * 55; frame++) {
    G.time = frame / hz;
    if (frame === hz) holdHour(18.1);
    // The empty workshop has no wall grid to send Maud round to the ramp.
    // Turn her back after a few steps, before she reaches the terrace wall.
    if (frame === Math.round(hz * 33.6)) holdHour(19);
    company.update(1 / hz, G.time);
    particles.glow.update(1 / hz);
    for (const monitor of monitors) monitor.sample();
  }
  const measured: string[] = [], faults: string[] = [];
  for (const monitor of monitors) monitor.report(measured, faults);
  return { measured, faults };
}
