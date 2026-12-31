// Sleep on the original loft bed and an order facing across the ground floor.
// Check the actual head and boots in bed coordinates, then wake and step off.
import { Mesh, Vec3 } from '../../../../src/engine/api/index.ts';
import { stageCamera } from '../../../../src/core/renderer';
import { type Placement, STEP_TURN } from '../../../../src/furniture/data/furniture';
import { level, offset, position } from '../../../../src/furniture/game/furniture';
import { writeHome } from '../../../../src/game/rooms';
import { G } from '../../../../src/state';
import type { Seat } from '../../../../src/world/seats';
import { standAt } from '../decorStand';
import { everyFrame, furnitureState, inHome, pictures } from '../furniture/uiFurnitureKit';
import type { Lab } from '../lab';
import type { Steps } from '../uiKit';

/** Enter on the open side. Measure the settled pose relative to the pillow, even after a turn. */
async function sleep(
  lab: Lab,
  at: Placement,
  side: number,
  name: string,
  lines: string[],
  film = false
): Promise<void> {
  const hero = G.player,
    sit = hero.sitting;
  const eyes: Mesh[] = [];
  hero.model.joints!.head.traverse(n => {
    if (n instanceof Mesh && n.name === 'eye') eyes.push(n);
  });
  const open = eyes.map(eye => eye.material);
  const floor = level(at),
    yaw = at.turn * STEP_TURN;
  const point = (x: number, y: number, z: number) => {
    const [px, pz] = offset(at, x, z);
    return new Vec3(px, y + floor, pz);
  };
  const from = point(0, 0, 1.06 * side);
  await standAt(lab, from.x, from.z, yaw + (side > 0 ? Math.PI : 0), 'top', floor);
  const aim = point(0, at.loft ? 0.5 : 0.64, 0);
  await lab.step(10, () => ({ aim }));
  if (!sit.bedHint || !sit.pointed)
    throw new Error(`Missing bed prompt on floor ${floor} at ${hero.pos.toArray()}`);
  const shot = async (name: string) => {
    pictures.push(await lab.screenNow(name, [], { x: 0, y: 0, width: innerWidth, height: innerHeight }));
  };
  // Keep both feet in frame when standing. Ease closer as the shoulders settle.
  let frame = 0;
  const advance = async (count: number, key?: string) => {
    for (let i = 0; i < count; i++) {
      await lab.step(3, f => (i === 0 && f === 0 && key ? { keys: [key] } : {}));
      const t = Math.abs(sit.pose?.recline ?? 0),
        u = t * t * (3 - 2 * t);
      stageCamera(
        {
          pos: point(-1.48 + 0.77 * u, 2.59 - 0.37 * u, (3.59 - 1.11 * u) * side),
          look: point(0, 1 - 0.22 * u, 0.49 * side * (1 - u)),
          fov: 44,
        },
        true
      );
      await shot(`rest-${G.profile.classId}-${String(frame++).padStart(3, '0')}`);
    }
  };
  if (film) await advance(10);
  if (at.loft) await lab.step(1, () => ({ aim, keys: ['e'] }));
  else if (!sit.useAt(hero, G.arena.seats.find(s => s.bed)!)) throw new Error('Bed rejected pointer use');
  for (let i = 0; i < 160 && !sit.sat; i++) {
    if (film) await advance(1);
    else await lab.step(3);
  }
  if (!sit.sat) throw new Error(`Missed bed at ${hero.pos.toArray()}`);
  if (film) await advance(100);
  else {
    stageCamera({ pos: point(-0.58, 2.34, 2.37 * side), look: point(0, 0.77, 0), fov: 46 }, true);
    if (name === 'briarBed') {
      await lab.step(2);
      await shot('bed-edge');
      await lab.step(38);
      await shot('bed-knees');
      await lab.step(47);
      await shot('bed-lowering');
      await lab.step(77);
    } else {
      await lab.step(59);
      if (at.loft) await shot('loft-turn');
      await lab.step(105);
    }
  }
  if (eyes.length !== 2 || eyes.some((eye, i) => eye.material === open[i])) throw new Error('Eyes still open');
  await shot(name);
  if (at.loft) {
    stageCamera({ pos: point(0.23, 1.38, 0.5), look: point(0.67, 0.72, 0), fov: 32 }, true);
    await lab.step(6);
    await shot('eyes-shut');
  }
  const j = hero.model.joints!;
  // The skirt's local X is across the legs. Check the free edges on both
  // sides, away from the belt and the fabric trapped under the pelvis.
  if (hero.cls.id === 'mage' || hero.cls.id === 'ranger') {
    const hems = [Infinity, Infinity],
      v = new Vec3();
    j.hips.traverse(m => {
      if (!(m instanceof Mesh) || !m.visible || m.geometry.name !== 'skirt') return;
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        if (Math.abs(x) < 0.2 || p.getY(i) > -0.21) continue;
        const edge = x < 0 ? 0 : 1;
        hems[edge] = Math.min(hems[edge], m.localToWorld(v.set(x, p.getY(i), p.getZ(i))).y - aim.y);
      }
    });
    lines.push(`${name} coat edges over quilt in mm: ${hems.map(h => Math.round(1000 * h))}`);
    if (hems.some(h => h < -0.02 || h > 0.024)) throw new Error(`Hanging hem: ${lines.at(-1)}`);
  }
  const local = (joint: typeof j.head) =>
    joint
      .getWorldPosition(new Vec3())
      .sub(aim)
      .applyAxisAngle(new Vec3(0, 1, 0), -yaw);
  const head = local(j.head),
    feet = [local(j.ankleL), local(j.ankleR)];
  lines.push(`${name} head pivot above quilt: ${Math.round(head.y * 1000)} mm`);
  if (!film && (at.loft || name === 'briarBed')) {
    const top = aim.y - floor;
    stageCamera({ pos: point(0.54, top + 0.34, 1.1 * side), look: point(0.65, top + 0.19, 0), fov: 30 }, true);
    await lab.step(2);
    await shot(name + '-pillow');
    const pos = point(-0.33, 0.91, (at.loft ? 1.36 : 2.24) * side);
    stageCamera({ pos, look: point(-0.27, 0.71, 0), fov: at.loft ? 39 : 29 }, true);
    await lab.step(6);
    await shot(name + '-side');
  }
  const gaps = [j.ankleL, j.ankleR].map(a => a.localToWorld(new Vec3(0, -0.059, -0.074)).y - aim.y);
  const palms = [j.handL, j.handR].map(h => h.localToWorld(new Vec3(0, -0.067, -0.019)).y - aim.y);
  lines.push(`${name} heel and palm clearance in mm: ${[...gaps, ...palms].map(v => Math.round(v * 1000))}`);
  if ([...gaps, ...palms].some(v => v < -0.014 || v > 0.019)) throw new Error(`Hands or boots off ${lines.at(-1)}`);
  // Allow for breathing on all three rigs. A head buried in the pillow
  // still passes the broader mattress bounds.
  if (head.y < 0.165 || head.y > 0.215) throw new Error(`${name} head off pillow: ${head.y} m above quilt`);
  if (
    sit.pose?.recline !== side ||
    head.x < 0.46 ||
    head.x > 0.9 ||
    Math.abs(head.z) > 0.22 ||
    feet.some(p => p.x > -0.53 || p.x < -1 || Math.abs(p.z) > 0.38 || p.y < 0.02 || p.y > 0.29)
  ) {
    throw new Error(`Off mattress: head ${head.toArray()} ankles ${feet.map(p => p.toArray())}`);
  }
  if (film) {
    await advance(1, 'e');
    for (let i = 0; i < 110 && sit.under; i++) await advance(1);
    await advance(14);
    lines.push(`${G.profile.classId} bed film: ${frame} frames at 20 fps`);
  } else {
    await lab.step(1, () => ({ keys: [at.loft ? 'e' : 'w'] }));
    for (let i = 0; i < 80 && sit.under; i++) await lab.step(5);
  }
  stageCamera(null, true);
  if (eyes.some((eye, i) => eye.material !== open[i])) throw new Error('Eyes still shut');
  if (sit.under || Math.hypot(hero.pos.x - from.x, hero.pos.z - from.z) > 0.56) {
    throw new Error(
      `Did not stand beside bed on floor ${floor}: ${hero.pos.toArray()}, pose ${JSON.stringify(sit.pose)}`
    );
  }
}

