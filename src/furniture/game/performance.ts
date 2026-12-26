// Each movement is a function of time on the actual piece. The particle trails are
// sampled in its local frame, including when a design is turned or placed upstairs.
import { Vec3, type Node, type Color } from '../../engine/api/index.ts';
import { flashFree, release } from '../../fx/lights';
import { col, particles } from '../../fx/particles';
import type { Mechanism } from '../data/joinery';

export const DURATION = 3.6;
const tau = Math.PI * 2;
const gold = col(0xffc354, 4), sea = col(0x34dfff, 3), foam = col(0xb4fffc, 4), lilac = col(0xb89aff, 4);
const ease = (x: number) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

type Pose = (time: number, previous: number) => void;

// Keep the same density through a slow frame, without replaying a visit's history.
function samples(last: number, now: number, rate: number, emit: (t: number, i: number) => void) {
  for (let i = Math.floor(Math.max(last, now - .1) * rate) + 1; i <= now * rate; i++) emit(i / rate, i);
}

const point = new Vec3();
function glint(frame: Node, x: number, y: number, z: number, color: Color, size: number, life: number, rise = 0) {
  frame.localToWorld(point.set(x, y, z));
  particles.glow.spawn({ x: point.x, y: point.y, z: point.z, size, sizeEnd: .004, color, life, vy: rise });
}

export function perform(id: Mechanism, owner: Node) {
  const rests: (() => void)[] = [];
  function joint(name: string) {
    const node = owner.getObjectByName(name)!;
    const rotation = node.quaternion.clone(), position = node.position.clone();
    rests.push(() => { node.position.copy(position); node.quaternion.copy(rotation); });
    return node;
  }
  // A little reflected colour on the case and nearby floor. Never evict a room lamp.
  function glow(color: number, y: number, z: number) {
    const pos = owner.localToWorld(new Vec3(0, y, z));
    const slot = flashFree({ color, pos, intensity: 0, distance: 2.2, hold: Infinity });
    rests.push(() => release(slot));
    return (power: number) => { if (slot) slot.peak = owner.visible ? power : 0; };
  }
  function make(): Pose {
    switch (id) {
      case 'voyager': {
        const hull = joint('Keel'), light = glow(0x4fcfff, .54, .32);
        return (t, last) => {
          const lift = ease(t / .53) * ease((DURATION - t) / .61);
          const wave = tau * (t - .22) / 1.04;
          hull.position.y = .42 + lift * (.19 + .051 * Math.sin(wave));
          hull.rotation.z = -.126 * lift * Math.cos(wave);
          hull.rotation.x = .087 * lift * Math.sin(.68 * wave);
          light(1.1 * lift);
          // Crests travel from the bowsprit aft, breaking into spray on both sides.
          samples(last, t, 430, (s, i) => {
            const along = (i * .618034) % 1;
            const x = 1.56 * along - .78, phase = 8 * x - 6 * s;
            const y = .175 + .068 * Math.sin(phase) + .039 * Math.sin(16 * x - 6 * s);
            for (const side of [-1, 1]) {
              const z = side * (.125 + .135 * Math.sin(Math.PI * along) + .015 * Math.cos(i));
              glint(owner, x, y + lift * .23, z, i % 6 ? sea : foam, lift * .103, .36, i % 6 ? .055 : .64);
            }
          });
        };
      }
      case 'clock': {
        const minute = joint('Minute hand'), hour = joint('Hour hand'), bob = joint('Pendulum');
        const gear = joint('Great wheel'), pinion = joint('Pinion'), light = glow(0xffbc51, 1.89, .52);
        return (t, last) => {
          const wind = ease(t / 1.44) * ease((DURATION - t) / 1.35);
          minute.rotation.z = -(2 * tau - Math.atan2(.096, .14)) * wind;
          hour.rotation.z = -Math.atan2(.105, .068) * wind;
          gear.rotation.z = tau * wind;
          pinion.rotation.z = -gear.rotation.z * 20 / 13;
          bob.rotation.z = .095 * Math.sin(tau * t / 1.44) * ease(t / .21) * ease((DURATION - t) / .6);
          light(wind * .11 + .54 * ease((t - 1.32) / .13) * ease((2.42 - t) / .97));
          if (last < 1.44 && t >= 1.44) {
            for (let i = 0; i < 12; i++) {
              const a = tau * i / 12;
              for (let k = 0; k < 6; k++) {
                const r = .228 + k * .027;
                glint(owner, r * Math.sin(a), 1.889 + r * Math.cos(a), .273, gold, .064, .41 + k * .066);
              }
            }
          }
        };
      }
      case 'orrery': {
        const planets = Array.from({ length: 5 }, (_, i) => {
          const arm = joint('Planet ' + i);
          return { arm, phase: arm.rotation.y };
        });
        const dial = joint('Meridian'), start = dial.rotation.y, drive = joint('Sun gear');
        const light = glow(0xffac46, 1.21, .14);
        return (t, last) => {
          const turn = tau * ease(t / DURATION), shine = Math.sin(turn / 2);
          drive.rotation.y = -turn * 2;
          dial.rotation.y = start - turn;
          light(.39 * shine);
          planets.forEach(({ arm, phase }, i) => {
            arm.rotation.y = phase + turn * [3, 2, 2, 1, 1][i];
            samples(last, t, 78, () => glint(arm, 0, 0, .24 + i * .08, i % 2 ? gold : sea, .105 * shine, .57));
          });
        };
      }
      case 'tideGlobe': {
        const globe = joint('Charted seas'), light = glow(0x6ddfff, 1.08, .49);
        return (t, last) => {
          const u = 1 - (1 - t / DURATION) ** 3;
          globe.rotation.y = tau * (2 * u + .022 * Math.sin(5 * Math.PI * u));
          light(.91 * Math.sin(Math.PI * t / DURATION));
          // The navigator's star crosses the equator twice and lands on the last coast.
          samples(last, t, 110, s => {
            const progress = ease(s / 3.06), longitude = .99 * Math.sin(tau * progress - 1.2);
            const latitude = .88 * Math.sin(2 * tau * progress - .61);
            const r = .39 * Math.cos(latitude), x = r * Math.sin(longitude), z = r * Math.cos(longitude);
            const y = .39 * Math.sin(latitude), end = ease((DURATION - s) / .6);
            glint(owner, x, .866 + y, z, gold, .077 * end, .81);
            if (s < 3.06) glint(owner, x, .866 + y, z, foam, .103, .13);
          });
        };
      }
      case 'beacon': {
        const gem = joint('Vesper crystal'), rings = Array.from({ length: 4 }, (_, i) => joint('Vesper ring ' + i));
        const light = glow(0x9d8aff, 1.24, .16);
        return (t, last) => {
          const turn = tau * ease(t / DURATION), power = Math.sin(turn / 2);
          gem.rotation.y = -turn * 2;
          rings.forEach((ring, i) => {
            ring.rotation.y = turn;
            ring.rotation.x = power * .9 * Math.sin(i * Math.PI / 2 + turn);
          });
          light(2.1 * power);
          samples(last, t, 194, s => {
            const a = s * 4.6;
            const r = .13 + power * (.44 + .126 * Math.cos(5 * a));
            for (let i = 0; i < 3; i++) {
              const angle = a + tau * i / 3;
              const height = 1.17 + power * (.45 * Math.sin(2 * angle) + .26);
              glint(owner, r * Math.sin(angle), height, r * Math.cos(angle), [lilac, sea, gold][i],
                .076 * power, .48, .19);
            }
          });
        };
      }
    }
  }
  return { pose: make(), restore: () => rests.forEach(reset => reset()) };
}
