// The two song perches face -X with a slight turn towards the open doors. The owl faces +Z.
// Dimensions in metres. Each bird keeps its own proportions, pose and cadence.
import { LitMaterial, type Node } from '../engine/api/index.ts';
import { sphere } from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { calling, cycles } from '../core/sounds/birds';
import { bar, bead, cord, group, part, sides, tau, type Paint } from './joineryKit';
import { contour, plume } from './joineryDove';
import { eye, plumage } from './joineryPlumage';
import { keepApart } from './rooms';

const black = new LitMaterial({ color: 0x100f18, roughness: .59 });
const ivory = new LitMaterial({ color: 0xffebc6, roughness: .46 });
const pulse = (t: number, at: number, half: number) => Math.cos(Math.min(1, Math.abs(t - at) / half) * tau / 4) ** 2;
const ease = (x: number) => .5 - .5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));

function oval(g: Node, mat: LitMaterial, x: number, y: number, z: number, a: number, b: number, c: number) {
  const o = part(g, sphere(1, 24, 16), mat, x, y, z);
  o.scale.set(a, b, c);
  return o;
}

// A brief turn, a steady gaze, then an independently timed return.
function hold(t: number, start: number, rise: number, release: number, fall: number) {
  return ease((t - start) / rise) - ease((t - release) / fall);
}

function toes(g: Node, mat: LitMaterial, width: number, grip: number, paired = false) {
  for (const s of sides) {
    const ankle = group(g, 0, 0, s * width);
    bar(ankle, mat, grip * .32, [0, 0, 0], [.006, .055, 0]);
    for (const t of sides) {
      const digits = paired ? [-.8, .8] : t < 0 ? [-1, 0, 1] : [0];
      for (const k of digits) {
        const z = k * grip * .77;
        const x = t * grip;
        cord(ankle, mat, .203 * grip, [[0, .001, 0], [.72 * x, -.13 * grip, .66 * z],
          [1.1 * x, -grip, z], [.97 * x, -1.45 * grip, z]]);
        for (const k of [.46, .88]) {
          const joint = bead(ankle, mat, k * x, (.26 - .89 * k) * grip, k * z, .223 * grip);
          joint.scale.z = .93;
        }
        cord(ankle, black, .104 * grip, [[x, -1.42 * grip, z], [.74 * x, -1.86 * grip, z], [.37 * x, -1.96 * grip, z]]);
      }
    }
  }
}

// The leading edge is rounded. Longer primaries pass under the shorter coloured coverts.
function folded(g: Node, x: number, y: number, z: number, span: number, bands: number[]) {
  return sides.map(s => {
    const side = group(g, x, y, z * s);
    side.scale.set(span, span, s * span);
    const arm = group(side, 0, 0, 0);
    arm.rotation.order = 'YZX';
    const wrist = group(arm, .073, -.02, 0);
    oval(arm, plumage(bands[0]), .049, -.018, 0, .068, .043, .022);
    for (let j = 0; j < 9; j++) {
      plume(wrist, plumage(bands[j % 3 === 0 ? 4 : 3], 'flight'), -.031, .026 - .005 * j,
        .008 - .001 * j, .165 - j * .009, .012, -.034 * j - .037);
    }
    const small = span < 1;
    for (let tier = 3; tier >= 0; tier--) for (let i = 0; i < 9; i++) {
      const v = (i + .36 * (tier % 2)) / 8.4, arch = Math.sin(Math.PI * v);
      const x = -.014 + tier * .027 + .014 * arch + .005 * Math.sin(i * 2.3 + tier);
      const len = .056 + .012 * tier + .01 * arch - v * .019;
      const f = plume(arm, plumage(bands[tier], 'flight'), x, .017 - .057 * v,
        .021 - tier * .0027 + .004 * arch, len, .0115, -.09 - v * .71 + .051 * tier);
      f.rotation.x = .73 * (v - .5);
    }
    for (let row = 1; row >= 0; row--) for (let k = 0; k < 7; k++) {
      const v = k / 6, z = .026 - .006 * (2 * v - 1) ** 2;
      const hue = small ? (k % 2 ? 0x64bada : 0x2176a9) : (k % 2 ? 0xec3b1c : 0xff672e);
      const f = plume(arm, plumage(hue, 'flight'), -.025 + .019 * row + .004 * Math.sin(k * 3.4),
        .018 - .05 * v, z, .039 - .006 * v, .011, -.16 - .52 * v);
      f.rotation.x = .69 * (v - .5);
    }
    keepApart(wrist, true);
    keepApart(arm, true);
    arm.name = s > 0 ? 'Near wing' : 'Far wing';
    return { arm, wrist };
  });
}

