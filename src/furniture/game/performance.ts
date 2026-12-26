// Each movement is a function of time on the actual piece. The particle trails are
// sampled in its local frame, including when a design is turned or placed upstairs.
import { Vec3, type Node, type Color } from '../../engine/api/index.ts';
import { flashFree, release } from '../../fx/lights';
import { col, particles } from '../../fx/particles';
import { hourNow } from '../../game/clock';
import type { Mechanism } from '../data/joinery';
import { dial, ribbons, ribbonSteps } from './filigree';

export const DURATION = 3.6;
const tau = Math.PI * 2;
const gold = col(0xffb549, 3), sea = col(0x48dfff, 2), foam = col(0xdeffff, 3), lilac = col(0xc694ff, 3);
const ease = (x: number) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

type Pose = (time: number, previous: number) => void;

// All twelve petals trace the same curve. Rotate its samples as a group, varying
// just the height of each whorl and the reach of each petal.
const petals = Array.from({ length: ribbonSteps + 1 }, (_, j) => {
  const u = j / ribbonSteps, arc = Math.sin(Math.PI * u), bend = Math.sin(tau * u);
  return {
    x: arc * Math.sin(.46 * bend), z: arc * Math.cos(.46 * bend),
    low: .26 * arc ** 3 - .19 * bend - .16, high: .63 * arc ** 3 - .19 * bend,
  };
});

// Key by unpacked contents. A sale or save change can replace the hands under
// the same movable root. Quantise to a minute to leave idle transforms alone.
const faces = new WeakMap<Node, { hour: Node; minute: Node; shown: number }>();
export function tellTime(owner: Node) {
  const model = owner.children[0];
  if (!model || owner.userData.stored) return;
  let face = faces.get(model);
  if (!face) {
    face = { hour: owner.getObjectByName('Hour hand')!, minute: owner.getObjectByName('Minute hand')!, shown: -1 };
    faces.set(model, face);
  }
  const now = Math.floor(hourNow() * 60 + 1e-8) % 720;
  if (now === face.shown) return;
  face.hour.rotation.z = -tau * now / 720;
  face.minute.rotation.z = -tau * (now % 60) / 60;
  face.shown = now;
}

// Keep the same density through a slow frame, without replaying a visit's history.
function emitSamples(last: number, now: number, rate: number, emit: (t: number, i: number) => void) {
  for (let i = Math.floor(Math.max(last, now - .1) * rate) + 1; i <= now * rate; i++) emit(i / rate, i);
}

const point = new Vec3();
function glint(frame: Node, x: number, y: number, z: number, color: Color, size: number, life: number, rise = 0) {
  frame.localToWorld(point.set(x, y, z));
  particles.glow.spawn({ x: point.x, y: point.y, z: point.z, size, sizeEnd: .004, color, life, vy: rise });
}