/** Prepare a rest check for the selected bed and screen. */
export const restState = ({ order, screen, film }: { order: number; screen: string; film: boolean }): Steps =>
  furnitureState({
    order,
    screen,
    run: (lab, found) =>
      inHome(lab, async () => {
        const bed = position({}, 'bed');
        writeHome({});
        const dismiss = everyFrame(lab, () =>
          document.querySelector<HTMLButtonElement>('#perf-ask.asking .pa-later')?.click()
        );
        const sits = G.player.sits;
        G.player.sits = true;
        try {
          await sleep(lab, bed, 1, 'loft-asleep', found.lines);
          const moved = { x: 1.25, z: 7.25, turn: 2 };
          for (const id of ['moonBed', 'vesperBed', 'briarBed', 'willowBed'] as const) {
            writeHome({ bed: { ...bed, stored: true }, [id]: moved, war: { x: 3.3, z: 4.5, turn: 0 } });
            if (G.arena.seats.filter(s => s.bed).length !== 1) throw new Error('Stored bed still available');
            await sleep(lab, moved, -1, id, found.lines, film && id === 'briarBed');
          }
        } finally {
          dismiss();
          G.player.sits = sits;
        }
      }),
    canary: {
      name: 'Missing bed prompt',
      what: 'take each bed for a plain seat',
      plant(lab) {
        const kept = new Map<Seat, number>();
        const stop = everyFrame(lab, () => {
          for (const seat of G.arena.seats)
            if (seat.bed) {
              kept.set(seat, seat.bed);
              seat.bed = undefined;
            }
        });
        return () => {
          stop();
          for (const [seat, height] of kept) seat.bed = height;
        };
      },
    },
  });
const STATE: Steps = restState({
  order: 229,
  screen: '864x576@1',
  film: false,
});
export default STATE;