function tailFan(g: Node, x: number, length: number, palette: number[], taper: number) {
  const tail = group(g, x, -.019, 0);
  for (let i = -4; i <= 4; i++) {
    const f = group(tail, 0, -Math.abs(i) * .0015, 0);
    f.rotation.y = i * .052;
    plume(f, plumage(palette[Math.abs(i) % palette.length], 'flight'),
      0, 0, 0, length - taper * Math.abs(i), length * .073, 0).rotation.x = -tau / 4;
  }
  keepApart(tail, true);
  return tail;
}

function joints(feet: Node, body: Node, head: Node, bill: Node) {
  feet.name = 'Perched feet';
  head.name = 'Bird head';
  bill.name = 'Lower bill';
  for (const joint of [bill, head, body, feet]) keepApart(joint, true);
}

export function macaw(perch: Node, m: Paint) {
  const red = plumage(0xe63526), scarlet = plumage(0xfb4427), cheek = plumage(0xfff1d7);
  const feet = group(perch, 0, .018, 0);
  feet.rotation.y = tau / 4;
  toes(feet, m.slate, .029, .018, true);
  const body = group(feet, 0, .118, 0);
  body.rotation.y = .69 - tau / 4;
  contour(body, red, [
    [-.094, .032, 0, 0], [-.086, .029, .035, .039], [-.069, .019, .064, .058],
    [-.042, .004, .08, .071], [-.003, -.009, .089, .078], [.049, -.024, .088, .078],
    [.089, -.039, .075, .067], [.122, -.045, .057, .055], [.148, -.05, .038, .035], [.16, -.05, 0, 0],
  ]);
  const head = group(body, -.051, .133, 0);
  oval(head, scarlet, -.005, .017, 0, .078, .074, .069);
  const eyes = sides.map(s => {
    const side = group(head, 0, 0, 0);
    side.scale.z = s;
    const patch = oval(side, cheek, -.034, .013, .049, .052, .036, .021);
    patch.rotation.y = -.47;
    for (let i = 0; i < 4; i++) {
      // Short feather tracts break up the bare cheek along the bill.
      for (let j = 0; j < 7 - i; j++) {
        const x = -.029 + j * .008 + .003 * i, y = -.001 - i * .0055 - .006 * Math.sin(j * .55);
        const z = .021 * Math.sqrt(1 - (x / .052) ** 2 - (y / .036) ** 2);
        const stripe = plume(side, plumage(0xb63124, 'flight'), -.034 + .892 * x - .453 * z,
          .013 + y, .0496 + .453 * x + .892 * z, .0095, .0012, -.41 * Math.cos(j * .55));
        stripe.rotation.order = 'YZX';
        stripe.rotation.y = -.4 + x * 7;
      }
    }
    const lid = eye(head, -.041, .023, .0645 * s, .0114, s > 0 ? -.4 : Math.PI + .4, cheek, 'parrot');
    for (let k = 0; k < 6; k++) plume(side, plumage(k % 2 ? 0xe13921 : 0xc41c1f, 'flight'),
      -.008 + k * .009, .015, .065 - k * .003, .049, .011, -.91);
    return lid;
  });
  // The culmen curves down past the edge of the dark lower mandible.
  contour(head, ivory, [[-.056, -.119, .001, .001], [-.043, -.117, .008, .011],
    [-.023, -.112, .017, .019], [-.014, -.108, .023, .024], [-.006, -.096, .036, .028], [.012, -.091, .039, .031],
    [.031, -.081, .031, .027], [.044, -.072, .019, .019], [.05, -.067, 0, 0]]);
  const mandible = group(head, -.059, -.011, 0);
  oval(mandible, black, -.018, -.009, 0, .032, .024, .029);
  for (const s of sides) {
    bead(head, black, -.087, .029, .026 * s, .0038);
    const thigh = oval(body, red, .007, -.06, .034 * s, .036, .051, .029);
    thigh.rotation.z = .37;
  }
  const wings = folded(body, -.022, .056, .062, 1.13, [0xe33521, 0xffbd14, 0x13adbd, 0x164eb7, 0x21386f]);
  const tail = tailFan(body, .063, .272, [0xe73424, 0xb31f22, 0x1753ad, 0x009eaf], .027);
  joints(feet, body, head, mandible);
  return (age: number) => {
    const t = age % cycles.macaw, call = calling('macaw', t);
    const look = hold(t, .86, .34, 1.61, .37) + hold(t, 9.9, .44, 11.19, .62);
    const listen = hold(t, 7.14, .31, 8.12, .44) - .63 * hold(t, 15.21, .26, 16.43, .34);
    const groom = hold(t, 3.25, .68, 4.76, .61) + hold(t, 12.1, .64, 13.9, .68);
    const nibble = pulse(t, 4.06, .21) + pulse(t, 4.55, .24) + pulse(t, 13.14, .29) + pulse(t, 13.69, .18);
    const stretch = hold(t, 5.71, .51, 6.48, .66);
    const nod = pulse(t, 2.24, .29) + pulse(t, 2.675, .25);
    const breath = Math.sin(age * 3.17);
    body.rotation.z = -.081 + .013 * breath - nod * .074 + .038 * stretch;
    body.position.y = .118 + breath * .0019 - groom * .011;
    head.rotation.order = 'YXZ';
    head.rotation.set(-.265 * look + .23 * listen, look * .68 + groom * 2.19 - .36 * listen + .084 * stretch,
      -.045 - nod * .16 + groom * .64 + .16 * nibble + .036 * listen);
    head.position.x = -.051 + .018 * groom;
    head.position.y = .133 - .023 * groom + .004 * nod;
    head.position.z = .018 * groom;
    mandible.rotation.z = .29 * call + .17 * nibble;
    const blink = Math.max(pulse(t, 1.72, .1), pulse(t, 3.91, .16), pulse(t, 5.39, .121),
      pulse(t, 8.92, .11), pulse(t, 12.92, .153), pulse(t, 15.39, .102));
    for (const lid of eyes) lid(blink);
    for (const [i, { arm, wrist }] of wings.entries()) {
      const reach = hold(t, 5.7 + .09 * i, .49, 6.43 + .068 * i, .61);
      arm.rotation.set(-.97 * reach, -.91 * reach - .22 * i * groom, -.76 + .97 * reach + i * .17 * groom);
      wrist.rotation.z = -.129 + .46 * hold(t, 5.99 + .09 * i, .36, 6.57 + .068 * i, .5) + .1 * nibble * i;
    }
    tail.rotation.z = -.673 + .024 * breath - .136 * stretch + .11 * groom;
    tail.rotation.y = -.095 * look + groom * .19 - .11 * listen;
    return .22 * nod + stretch;
  };
}

