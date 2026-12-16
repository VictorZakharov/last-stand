// The two song perches face -X with a slight turn towards the open doors. The owl faces +Z.
// Dimensions in metres. Each bird keeps its own proportions, pose and cadence.
import { DoubleSide, LitMaterial, type Node } from '../engine/api/index.ts';
import { sphere } from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { calling, cycles } from '../core/sounds/birds';
import { bar, bead, cord, group, part, sides, tau, type Paint } from './joineryKit';
import { contour, featherMaps, plumageMap, plume } from './joineryDove';
import { keepApart } from './rooms';

const colours = new Map<number, LitMaterial>();
function plumage(color: number, vane = false) {
  const key = vane ? color + 0x1000000 : color;
  if (!colours.has(key)) colours.set(key, new LitMaterial({
    color, map: featherMaps()[vane ? 0 : 1], side: DoubleSide, roughness: .79,
  }));
  return colours.get(key)!;
}

const black = new LitMaterial({ color: 0x100f18, roughness: .59 });
const pupil = new LitMaterial({ color: 0x040208, roughness: .71, metalness: .95, envMapIntensity: .02 });
const glint = new LitMaterial({ color: 0xfffdf5, emissive: 0xeefcff, emissiveIntensity: .76 });
const ivory = new LitMaterial({ color: 0xffebc6, roughness: .46 });
const pulse = (t: number, at: number, half: number) => Math.cos(Math.min(1, Math.abs(t - at) / half) * tau / 4) ** 2;
const ease = (x: number) => .5 - .5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));

function oval(g: Node, mat: LitMaterial, x: number, y: number, z: number, a: number, b: number, c: number) {
  const o = part(g, sphere(1, 24, 16), mat, x, y, z);
  o.scale.set(a, b, c);
  return o;
}

function eye(g: Node, mat: LitMaterial, x: number, y: number, z: number, r: number, yaw: number, size: number) {
  const socket = group(g, x, y, z);
  socket.rotation.y = yaw;
  const lid = group(socket, 0, 0, 0);
  oval(lid, black, 0, 0, 0, r * 1.16, r * 1.11, r * .43);
  oval(lid, mat, 0, 0, .2 * r, r, r, r * .43);
  oval(lid, pupil, 0, 0, .49 * r, r * size, r * size, r * .37);
  bead(lid, glint, -.26 * r, .29 * r, .805 * r, r * .173);
  bead(lid, ivory, .26 * r, -.27 * r, .79 * r, r * .076);
  keepApart(lid, true);
  return lid;
}