export function perform(id: Mechanism, owner: Node) {
  const rests: (() => void)[] = [];
  // A cut-away loft hides the meshes but would leave free particles downstairs.
  const samples: typeof emitSamples = (...args) => { if (owner.visible) emitSamples(...args); };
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
      case 'telescope': {
        const tube = joint('Brass tube'), light = glow(0x68afff, 1.86, .21);
        const rays = ribbons(owner, rests, 'rays'), whale = dial(owner, rests, 'whale', 2.21, 0);
        return (t, last) => {
          const aim = ease(t / .72) * ease((DURATION - t) / .62);
          const cast = ease((t - .5) / .39) * ease((3.17 - t) / .32);
          const swim = ease((t - .71) / 2.16), rise = Math.sin(tau * swim);
          const x = .61 - .69 * swim, y = .071 * rise;
          tube.rotation.z = -1.032 + aim * (.46 + .59 * swim);
          const size = ease((t - .72) / .56) * ease((3.01 - t) / .51);
          whale(1.51 * size, .14 * Math.cos(tau * swim), size, x, y);
          light(.46 * cast);
          const az = -tube.rotation.z, dx = Math.sin(az), dy = Math.cos(az);
          for (let i = 0; i < 3; i++) {
            rays(i, .042 * cast, .83 * cast, (p, u) => {
              const a = tau * i / 3 + 5 * t + u * 1.8, r = .064 + u * .18;
              const d = .65 + u * cast * (.94 / dy - .65);
              p.set(dx * d + r * dy * Math.cos(a), 1.281 + dy * d - r * dx * Math.cos(a), r * Math.sin(a));
            });
          }
          samples(last, t, 60, (_, i) => {
            glint(owner, .65 * dx, 1.281 + .65 * dy, 0, foam, .14 * cast, .12);
            glint(owner, x + .57 * Math.sin(2.4 * i), 2.21 + y + .34 * Math.cos(i), .03,
              i % 2 ? lilac : sea, .053 * size, .52, .13);
          });
        };
      }
      case 'music': {
        const bird = joint('Gold lark'), left = joint('Feathers -1'), right = joint('Feathers 1');
        const trails = ribbons(owner, rests, 'flight'), light = glow(0xffc65e, 1.35, .14);
        // A rising figure eight. Turn through the ends of each sweep and
        // retrace the same flight at earlier times for the three tail streamers.
        function fly(p: Vec3, s: number) {
          const lift = ease(s / .72) * ease((3.48 - s) / .68);
          const a = tau * (s - .25) / 2.89;
          p.set(.188 + lift * (-.188 - .52 * Math.sin(a)), 1.037 + lift * (.668 + .116 * Math.sin(2 * a)),
            .038 + lift * (.18 + .242 * Math.sin(2 * a)));
        }
        return (t, last) => {
          const lift = ease(t / .72) * ease((3.48 - t) / .68);
          const a = tau * (t - .25) / 2.89;
          fly(bird.position, t);
          bird.rotation.y = lift * (Math.PI / 2 - 1.49 * Math.tanh(3 * Math.cos(a)));
          bird.rotation.z = -.26 * lift * Math.cos(2 * a);
          const flap = Math.sin(32 * t);
          left.rotation.x = lift * (.46 + .97 * flap);
          right.rotation.x = -left.rotation.x;
          left.rotation.y = lift * 1.16;
          right.rotation.y = -left.rotation.y;
          light(.38 * lift);
          for (let i = 0; i < 3; i++) {
            trails(i, i === 1 ? .065 : .035, .81 * lift, (p, u) => {
              fly(p, t - .58 * u);
              p.y += .083 + (i - 1) * (.041 + u * .09) * Math.sin(8 * t - u * 5);
              p.z += (i - 1) * .058;
            });
          }
          samples(last, t, 53, (s, i) => {
            fly(point, s);
            glint(owner, point.x + .063 * Math.sin(i), point.y + .07, point.z, i % 3 ? gold : foam,
              .048 * lift, .49, -.16 - .28 * Math.sin(i) ** 2);
          });
        };
      }
      case 'wheel': {
        const wheel = joint('Flywheel'), light = glow(0xff9443, .89, .34);
        const silk = ribbons(owner, rests, 'silk');
        return (t, last) => {
          const spin = ease(t / DURATION), turn = 4 * tau * spin;
          const shine = ease(t / .63) * ease((DURATION - t) / .71);
          wheel.rotation.z = -turn;
          light(.37 * shine);
          for (let i = 0; i < 3; i++) {
            const phase = i * tau / 3 - turn;
            silk(i, .049 * shine, .92 * shine, (p, u) => {
              const a = phase + 3.7 * u, r = .38 + .064 * Math.sin(3 * a + turn * 2);
              p.set(-.227 + r * Math.cos(a), .819 + r * Math.sin(a), .089 + .064 * Math.cos(3 * a + turn * 2));
            });
            // Three fine threads twist together, then wind onto the linen spool.
            silk(i + 3, .032 * shine, .92 * shine, (p, u) => {
              const a = phase + u * 14, r = .095 * (1 - .47 * u);
              p.set(.35 - .58 * u, .927 + .28 * u + r * Math.sin(a), .08 * u + r * Math.cos(a));
            });
          }
          samples(last, t, 82, (s, i) => {
            const a = i * tau / 3 - 4 * tau * ease(s / DURATION);
            glint(owner, -.227 + .39 * Math.cos(a), .819 + .39 * Math.sin(a), .102,
              gold, .042 * shine, .37, -.22);
          });
        };
      }
      case 'apothecary': {
        const pestle = joint('Pestle'), light = glow(0x6cff80, 1.36, .21);
        const leaves = ribbons(owner, rests, 'shoots'), green = col(0x83ff63, 2);
        return (t, last) => {
          const stir = ease(t / .29) * ease((2.2 - t) / .84);
          pestle.rotation.y = tau * 3 * ease(t / 2.13);
          pestle.position.y = .07 + stir * (.04 + .039 * Math.cos(t * 13));
          const growth = ease((t - .46) / 1.2) * ease((3.51 - t) / .79);
          light(.33 * growth + .16 * stir);
          // A climbing vine. Leaves sprout in opposite pairs as its tip passes.
          const sway = .09 * Math.sin(3 * t) - .24;
          leaves(0, .061 * growth, .96 * growth, (p, u) => {
            const h = (1 - u) * growth;
            p.set(.18 + sway * h, 1.227 + h * .79, .127 + .046 * Math.sin(h * 8));
          });
          for (let i = 1; i <= 8; i++) {
            const row = (i - 1) >> 1, h = .16 + row * .172, sign = i % 2 ? 1 : -1;
            const length = (.46 - .061 * row) * ease((growth - h) / .31);
            leaves(i, .051 * length / .39, .96 * growth, (p, u) => {
              const reach = Math.sin(Math.PI * u), bow = .133 * Math.sin(u * tau);
              p.set(.18 + sway * h + sign * length * (reach - .57 * bow),
                1.227 + .79 * h + length * ((.23 + row * .2) * reach + bow),
                .127 + .046 * Math.sin(h * 8) + length * reach * .24 * Math.sin(t * 3 + row));
            });
          }
          for (let i = 0; i < 3; i++) {
            leaves(9 + i, .049 * growth, .96 * growth, (p, u) => {
              const a = i * tau / 3 + tau * u, r = .119 * Math.sin(Math.PI * u) * ease((growth - .7) / .3);
              p.set(.18 + sway * growth + r * Math.cos(a), 1.227 + .79 * growth + r * Math.sin(a), .173);
            });
          }
          samples(last, t, 69, (_, i) => {
            const h = (i * .618 % 1) * growth, a = 2.4 * i + t;
            glint(owner, .18 + sway * h + (.09 + .21 * h) * Math.cos(a), 1.22 + .71 * h, .127 + .16 * Math.sin(a),
              i % 3 ? green : gold, .063 * (growth + .33 * stir), .59, .32);
          });
        };
      }
      case 'harp': {
        const strings = Array.from({ length: 7 }, (_, i) => {
          const n = 1 + 3 * i, foot = joint('String ' + n + ':1'), head = joint('String ' + n + ':-1');
          return { foot, head, x: foot.position.x, y: (foot.position.y + head.position.y) / 2 };
        });
        const notes = ribbons(owner, rests, 'strings'), light = glow(0xff7583, 1, .36);
        return (t, last) => {
          const shine = ease(t / .24) * ease((3.42 - t) / .72);
          light(.49 * shine);
          strings.forEach(({ foot, head, x, y }, i) => {
            const age = t - (.13 + .31 * i);
            const pulse = ease((age + .1) / .1) * ease((1.34 - age) / 1.34);
            foot.rotation.x = .137 * pulse * Math.cos(54 * Math.max(0, age));
            head.rotation.x = -foot.rotation.x;
            // A pluck travels up its string, curling out over the neck.
            function curl(p: Vec3, u: number) {
              const v = ease((age + .09 - u * .84) / 1.17), a = v * tau * 1.12 + .37 * i;
              p.set(x + v * .37 * Math.sin(a), y + v * (1.98 - y), .071 + v * (.26 + .19 * Math.cos(a)));
            }
            notes(i, .114 * pulse, 1.24 * shine, curl);
            if (pulse > .1) samples(last, t, 28, (_, k) => {
              curl(point, 0);
              glint(owner, point.x, point.y, point.z, i % 2 ? gold : foam, .118 * pulse, .24);
              glint(owner, x + .024 * Math.sin(k), y, .075, i % 2 ? gold : foam, .064 * pulse, .54, .79);
            });
          });
        };
      }
      case 'voyager': {
        const hull = joint('Keel'), light = glow(0x4fcfff, .54, .32);
        const waves = ribbons(owner, rests, 'surf');
        // The port and starboard breakers mirror one another in hull space.
        const crest = Array.from({ length: ribbonSteps + 1 }, () => new Vec3());
        return (t, last) => {
          const lift = ease(t / .53) * ease((DURATION - t) / .61);
          const wave = tau * (t - .22) / 1.04;
          hull.position.y = .42 + lift * (.19 + .051 * Math.sin(wave));
          hull.rotation.z = -.126 * lift * Math.cos(wave);
          hull.rotation.x = .087 * lift * Math.sin(.68 * wave);
          light(.67 * lift);
          // Three receding breakers per side. Spray leaves the curling lip on
          // the downstroke and falls off the bow under gravity.
          for (let j = 0; j < 6; j++) {
            const row = j >> 1, side = j % 2 ? 1 : -1;
            waves(j, [.107, .06, .031][row] * lift, .64 * lift, (p, u, k) => {
              if (side < 0) {
                const x = (u - .5) * (1.72 + .08 * row);
                const a = 7.8 * x - wave + row * .73, sin = Math.sin(a);
                const shape = Math.sin(Math.PI * u);
                const height = (.062 * sin + .018 * Math.sin(2 * a)) * shape;
                crest[k].set(x + .02 * sin, .205 + lift * (.247 + height - .048 * row - .085 * (1 - shape)),
                  .02 + .24 * shape + .059 * row + .028 * Math.cos(a));
              }
              p.copy(crest[k]);
              p.z *= side;
            });
          }
          samples(last, t, 168, (s, i) => {
            const side = i % 2 ? 1 : -1, x = (i * .618034 % 1 - .5) * 1.52;
            const a = 7.8 * x - tau * (s - .22) / 1.04;
            if (lift < .16 || Math.sin(a) < .14) return;
            const shape = Math.cos(x * 1.83);
            owner.localToWorld(point.set(x, .205 + lift * (.19 + .106 * shape), side * (.063 + .237 * shape)));
            const out = (.14 + .23 * Math.cos(i) ** 2) * side;
            particles.glow.spawn({ x: point.x, y: point.y, z: point.z, vy: .44 + .64 * Math.sin(i) ** 2,
              vx: out * Math.sin(owner.rotation.y), vz: out * Math.cos(owner.rotation.y), gravity: 4.7,
              size: .046 * lift, sizeEnd: .009, color: foam, colorEnd: sea, life: .44 });
          });
        };
      }
      case 'clock': {
        tellTime(owner);
        const minute = joint('Minute hand'), hour = joint('Hour hand'), bob = joint('Pendulum');
        const startMinute = minute.rotation.z, startHour = hour.rotation.z;
        const gear = joint('Great wheel'), pinion = joint('Pinion'), light = glow(0xffbc51, 1.89, .52);
        const sun = dial(owner, rests, 'hours', 1.889, .283);
        return (t, last) => {
          const wind = ease(t / 1.44) * ease((DURATION - t) / 1.35);
          minute.rotation.z = startMinute * (1 - wind) - 2 * tau * wind;
          hour.rotation.z = startHour * (1 - wind) - tau * wind;
          gear.rotation.z = tau * wind;
          pinion.rotation.z = -gear.rotation.z * 20 / 13;
          bob.rotation.z = .095 * Math.sin(tau * t / 1.44) * ease(t / .21) * ease((DURATION - t) / .6);
          const strike = ease((t - 1.35) / .095) * ease((2.22 - t) / .8);
          const reveal = ease((t - 1.06) / .45) * ease((2.85 - t) / .86);
          light(wind * .032 + .12 * strike);
          sun(.58 + .42 * ease((t - 1.25) / .41) + .15 * ease((t - 1.66) / 1.12),
            -.52 * (1 - wind) - .23 * ease((t - 1.52) / 1.26), .83 * reveal);
          samples(last, t, 77, (_, i) => {
            const a = tau * (i % 12) / 12;
            const r = .274 + .165 * reveal;
            if (reveal > .2) glint(owner, r * Math.sin(a), 1.889 + r * Math.cos(a), .29,
              gold, .038 * reveal, .37, -.11 - .21 * Math.sin(i) ** 2);
          });
          samples(last, t, 46, () => glint(bob, .025, -.835, .039, gold, .048 * wind, .24));
        };
      }
      case 'orrery': {
        const planets = Array.from({ length: 5 }, (_, i) => {
          const arm = joint('Planet ' + i);
          return { arm, phase: arm.rotation.y, speed: [3, 2, 2, 1, 1][i] };
        });
        const meridian = joint('Meridian'), start = meridian.rotation.y, drive = joint('Sun gear');
        const light = glow(0xffac46, 1.21, .14);
        const trails = ribbons(owner, rests, 'orbits');
        const corona = dial(owner, rests, 'corona', 1.146, 0);
        return (t, last) => {
          const turn = tau * ease(t / DURATION), shine = Math.sin(turn / 2);
          drive.rotation.y = -turn * 2;
          meridian.rotation.y = start - turn;
          const flare = ease((t - 1.52) / .28) * ease((2.53 - t) / .73);
          light(.21 * shine + .24 * flare);
          corona(.51 + .28 * flare, -turn * .32, .26 * shine + .68 * flare);
          planets.forEach(({ arm, phase, speed }, i) => {
            arm.rotation.y = phase + turn * speed;
            const r = .24 + i * .08;
            trails(i, .068 * shine, 1.16 * shine, (p, u) => {
              const behind = (tau * ease(Math.max(0, t - u * .39) / DURATION) - turn) * speed;
              p.set(r * Math.sin(behind), 0, r * Math.cos(behind));
            }, arm);
            samples(last, t, 18, (s, k) => glint(arm, .022 * Math.sin(k), .05 * Math.cos(41 * s), r,
              i % 2 ? gold : sea, .033 * shine, .42, .067));
          });
        };
      }
      case 'tideGlobe': {
        const globe = joint('Charted seas'), light = glow(0x6ddfff, 1.08, .49);
        const compass = dial(owner, rests, 'compass', .87, 0);
        const course = ribbons(owner, rests, 'course');
        function trace(p: Vec3, s: number) {
          const progress = ease(s / 3.02);
          const lon = 1.22 * Math.sin(tau * progress - 1.2);
          const lat = .91 * Math.sin(2 * tau * progress - .61);
          const r = .392 * Math.cos(lat);
          p.set(r * Math.sin(lon), .866 + .392 * Math.sin(lat), r * Math.cos(lon));
        }
        return (t, last) => {
          const u = 1 - (1 - t / DURATION) ** 3;
          const shine = ease(t / .35) * ease((DURATION - t) / .6);
          globe.rotation.y = tau * (2 * u + .022 * Math.sin(5 * Math.PI * u));
          light(.27 * shine);
          compass(.93 + .52 * shine, tau * u, .85 * shine);
          course(0, .062 * shine, 1.15 * shine, (p, f) => trace(p, t - .68 * f));
          const landing = ease((t - 2.91) / .11) * ease((3.33 - t) / .31);
          samples(last, t, 55, s => {
            trace(point, s);
            glint(owner, point.x, point.y, point.z, gold, (.121 + .097 * landing) * shine, .16);
          });
          samples(last, t, 41, (s, k) => {
            trace(point, s);
            glint(owner, point.x, point.y + .026 * Math.sin(k), point.z, foam, .027 * shine, .51, .09);
          });
        };
      }
      case 'beacon': {
        const gem = joint('Vesper crystal'), rings = Array.from({ length: 4 }, (_, i) => joint('Vesper ring ' + i));
        const light = glow(0x9d8aff, 1.24, .16);
        const whorls = ribbons(owner, rests, 'petals');
        return (t, last) => {
          const turn = tau * ease(t / DURATION);
          const bloom = ease((t - .14) / 1.05) * ease((3.41 - t) / .97);
          gem.rotation.y = -turn * 2;
          rings.forEach((ring, i) => {
            ring.rotation.y = turn;
            ring.rotation.x = bloom * .9 * Math.sin(i * Math.PI / 2 + turn);
          });
          light(.82 * bloom);
          // Two whorls unfurl from the gem. Offset the inner six so the
          // near side never hides the tips of the far petals.
          for (let i = 0; i < 12; i++) {
            const low = i < 6;
            const angle = i * tau / 6 + (low ? .33 * turn : .52 - .21 * turn);
            const pulse = .051 * Math.sin(t * 5 + 2 * angle);
            const reach = bloom * ((low ? .684 : .448) + pulse);
            const sin = reach * Math.sin(angle), cos = reach * Math.cos(angle);
            whorls(i, .071 * bloom, .77 * bloom, (p, _, j) => {
              const petal = petals[j];
              p.set(cos * petal.x + sin * petal.z, 1.16 + bloom * (low ? petal.low : petal.high),
                cos * petal.z - sin * petal.x);
            });
          }
          samples(last, t, 68, (s, i) => {
            const angle = 2.4 * i + s, r = bloom * (.26 + .37 * Math.sin(i) ** 2);
            glint(owner, r * Math.sin(angle), 1.23 + .44 * Math.cos(i) ** 2, r * Math.cos(angle),
              i % 3 ? gold : lilac, .045 * bloom, .65, .28 + .36 * Math.cos(i) ** 2);
          });
        };
      }
    }
  }
  return { pose: make(), restore: () => rests.forEach(reset => reset()) };
}