// Project the dark eye stripe, cheek and cap together over a single continuous skull.
let cap: LitMaterial | undefined;
function capAndBib() {
  if (cap) return cap;
  const canvas = canvasOf(512), c = ctx2d(canvas);
  c.fillStyle = '#10192e'; c.fillRect(0, 0, 512, 512);
  c.fillStyle = '#fffef1'; c.beginPath(); c.moveTo(0, 61);
  c.lineTo(512, 61); c.lineTo(464, 243);
  c.bezierCurveTo(364, 435, 73, 415, 0, 264); c.fill();
  c.fillStyle = '#248dda'; c.beginPath(); c.moveTo(0, 0); c.lineTo(512, 0);
  c.lineTo(512, 77); c.quadraticCurveTo(267, 160, 0, 91); c.fill();
  c.fillStyle = '#0c1930'; c.beginPath(); c.moveTo(0, 217);
  c.bezierCurveTo(146, 128, 310, 177, 486, 256); c.lineTo(429, 319);
  c.quadraticCurveTo(226, 197, 0, 273); c.fill();
  for (let i = 0; i < 16000; i++) {
    const x = (i * 17.121) % 512, y = 256 * (1 + Math.sin(i * 1.718));
    c.strokeStyle = i % 3 ? '#ffffff48' : '#211e3642';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 17 + 6 * Math.cos(i), y + 4 + 7 * Math.sin(i)); c.stroke();
  }
  return cap = new LitMaterial({ map: textureFromCanvas(canvas, true), roughness: .93 });
}

