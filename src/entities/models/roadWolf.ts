// A grey wolf on Highwarden Road. The same joint-coloured coat as the woodland animals,
// with a darker saddle, pale stockings and a black-tipped brush.
import { Color, floats, Node, Vec3, type Geometry } from '../../engine/api/index';
import { sphere } from '../../engine/api/shapes/index';
import { createKit } from '../../core/materials';
import { valueNoise3 } from '../../core/patterns';
import { weather } from '../../game/weatherState';
import type { AnimState } from '../../types';
import { clamp, lerp, smooth, TAU } from '../../util';
import { groundHeight } from '../../world/ground';
import { joint, ramp } from './rig';
import { Sculpt, skipping, taperTube } from './shapes';
import type { ModelSteps } from './steps';

type Point = [number, number, number];
const silver = 0x998f80, ash = 0x625f5e, soot = 0x383a3d, bib = 0xdacdb6, black = 0x201f20;
const ease = (t: number, a: number, b: number) => smooth(ramp(t, a, b));
const pulse = (t: number, start: number, up: number, hold: number, end: number) =>
  ease(t, start, up) * (1 - ease(t, hold, end));

function coat(g: Geometry, hue: number, dark = hue): Geometry {
  if (skipping()) return g;
  const base = new Color(hue), top = new Color(dark), tone = new Color();
  const { position, normal } = g.attributes, colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    // Broken silver streaks along the coat. The longer grain follows the spine toward the tail.
    const z = position.getZ(i);
    const grain = valueNoise3(position.getX(i) * 48, position.getY(i) * 32 - z * 5, z * 9, 37);
    const y = normal.getY(i);
    tone.copy(base).lerp(top, smooth(clamp(y + grain * 0.46, 0, 1)))
      .multiplyScalar(0.68 + grain * 0.55 + y * 0.09);
    tone.toArray(colors, i * 3);
  }
  return g.setAttribute('color', floats(colors, 3));
}