function toes(g: Node, mat: LitMaterial, width: number, grip: number, paired = false) {
  for (const s of sides) {
    const ankle = group(g, 0, 0, s * width);
    bar(ankle, mat, grip * .32, [0, 0, 0], [.006, .055, 0]);
    for (const t of sides) {
      const digits = paired ? [-.62, .62] : t < 0 ? [-1, 0, 1] : [0];
      for (const k of digits) {
        const z = k * grip * .77;
        const x = t * grip;
        cord(ankle, mat, .203 * grip, [[0, .001, 0], [.72 * x, -.13 * grip, .66 * z],
          [1.1 * x, -grip, z], [.97 * x, -1.45 * grip, z]]);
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
      plume(wrist, plumage(bands[j % 3 === 0 ? 4 : 3], true), -.031, .026 - .005 * j,
        .008 - .001 * j, .165 - j * .009, .012, -.034 * j - .037);
    }
    for (let tier = 3; tier >= 0; tier--) for (let i = 0; i < 8; i++) {
      const v = i / 7;
      const f = plume(arm, plumage(bands[tier], true), -.012 + tier * .029, .016 - .055 * v,
        .022 - tier * .003 + .003 * Math.sin(Math.PI * v), .067 + .011 * tier - v * .013, .012, -.15 - v * .62 + .072 * tier);
      f.rotation.x = .6 * (v - .5);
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
    plume(f, plumage(palette[Math.abs(i) % palette.length], true),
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
    for (let i = 0; i < 3; i++) {
      // Arcs of fine facial feathers follow the sloping cheek.
      const pts = Array.from({ length: 9 }, (_, k) => {
        const x = (k - 4) * .006, y = -.006 - i * .006 - .004 * Math.sin(k * Math.PI / 8);
        const z = .021 * Math.sqrt(1 - (x / .052) ** 2 - (y / .036) ** 2);
        return [-.034 + .892 * x - .453 * z, .013 + y, .049 + .453 * x + .892 * z];
      });
      cord(side, red, .001, pts);
    }
    const lid = eye(head, m.gilt, -.041, .023, .069 * s, .0113, s > 0 ? -.4 : Math.PI + .4, .69);
    for (let k = 0; k < 6; k++) plume(side, plumage(k % 2 ? 0xe13921 : 0xc41c1f, true),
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
    const look = pulse(t, 1.22, .78) + pulse(t, 10.6, 1.16);
    const groom = pulse(t, 4.19, 1.14) + pulse(t, 13.37, 1.46);
    const stretch = pulse(t, 6.31, .864);
    const nod = pulse(t, 2.24, .29) + pulse(t, 2.675, .25);
    const breath = Math.sin(age * 3.54);
    body.rotation.z = -.081 + .018 * breath - nod * .097 + .038 * stretch;
    body.position.y = .118 + breath * .0025 - groom * .018;
    head.rotation.order = 'YXZ';
    head.rotation.set(-.28 * look + .096 * Math.sin(age * 2.41), .127 * breath + look * .65 + groom * 2.18,
      .096 * breath - nod * .16 + groom * (.81 + .11 * Math.sin(age * 21)));
    head.position.y = .133 - .026 * groom;
    mandible.rotation.z = .29 * call + .16 * groom * Math.sin(age * 21);
    for (const eye of eyes) eye.scale.y = 1 - .96 * Math.max(0, Math.cos(age * 2.13 + .49)) ** 256;
    for (const { arm, wrist } of wings) {
      arm.rotation.set(-.98 * stretch, -.94 * stretch, -.76 + 1.06 * stretch);
      wrist.rotation.z = -.129 + .46 * stretch;
    }
    tail.rotation.z = -.673 + .05 * breath - .136 * stretch;
    tail.rotation.y = .082 * Math.sin(age * 1.54) + groom * .19;
    return .22 * nod + stretch;
  };
}

export function blueTit(perch: Node, m: Paint) {
  const yellow = plumage(0xffdc48), white = plumage(0xfffdef), cap = plumage(0x258cda), ink = plumage(0x15223d);
  const feet = group(perch, 0, .012, 0);
  feet.rotation.y = tau / 4;
  toes(feet, m.slate, .015, .012);
  const body = group(feet, 0, .064, 0);
  contour(body, yellow, [[-.044, -.007, 0, 0], [-.039, -.008, .031, .024],
    [-.024, -.001, .054, .035], [-.005, .003, .071, .041], [.01, -.003, .067, .042],
    [.027, -.018, .051, .036], [.044, -.036, .027, .027], [.055, -.04, 0, 0]]);
  oval(body, plumage(0x809144), .014, .019, 0, .06, .024, .036).rotation.z = -.217;
  const head = group(body, -.038, .044, 0);
  oval(head, ink, 0, -.005, 0, .038, .03, .036);
  oval(head, white, -.005, .009, 0, .039, .032, .036);
  oval(head, cap, -.002, .024, 0, .033, .019, .03);
  const eyes = sides.map(s => {
    const side = group(head, 0, 0, 0);
    side.scale.z = s;
    oval(side, white, -.012, .001, .023, .027, .014, .013);
    cord(side, ink, .0048, [[-.043, .007, .006], [-.023, .011, .031], [-.006, .011, .035],
      [.017, .004, .029], [.026, -.009, .017]]);
    for (let i = 0; i < 4; i++) {
      plume(side, plumage(0xfaffff, true), -.018 + i * .004, .002 - .003 * i, .035 - .001 * i,
        .015, .0026, -.22);
    }
    return eye(head, m.bronze, -.023, .012, .032 * s, .0065, s > 0 ? -.51 : Math.PI + .51, .88);
  });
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
    const turn = ease((t - 2) / .19) - ease((t - 2.81) / .24);
    const trill = calling('blueTit', t), sing = pulse(t, 3.77, .68);
    const peck = pulse(t, 5.21, .204) + pulse(t, 5.58, .148) + pulse(t, 10.47, .19);
    const breath = Math.sin(age * 6);
    feet.position.set(x, .012 + .054 * lift, 0);
    body.rotation.y = .59 + .37 * turn - tau / 4;
    body.position.y = .059 + .0014 * breath - .009 * crouch - .01 * peck;
    body.rotation.z = -.103 - .19 * sing + .087 * crouch + .59 * peck + .033 * breath;
    head.rotation.order = 'YXZ';
    head.rotation.set(.21 * Math.sin(3.3 * age), .32 * Math.tanh(4 * Math.sin(age * 2.86)) + .57 * turn,
      .067 * breath - .17 * sing + .49 * peck - trill * .062);
    lower.rotation.z = .45 * trill;
    for (const eye of eyes) eye.scale.y = 1 - .96 * Math.max(0, Math.sin(2.72 * age)) ** 420;
    tail.rotation.z = -.048 + .094 * breath + .48 * pulse(t, 1.48, .22) + .4 * pulse(t, 6.55, .19);
    for (const { arm, wrist } of wings) {
      arm.rotation.set(-lift * .65, -lift * .77, -.14 + lift * .68);
      wrist.rotation.z = -.15 + lift * .25;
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
    const x = 256 + s * 96, y = 240;
    const iris = c.createRadialGradient(x, y, 32, x, y, 135);
    iris.addColorStop(0, '#713a25');
    iris.addColorStop(.31, '#dfb377');
    iris.addColorStop(.91, '#fff7e6');
    iris.addColorStop(1, '#fff7e600');
    c.fillStyle = iris;
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1600; i++) {
      const a = i * 2.4, u = Math.cos(a), v = Math.sin(a);
      const r = 54 + 42 * Math.sin(i * .173) + 14 * Math.cos(i * .31);
      const end = r + 105 + 37 * Math.sin(i * 1.18);
      c.strokeStyle = i % 3 ? '#fffff42a' : '#86532729';
      c.beginPath();
      c.moveTo(x + r * u, y + r * v);
      c.quadraticCurveTo(x + (r + 51) * u, y + (r + 51) * v, x + end * u, y + end * v + 12);
      c.stroke();
    }
  }
  face = new LitMaterial({ map: textureFromCanvas(canvas, true), roughness: .93 });
  return face;
}

// Sculpt both discs from a continuous surface. The notch above the bill and tapered chin give
// the barn owl its heart-shaped outline even when seen in profile.
function ruff(g: Node, mat: LitMaterial, size: number, z: number) {
  const geo = sphere(1, 56, 40), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), front = p.getZ(i);
    const v = y > 0 ? y * (1 - .29 * Math.exp(-x * x * 14)) : y + .19 * Math.abs(x) * -y;
    p.setXYZ(i, size * x * (1 + .127 * y), size * v, size * .286 * front);
    geo.attributes.uv.setXY(i, .5 + p.getX(i) / (2.05 * size), .5 + v * .49);
  }
  geo.computeVertexNormals();
  part(g, geo, mat, 0, 0, z);
}

let freckled: LitMaterial | undefined;
export function barnOwl(perch: Node, m: Paint) {
  const cream = plumage(0xffefd0), sable = plumage(0x663524), tawny = plumage(0xbc733c);
  const feet = group(perch, 0, .02, 0);
  const legs = group(feet, 0, 0, 0);
  legs.rotation.y = tau / 4;
  toes(legs, m.bronze, .032, .019, true);
  const body = group(feet, 0, .126, 0);
  freckled ??= new LitMaterial({ map: plumageMap(true), color: 0xffe5bb, roughness: .88 });
  contour(body, freckled, [[-.099, 0, 0, 0], [-.09, 0, .046, .051], [-.052, 0, .069, .075],
    [.004, 0, .076, .084], [.048, 0, .076, .077], [.079, 0, .061, .066], [.102, 0, .052, .057], [.117, 0, 0, 0]]);
  oval(body, tawny, 0, .014, -.044, .078, .103, .054);
  for (const s of sides) {
    oval(body, cream, .032 * s, -.079, 0, .028, .044, .034);
  }
  const head = group(body, 0, .126, .04);
  oval(head, tawny, 0, .012, -.032, .1, .086, .079);
  ruff(head, sable, .102, .032);
  ruff(head, facialDisc(), .096, .037);
  const eyes = sides.map(s => {
    const x = s * .036;
    const lid = eye(head, sable, x, .006, .061, .0159, s * .147, .907);
    lid.scale.z = .63;
    return lid;
  });
  const bill = group(head, 0, -.023, .06);
  oval(bill, m.bronze, 0, -.009, .004, .009, .016, .008);
  const bridge = group(head, 0, -.005, .063);
  contour(bridge, m.ivory, [[-.046, 0, .001, .002], [-.03, 0, .009, .017], [-.019, 0, .013, .019],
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
      plume(flank, plumage(j % 2 ? 0x76412d : 0xb07649, true), x, -.036, .03 - .005 * Math.abs(j - 3),
        .156 - .01 * Math.abs(j - 5), .021, -1.23);
    }
    for (let tier = 3; tier >= 0; tier--) for (let j = 0; j < 6; j++) {
      const x = -.052 + .022 * j, y = -.024 * tier, z = .045 - .003 * (j - 2.6) ** 2;
      const covert = plume(flank, plumage((tier + j) % 3 ? 0xb26e3a : 0x804e3b, true), x, y, z, .063, .019, -1.27);
      covert.rotation.x = (2.6 - j) * .24;
    }
    keepApart(wing, true);
    return wing;
  });
  joints(feet, body, head, bill);
  return (age: number) => {
    const t = age % cycles.barnOwl, call = calling('barnOwl', t);
    const cock = pulse(t, 1.57, .85) + pulse(t, 12.3, .97);
    const scan = ease((t - 2.37) / .58) - ease((t - 3.63) / .56);
    const bow = pulse(t, 5.96, .8) + pulse(t, 17.6, 1.2);
    const stretch = pulse(t, 6.68, .71) + pulse(t, 18.9, .71);
    const breath = Math.sin(age * 3.06);
    body.position.y = .126 + breath * .002 - .024 * bow;
    body.rotation.x = .084 + .31 * bow + .015 * breath;
    head.rotation.order = 'YXZ';
    head.rotation.set(.095 * breath - .092 * call + .29 * bow, .27 * Math.sin(t * tau / 5.4) - 1.16 * scan,
      -.62 * cock + .06 * breath);
    head.position.x = .019 * cock;
    head.position.y = .126 - .009 * bow + .007 * call;
    bill.rotation.x = -.47 * call;
    for (const eye of eyes) eye.scale.y = 1 - .96 * Math.max(bow, pulse(t, 2.41, .115), pulse(t, 7.39, .17), pulse(t, 13.5, .28));
    for (const wing of wings) wing.rotation.z = Math.sign(wing.position.x) * (.045 + .74 * stretch);
    return .26 * bow + .71 * stretch;
  };
}