export function blueTit(perch: Node, m: Paint) {
  const yellow = plumage(0xffdc48), ink = plumage(0x15223d);
  const feet = group(perch, 0, .012, 0);
  feet.rotation.y = tau / 4;
  toes(feet, m.slate, .015, .012);
  const body = group(feet, 0, .064, 0);
  contour(body, yellow, [[-.044, -.007, 0, 0], [-.039, -.008, .031, .024],
    [-.024, -.001, .054, .035], [-.005, .003, .071, .041], [.01, -.003, .067, .042],
    [.027, -.018, .051, .036], [.044, -.036, .027, .027], [.055, -.04, 0, 0]]);
  oval(body, plumage(0x809144), .014, .019, 0, .06, .024, .036).rotation.z = -.217;
  const head = group(body, -.038, .044, 0);
  const skull = sphere(1, 44, 32), p = skull.attributes.position;
  for (let i = 0; i < p.count; i++) skull.attributes.uv.setXY(i, .5 + .498 * p.getX(i), .5 + .498 * p.getY(i));
  part(head, skull, capAndBib(), -.004, .004, 0).scale.set(.041, .038, .037);
  const eyes = sides.map(s => eye(head, -.023, .012, .031 * s, .0065, s > 0 ? -.51 : Math.PI + .51, ink, 'tit'));
  const bill = group(head, -.038, .006, 0);
  const lower = group(bill, 0, -.002, 0);
  for (const t of sides) {
    const half = contourBill(t < 0 ? lower : bill, t > 0 ? ink : black);
    half.rotation.z = tau / 4 + t * .086;
  }
  const wings = folded(body, -.021, .016, .032, .476, [0x2e91c3, 0xf8fedf, 0x217acc, 0x183457, 0x599adc]);
  const tail = tailFan(body, .047, .083, [0x2067a7, 0x123462, 0x6e9dd9], .004);
  joints(feet, body, head, lower);
  return (age: number) => {
    const t = age % cycles.blueTit;
    // Crouch before a jump and again just after touch-down. The feet stay fixed the rest of the time.
    let x = .021, lift = 0, crouch = 0;
    for (const [start, dx] of hops) {
      const u = Math.max(0, Math.min(1, (t - start) / .255));
      x += u * dx;
      lift += 4 * u * (1 - u);
      crouch += pulse(t, start - .046, .081) + pulse(t, start + .301, .091);
    }
    const turn = hold(t, 1.96, .19, 2.68, .24);
    const glance = hold(t, .48, .103, 1.21, .135) + hold(t, 6.26, .134, 7.32, .16)
      + hold(t, 9.51, .147, 10.05, .163) - .7 * hold(t, 11.72, .16, 12.57, .19);
    const trill = calling('blueTit', t), sing = pulse(t, 3.77, .68);
    const peck = pulse(t, 5.21, .204) + pulse(t, 5.58, .148) + pulse(t, 10.47, .19);
    const breath = Math.sin(age * 6);
    feet.position.set(x, .012 + .054 * lift, 0);
    body.rotation.y = .59 + .29 * turn + .086 * glance - tau / 4;
    body.position.y = .059 + .0014 * breath - .009 * crouch - .01 * peck;
    body.rotation.z = -.103 - .19 * sing + .087 * crouch + .59 * peck + .033 * breath;
    head.rotation.order = 'YXZ';
    head.rotation.set(.215 * glance - .086 * turn, .72 * turn - .28 * glance + .09 * sing,
      -.026 - .18 * sing + .59 * peck - trill * .062 + .104 * glance - .114 * crouch);
    head.position.y = .044 + .003 * sing - .003 * lift - .0012 * breath;
    lower.rotation.z = .45 * trill;
    for (const lid of eyes) lid(Math.max(pulse(t, 1.43, .075), pulse(t, 3.07, .067),
      pulse(t, 5.23, .084), pulse(t, 8.07, .088), pulse(t, 11.98, .07)));
    tail.rotation.z = -.092 + .039 * breath + .32 * pulse(t, 1.34, .153) + .36 * pulse(t, 6.18, .167)
      - .24 * peck - .27 * lift + .18 * crouch;
    for (const { arm, wrist } of wings) {
      arm.rotation.set(-lift * .68, -lift * .67, -.14 + lift * .57 + crouch * .07);
      wrist.rotation.z = -.15 + lift * .26 + .11 * crouch;
    }
    return lift * .58 + peck * .32;
  };
}