export function* roadWolfSteps(): ModelSteps {
  const root = new Node(), body = joint(root, 0, 0.60), neck = joint(body, 0, 0.069, 0.297);
  const head = joint(neck, 0, 0.122, 0.269), jaw = joint(head, 0, -0.053, 0.051);
  const tail = joint(body, 0, 0.071, -0.405);
  root.name = 'Grey Wolf';
  head.name = 'Wolf head';
  const kit = createKit(0xa84931);
  const fur = kit.rim({ vertexColors: true, roughness: 0.92 }, 0xbecada, 0.065);
  const s = new Sculpt('roadWolf').shareCorners();
  function oval(at: Node, color: number, p: Point, size: Point, tilt = 0, roll = 0, dark = color) {
    const detail = Math.max(...size) < 0.04;
    s.add(coat(sphere(1, detail ? 8 : 12, detail ? 5 : 8), color, dark), fur, at, p, [tilt, 0, roll], size);
  }
  function sweep(at: Node, color: number, path: Point[], radii: number[], dark = color, width = 1) {
    const g = taperTube(path.map(p => new Vec3(...p)), t => {
      const u = t * (radii.length - 1), n = Math.min(Math.floor(u), radii.length - 2);
      return lerp(radii[n], radii[n + 1], u - n);
    }, path.length * 3, radii[0] < 0.06 ? 8 : 12);
    s.add(coat(g, color, dark), fur, at, undefined, undefined, [width, 1, 1]);
  }

  sweep(body, silver, [[0, 0.01, -0.476], [0, 0.015, -0.31], [0, 0.024, -0.102], [0, 0, 0.138],
    [0, -0.013, 0.29], [0, 0.008, 0.438]], [0.02, 0.162, 0.145, 0.19, 0.205, 0.055], soot, 0.78);
  sweep(neck, silver, [[0, -0.046, -0.086], [0, 0.012, 0.055], [0, 0.077, 0.169], [0, 0.126, 0.275]],
    [0.147, 0.194, 0.147, 0.091], soot, 0.85);
  sweep(neck, bib, [[0, 0.047, 0.241], [0, -0.073, 0.16], [0, -0.196, 0.095]], [0.069, 0.093, 0.005], silver);
  sweep(tail, silver, [[0, 0, 0.054], [0, -0.053, -0.101], [0, -0.192, -0.213], [0, -0.276, -0.392]],
    [0.035, 0.067, 0.081, 0.046], ash);
  sweep(tail, soot, [[0, -0.244, -0.347], [0, -0.28, -0.407], [0, -0.29, -0.498]], [0.048, 0.049, 0.004]);

  oval(head, silver, [0, 0, 0.024], [0.119, 0.123, 0.145], 0, 0, ash);
  sweep(head, bib, [[0, 0, 0.074], [0, -0.016, 0.159], [0, -0.028, 0.242]], [0.088, 0.065, 0.042], ash);
  oval(head, black, [0, -0.018, 0.25], [0.048, 0.034, 0.035]);
  oval(jaw, bib, [0, -0.025, 0.091], [0.055, 0.039, 0.105], 0.13);
  oval(jaw, black, [0, -0.002, 0.104], [0.056, 0.022, 0.102], 0.14);
  oval(jaw, 0x975954, [0, 0.009, 0.134], [0.034, 0.011, 0.056], 0.14);
  // Both eyes share a single blink pivot and use the coat material. No glowing eye lights.
  const eyes = joint(head, 0, 0.02, 0.135);
  eyes.name = 'Wolf eyes';
  const ears = [-1, 1].map(side => {
    const ear = joint(head, side * 0.073, 0.068, -0.018);
    ear.name = side > 0 ? 'Wolf left ear' : 'Wolf right ear';
    sweep(ear, soot, [[0, 0, 0], [side * 0.017, 0.072, 0], [side * 0.022, 0.149, 0.009]], [0.055, 0.04, 0.002]);
    sweep(ear, 0xb28d79, [[0, 0.015, 0.037], [side * 0.012, 0.057, 0.031], [side * 0.022, 0.121, 0.016]],
      [0.022, 0.021, 0.001]);
    sweep(head, bib, [[side * 0.064, -0.016, 0.109], [side * 0.089, -0.024, 0.017],
      [side * 0.15, -0.059, -0.073]], [0.034, 0.05, 0.002], silver);
    sweep(head, soot, [[side * 0.053, 0.004, 0.147], [side * 0.079, 0.024, 0.123],
      [side * 0.112, 0.036, 0.059]], [0.008, 0.023, 0.004], ash);
    oval(eyes, black, [side * 0.074, 0, -0.008], [0.027, 0.017, 0.019], 0, side * 0.31);
    oval(eyes, 0xe4ad54, [side * 0.074, 0, 0.002], [0.014, 0.012, 0.013]);
    oval(eyes, black, [side * 0.074, 0, 0.011], [0.008, 0.009, 0.007]);
    oval(eyes, 0xfff4dc, [side * 0.074 - 0.003, 0.004, 0.017], [0.003, 0.003, 0.002]);
    oval(head, 0x110f11, [side * 0.023, -0.012, 0.277], [0.012, 0.007, 0.005], 0, side * 0.32);
    oval(head, bib, [side * 0.075, 0.046, 0.112], [0.032, 0.012, 0.022], 0, side * 0.23);
    sweep(head, bib, [[side * 0.034, -0.047, 0.191], [side * 0.038, -0.089, 0.188]], [0.01, 0.001]);
    for (let i = 0; i < 4; i++) {
      const y = 0.07 - i * 0.046;
      const edge = 0.177 + (i % 2) * 0.016;
      sweep(neck, i < 2 ? ash : silver, [[side * 0.102, y, 0.112], [side * 0.147, y - 0.01, 0.044],
        [side * edge, y - 0.058 - i * 0.006, -0.031 - 0.013 * (i % 3)]], [0.048, 0.038, 0.002], ash);
    }
    return ear;
  });

  const legs = [0, 1, 2, 3].map(i => {
    const hind = i > 1, side = i % 2 ? -1 : 1;
    const upper = joint(body, side * 0.105, hind ? 0.032 : 0, hind ? -0.31 : 0.301);
    const a = hind ? 0.265 : 0.263, b = hind ? 0.261 : 0.293, c = hind ? 0.17 : 0.107;
    const lower = joint(upper, 0, -a), hock = joint(lower, 0, -b), paw = joint(hock, 0, -c);
    oval(upper, silver, [0, -0.047, 0], [0.083, 0.187, hind ? 0.127 : 0.101], 0, 0, ash);
    sweep(upper, silver, [[0, -0.02, 0], [0, -a * 0.53, 0], [0, -a, 0]], [0.078, 0.07, 0.048], ash);
    sweep(lower, bib, [[0, 0.024, 0], [0, -0.083, 0], [0, -b, 0]], [0.049, hind ? 0.057 : 0.044, 0.031], silver);
    sweep(hock, bib, [[0, 0.012, 0], [0, -c, 0]], [0.034, 0.029], silver);
    oval(paw, bib, [0, -0.009, 0.019], [0.047, 0.039, 0.063], 0.09, 0, silver);
    for (const toe of [-1, 0, 1]) oval(paw, silver, [toe * 0.026, -0.028, 0.066 - Math.abs(toe) * 0.01],
      [0.02, 0.023, 0.032]);
    return { upper, lower, hock, paw, a, b, c, hind, offset: (i === 1 || i === 2) ? 0.5 : 0,
      planted: new Vec3(), start: new Vec3(), to: new Vec3(), swing: -1 };
  });
  s.build();
  yield;

  const was = new Vec3(), now = new Vec3(), ahead = new Vec3(), spot = new Vec3(), p = new Vec3();
  let fresh = true, stride = 0, pace = 0, focus = 0;
  // As on the stag, solve the upper two bones to the top of the short last bone.
  // The hock trails the hind paw. The elbow folds back and the stifle folds forward.
  function reach(leg: typeof legs[number], lift: number, fall: number) {
    const { a, b, c, upper, lower, hock, paw, hind } = leg;
    body.worldToLocal(p.copy(leg.planted)).sub(upper.position);
    const pitch = -0.68 * Math.atan2(p.z, -p.y) - (hind ? 0.19 : 0) + 0.38 * lift;
    const y = -p.y - c * Math.cos(pitch), z = p.z + c * Math.sin(pitch);
    const down = Math.hypot(p.x, y), roll = Math.atan2(p.x, y);
    const d = clamp(Math.hypot(down, z), Math.abs(a - b) + 0.001, a + b - 0.0001);
    const line = Math.atan2(-z, down);
    const bend = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    const hip = line + (hind ? -bend : bend);
    const knee = Math.atan2(-z - a * Math.sin(hip), down - a * Math.cos(hip));
    upper.rotation.set(lerp(hip, hind ? -1.22 : 0.74, fall), 0, roll * (1 - fall), 'ZXY');
    lower.rotation.x = lerp(knee - hip, hind ? 2.05 : -2.08, fall);
    hock.rotation.x = lerp(pitch - knee, hind ? -1.38 : 1.87, fall);
    paw.rotation.set(lerp(-pitch - body.rotation.x + 0.45 * lift, 0.35, fall), 0, -roll * (1 - fall));
  }

  function animate(st: AnimState) {
    const { t, dt } = st;
    if (!fresh && dt <= 0) return;
    const fall = ease(st.dead, 0, 0.72), a = st.action?.name === 'attack' ? st.action : null;
    const at = a?.t ?? 0, hit = a?.hit ?? 0.43, weight = (st.attackWeight ?? 1) * (1 - fall);
    const crouch = weight * ease(at, 0, hit - 0.17) * (1 - ease(at, hit - 0.17, hit));
    const bite = weight * ease(at, hit - 0.17, hit) * (1 - ease(at, hit + 0.045, hit + 0.36));
    const gape = weight * ease(at, 0.09, hit - 0.054) * (1 - ease(at, hit - 0.054, hit + 0.022));

    root.getWorldPosition(now);
    const travel = now.distanceTo(was);
    if (travel > 0.8) fresh = true;
    // An alternating diagonal trot, paced by distance actually covered, including the last steps into a bite.
    const speed = fresh || !dt ? 0 : Math.min(5.2, travel / dt);
    const follow = 1 - Math.exp(-dt * 14);
    pace = fresh ? 0 : lerp(pace, speed, follow);
    focus = fresh ? Number(!!a) : lerp(focus, Number(!!a), follow);
    const run = ease(pace, 0.12, 4.3) * (1 - fall), length = 0.78 + run * 0.86;
    if (!fresh) stride = (stride + travel / length) % 1;
    const wave = Math.sin(stride * TAU), rise = Math.cos((stride + 0.06) * TAU * 2);
    const alive = 1 - fall;
    const idle = (1 - run) * (1 - focus) * alive;
    const breath = Math.sin(t * 2.64) * idle;
    const listen = t % 8.7;
    const scan = pulse(listen, 0.65, 1.2, 2.1, 2.8) - 0.72 * pulse(listen, 5.6, 6.23, 6.55, 7.14);
    const scent = pulse(listen, 3.2, 3.94, 4.86, 5.36) * idle;
    const rain = ease(weather.rain, 0.04, 0.88) * (1 - focus) * alive;
    // Roll the head first, then the ruff and shoulders, keeping the same planted paw targets.
    const wetTime = weather.time % 11.3;
    const roll = rain * (1 - run) * pulse(wetTime, 1.6, 1.74, 2.05, 2.37);
    const shake = roll * Math.sin(wetTime * 28);
    const blink = pulse(listen, 1.28, 1.34, 1.375, 1.48) + pulse(listen, 6.7, 6.75, 6.8, 6.89);
    eyes.scale.y = 1 - 0.97 * Math.max(fall, blink * idle, 0.84 * roll, 0.21 * rain);
    body.position.set(0, lerp(0.60 + 0.019 * run * rise + 0.005 * breath - 0.074 * crouch, 0.196, fall),
      0.14 * bite - 0.07 * crouch - 0.04 * st.hit);
    body.rotation.set(0.13 * crouch - 0.068 * bite + 0.025 * run * wave, 0,
      0.035 * run * wave + 1.48 * fall + 0.048 * roll * Math.sin(wetTime * 28 - 2.1));
    neck.rotation.set(0.31 * crouch + 0.19 * bite + 0.09 * run + 0.045 * breath - 0.18 * st.hit + fall * 0.52
      + 0.24 * scent + 0.12 * rain, 0.08 * scan * idle, 0.12 * roll * Math.sin(wetTime * 28 - 1.05));
    head.rotation.set(-0.21 * crouch + 0.13 * bite - 0.06 * breath + scent * (0.23 + 0.035 * Math.sin(t * 16)),
      0.22 * scan * idle + 0.082 * shake, -0.06 * scan * idle + 0.29 * shake);
    jaw.rotation.x = 0.044 + gape * 0.71 + run * 0.115 + 0.017 * breath;
    tail.rotation.x = -0.4 + 0.48 * run + 0.09 * wave * run + 0.09 * crouch - 0.13 * rain;
    tail.rotation.y = 0.11 * Math.sin(t * 2.3) * idle + wave * run * 0.21 - 0.11 * shake;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const flick = pulse(listen, 0.39 + 5 * i, 0.5 + 5 * i, 0.59 + 5 * i, 0.88 + 5 * i) * idle;
      ears[i].rotation.set(-0.12 - 0.94 * (crouch + bite) - 0.33 * run - fall - 0.3 * flick - 0.42 * rain,
        side * (0.22 + 0.39 * flick) + 0.3 * scan * idle, -side * (0.15 * rain + 0.25 * flick) - 0.19 * shake);
    }

    ahead.copy(now).sub(was).setY(0);
    if (!fresh && travel > 0.0001) ahead.normalize().multiplyScalar((0.115 + run * 0.165) * ease(pace, 0, 1.5));
    else ahead.set(0, 0, 0);
    for (const leg of legs) {
      const { upper, planted, start, to, offset, hind } = leg;
      const turn = (stride + offset) % 1, duty = 0.57 - run * 0.21;
      // Target the ground under the shoulder or hip, independent of the rib cage's breathing and lunge.
      spot.set(upper.position.x, 0, upper.position.z + (hind ? -0.05 : 0.04));
      root.localToWorld(spot);
      spot.y = groundHeight(spot.x, spot.z) + 0.051;
      if (fresh) {
        planted.copy(spot);
        leg.swing = -1;
      }
      const off = planted.distanceTo(spot);
      if (leg.swing < 0 && !fall && (off > 0.31 || (turn >= duty && pace > 0.12) || (pace <= 0.12 && off > 0.127))) {
        leg.swing = 0;
        start.copy(planted);
      }
      let lift = 0;
      if (leg.swing >= 0 && !fall) {
        leg.swing = Math.min(1, leg.swing + dt * Math.max(4.5, pace / (length * (1 - duty))));
        if (leg.swing < 0.85 && turn >= duty) leg.swing = Math.max(leg.swing, (turn - duty) / (1 - duty));
        const remaining = 1 - leg.swing;
        to.copy(spot).addScaledVector(ahead, 1 + remaining * 2);
        to.y = groundHeight(to.x, to.z) + 0.051;
        planted.copy(start).lerp(to, smooth(leg.swing));
        lift = Math.sin(leg.swing * Math.PI);
        planted.y += lift * (0.067 + run * 0.068);
        if (leg.swing >= 1) leg.swing = -1;
      }
      reach(leg, lift, fall);
    }
    fresh = false;
    was.copy(now);
  }
  return { root, kit, head, height: 1.01, animate, reset() { fresh = true; stride = pace = 0; }, dispose() { kit.dispose(); } };
}