const hops = [[.78, -.081], [1.86, .043], [2.78, .079], [4.71, -.047], [6.81, -.065], [9.05, .071]];

function contourBill(g: Node, material: LitMaterial) {
  const beak = group(g, 0, 0, 0);
  contour(beak, material, [[0, 0, .006, .009], [.007, 0, .004, .008], [.026, 0, .0003, .0003]]);
  return beak;
}

// Silk-fine facial feathers radiate from each eye. Project the painted face onto the
// curved ruff, keeping the cream bridge and russet margin across the notch.
let face: LitMaterial | undefined;
function facialDisc() {
  if (face) return face;
  const canvas = canvasOf(512), c = ctx2d(canvas);
  c.fillStyle = '#fff3d5';
  c.fillRect(0, 0, 512, 512);
  for (const s of sides) {
    const x = 256 + s * 90, y = 241;
    const iris = c.createRadialGradient(x, y, 25, x, y, 135);
    iris.addColorStop(0, '#2a1511');
    iris.addColorStop(.113, '#87452a');
    iris.addColorStop(.36, '#e3bd8f');
    iris.addColorStop(.91, '#fff7e6');
    iris.addColorStop(1, '#fff7e600');
    c.fillStyle = iris;
    c.fillRect(0, 0, 512, 512);
    let seed = 31;
    const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
    for (let i = 0; i < 2800; i++) {
      const a = i * 2.4, u = Math.cos(a), v = Math.sin(a);
      const r = 20 + rand() * 143;
      const end = r + 19 + rand() * 33;
      if (s * (x + end * u - 256) < -7) continue;
      c.lineWidth = .74 + .5 * rand();
      c.strokeStyle = i % 3 ? '#fffff474' : '#8653274c';
      c.beginPath();
      c.moveTo(x + r * u + 4 * v, y + r * v - 5 * u);
      c.quadraticCurveTo(x + (r + 15) * u, y + (r + 15) * v, x + end * u, y + end * v + 11);
      c.stroke();
    }
    const shadow = c.createRadialGradient(x, y - 2, 19, x, y - 2, 74);
    shadow.addColorStop(0, '#28130cfa');
    shadow.addColorStop(.36, '#4d2c1acc');
    shadow.addColorStop(1, '#73442700');
    c.fillStyle = shadow; c.fillRect(0, 0, 512, 512);
  }
  // A tawny fringe follows the heart outline, feathering inward in uneven, tapered strokes.
  for (let j = 0; j < 2300; j++) {
    const a = j * 2.4, [x, y] = disc(Math.cos(a), Math.sin(a));
    const d = .889 + .058 * Math.sin(j * .17) + .026 * Math.sin(j * 3.2);
    c.fillStyle = j % 4 ? '#844424a5' : '#edc28bc4';
    c.beginPath();
    c.moveTo(256 + 260 * x, 256 - 260 * y);
    c.lineTo(256 + 249 * x * d + 4 * y, 256 - 250 * y * d);
    c.lineTo(256 + 260 * x + y * 4, 256 - 260 * y + x * 4);
    c.fill();
  }
  face = new LitMaterial({ map: textureFromCanvas(canvas, true), roughness: .93 });
  return face;
}

// Sculpt both discs from a continuous surface. The notch above the bill and tapered chin give
// the barn owl its heart-shaped outline even when seen in profile.
function disc(x: number, y: number) {
  return [x * (1 + .123 * y), y > 0 ? y * (1 - .225 * Math.exp(-x * x * 16)) : y * (.931 - .24 * Math.abs(x))];
}

function ruff(g: Node, mat: LitMaterial, size: number, z: number) {
  const geo = sphere(1, 88, 64), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), front = p.getZ(i);
    const [u, v] = disc(x, y);
    const dx = Math.abs(u) - .36;
    const hollow = Math.exp(-18 * (dx * dx + (v - .06) ** 2));
    const brow = Math.exp(-16 * dx * dx - 95 * (v - .24 - .19 * dx) ** 2);
    const relief = .286 - .102 * hollow + .022 * brow + .032 * Math.exp(-86 * u * u);
    p.setXYZ(i, size * u, size * v, size * relief * front);
    geo.attributes.uv.setXY(i, .5 + p.getX(i) / (2.05 * size), .5 + v * .49);
  }
  geo.computeVertexNormals();
  part(g, geo, mat, 0, 0, z);
}

export function barnOwl(perch: Node) {
  const cream = plumage(0xffefd0), sable = plumage(0x663524), tawny = plumage(0xc49267, 'mantle');
  const feet = group(perch, 0, .02, 0);
  const legs = group(feet, 0, 0, 0);
  legs.rotation.y = tau / 4;
  toes(legs, plumage(0xbc9779), .032, .019, true);
  const body = group(feet, 0, .126, 0);
  contour(body, plumage(0xffefd2, 'flecks'), [[-.099, 0, 0, 0], [-.09, 0, .046, .051], [-.052, 0, .069, .075],
    [.004, 0, .076, .084], [.048, 0, .076, .077], [.079, 0, .061, .066], [.102, 0, .052, .057], [.117, 0, 0, 0]]);
  oval(body, tawny, 0, .014, -.044, .078, .103, .054);
  for (const s of sides) {
    oval(body, cream, .032 * s, -.079, 0, .028, .044, .034);
  }
  const head = group(body, 0, .126, .04);
  oval(head, tawny, 0, .01, -.019, .102, .087, .077);
  ruff(head, sable, .1, .034);
  ruff(head, facialDisc(), .097, .04);
  const eyes = sides.map(s => eye(head, s * .035, .006, .0559, .0164, s * .114, plumage(0x674331), 'owl'));
  const bill = group(head, 0, -.023, .061);
  oval(bill, ivory, 0, -.009, .004, .007, .014, .008);
  const bridge = group(head, 0, -.006, .069);
  contour(bridge, ivory, [[-.042, 0, .001, .002], [-.03, 0, .007, .013], [-.019, 0, .009, .016],
    [0, 0, .008, .013], [.017, 0, 0, 0]]);
  const wings = sides.map(s => {
    const wing = group(body, s * .059, .054, -.012);
    if (s === 1) wing.name = 'Near wing';
    wing.scale.x = s;
    oval(wing, tawny, .012, -.059, -.016, .037, .094, .077);
    const flank = group(wing, 0, 0, 0);
    flank.rotation.y = tau / 4;
    for (let j = 0; j < 8; j++) {
      const x = (j - 3) * .016;
      plume(flank, plumage(j % 2 ? 0xbb8252 : 0xe0bc96, 'barred'), x, -.036, .03 - .005 * Math.abs(j - 3),
        .156 - .01 * Math.abs(j - 5), .021, -1.23);
    }
    for (let tier = 3; tier >= 0; tier--) for (let j = 0; j < 6; j++) {
      const x = -.052 + .022 * j, y = -.024 * tier, z = .045 - .003 * (j - 2.6) ** 2;
      const covert = plume(flank, plumage((tier + j) % 3 ? 0xe3b88a : 0xbd916e, tier >= 2 ? 'barred' : 'covert'), x, y, z, .063, .019, -1.27);
      covert.rotation.x = (2.6 - j) * .24;
    }
    // The leading edge wraps around the chest. The inner ranks overlap the folded flank.
    for (let row = 3; row >= 0; row--) for (let k = 0; k < 5; k++) {
      const a = .12 + .287 * k + .144 * (row % 2);
      const f = plume(wing, plumage((row + k) % 3 ? 0xd4a06b : 0xc48c5d, row === 3 ? 'barred' : 'covert'),
        .014 + .034 * Math.sin(a), -.024 * row + .008 * Math.sin(k), -.017 + .078 * Math.cos(a),
        .061 + .002 * k + .006 * Math.cos(k + row), .011, -1.28 + .044 * k);
      f.rotation.order = 'YZX';
      f.rotation.y = .69 * a;
    }
    keepApart(wing, true);
    return wing;
  });
  joints(feet, body, head, bill);
  return (age: number) => {
    const t = age % cycles.barnOwl, call = calling('barnOwl', t);
    const cock = hold(t, 1.16, .42, 2.11, .35) - .73 * hold(t, 11.62, .25, 12.54, .68);
    const scan = hold(t, 2.52, .34, 3.42, .55) - .71 * hold(t, 8.7, .46, 10.28, .33)
      + .49 * hold(t, 15.1, .39, 16.44, .63);
    const bow = hold(t, 5.52, .63, 6.29, .72) + pulse(t, 17.6, 1.2);
    const stretch = hold(t, 5.96, .62, 6.83, .58) + pulse(t, 18.9, .71);
    const breath = Math.sin(age * 2.33);
    body.position.y = .126 + breath * .0017 - .017 * bow;
    body.rotation.x = .063 + .26 * bow + .009 * breath;
    body.rotation.y = -.13 * scan;
    head.rotation.order = 'YXZ';
    head.rotation.set(-.033 - .085 * call + .17 * bow + .068 * scan, -.91 * scan + .125 * cock,
      -.395 * cock + .056 * scan);
    head.position.x = .014 * cock - .012 * scan;
    head.position.y = .126 - .009 * bow + .004 * call - .0014 * breath;
    head.position.z = .04 + .013 * cock - .014 * Math.abs(scan);
    bill.rotation.x = -.47 * call;
    const blink = Math.max(pulse(t, 2.61, .129), pulse(t, 5.99, .35), pulse(t, 9.81, .12),
      hold(t, 13.5, .17, 13.78, .32), pulse(t, 18.26, .159));
    for (const lid of eyes) lid(blink);
    for (const wing of wings) {
      const s = Math.sign(wing.position.x);
      wing.rotation.z = s * (.045 + (.62 + .119 * s) * stretch);
      wing.rotation.x = .21 * stretch - .16 * bow;
    }
    return .26 * bow + .71 * stretch;
  };
}
