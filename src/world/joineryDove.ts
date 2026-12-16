// A perched dove. Local -x is the bill and z runs across the shoulders.
// Each wing folds along the flank. Its outer feathers trail the shoulder as it opens.
import { DoubleSide, LitMaterial, type Node } from '../engine/api/index.ts';
import { plane } from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { DOVE_CUES } from '../core/sounds/dove';
import { keepApart } from './rooms';
import { bar, bead, cord, group, part, sides, tau, turned, type Paint } from './joineryKit';
import { textile } from './joineryArt';

export const DOVE_CYCLE = 17.6;
let plumage: LitMaterial[] | undefined;

export function plumageMap(spotted = false) {
  const canvas = canvasOf(512), c = ctx2d(canvas);
  const shade = c.createLinearGradient(0, 0, 0, 512);
  ['#eee6d6', '#fff9ea', '#ede1db', '#ccd1de', '#939fac'].forEach((col, i) => shade.addColorStop(i / 4, col));
  c.fillStyle = shade;
  c.fillRect(0, 0, 512, 512);
  let seed = 7;
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296;
  // Overlapping rounded scallops, each with its own downy barbs and warm central shaft.
  for (let row = 19; row >= 0; row--) for (let k = 0; k <= 19; k++) {
    const x = (k - .5 * (row % 2)) * 512 / 19, y = row * 29 - 26;
    c.beginPath();
    c.moveTo(x - 14, y); c.bezierCurveTo(x - 16, y + 45, x + 16, y + 45, x + 14, y);
    c.fillStyle = row % 3 === 0 ? '#fff7e849' : '#fffef04e'; c.fill();
    c.strokeStyle = '#5261774a'; c.lineWidth = 1.7; c.stroke();
    for (let i = 0; i < 42; i++) {
      const offset = (rand() - .5) * 27, h = rand() * 14 + 15 - offset * offset * .04;
      c.strokeStyle = i % 3 ? '#fffdf785' : '#72544049'; c.lineWidth = .72;
      c.beginPath(); c.moveTo(x + offset * .43, y + h - 18); c.lineTo(x + offset, y + h); c.stroke();
    }
    if (spotted && (k + row * 2) % 3 === 1) {
      c.fillStyle = '#623817cf';
      c.beginPath(); c.ellipse(x, y + 24, 2.2, 3.5, -.16, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fffff8';
      c.beginPath(); c.ellipse(x, y + 26, 1.4, 1.8, 0, 0, Math.PI * 2); c.fill();
    }
  }
  return textureFromCanvas(canvas, true);
}

let prints: ReturnType<typeof plumageMap>[] | undefined;
export function featherMaps() {
  return prints ??= [textile('feather'), plumageMap()];
}

function feathers() {
  const [map, down] = featherMaps();
  return [0xf2e6cd, 0xb9c7df, 0xfffef6, 0xf9f9ff, 0xe8eee9, 0x7abfae].map((color, i) =>
    new LitMaterial({ map: i < 3 || i === 5 ? map : down, color, roughness: i === 5 ? .4 : .87, side: DoubleSide }));
}

// Pinched at the quill, convex down the shaft, narrower on the leading edge.
export function plume(g: Node, mat: LitMaterial, x: number, y: number, z: number, length: number, w: number, a: number) {
  const geo = plane(1, 1, 16, 6), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + .5, v = p.getY(i) * 2;
    const spread = Math.pow(Math.sin(Math.PI * u), .46) * (.66 + .49 * u);
    p.setXYZ(i, u * length, w * v * spread + length * .047 * u * u, w * .32 * (1 - v * v) * spread);
  }
  geo.computeVertexNormals();
  const f = part(g, geo, mat, x, y, z);
  f.rotation.z = a;
  return f;
}

// Each row is the height, chest centre and radii along and across the body.
export function contour(g: Node, mat: LitMaterial, rows: number[][]) {
  const mesh = turned(g, mat, 0, 0, 0, rows.map(([y, , r]) => [r, y]));
  const geo = mesh.geometry, p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [, x, rx, rz] = rows[i % rows.length];
    p.setXYZ(i, x + p.getX(i), p.getY(i), p.getZ(i) * rz / Math.max(.0001, rx));
  }
  geo.computeVertexNormals();
}

export function dove(perch: Node, m: Paint) {
  const [cream, ash, snow, down, breast, teal] = plumage ??= feathers();
  const feet = group(perch, 0, .015, 0);
  feet.name = 'Dove feet';
  feet.rotation.y = .54;
  const coral = new LitMaterial({ color: 0xc8735d, roughness: .77 });
  const iris = new LitMaterial({ color: 0x030202, metalness: 1, roughness: .965, envMapIntensity: .01 });
  const glint = new LitMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .57 });
  for (const s of sides) {
    const leg = group(feet, 0, 0, s * .027);
    bar(leg, coral, .005, [0, 0, 0], [.011, .049, 0]);
    for (let k = -1; k <= 1; k++) {
      const x = -.021 + Math.abs(k) * .004;
      cord(leg, coral, .0026, [[.004, .002, 0], [-.011, .001, k * .008], [x, -.012, k * .011], [x + .003, -.022, k * .011]]);
    }
    cord(leg, coral, .003, [[0, .004, 0], [.014, -.002, 0], [.017, -.016, 0]]);
  }
  const body = group(feet, 0, .103, 0);
  contour(body, breast, [
    [-.071, -.009, 0, 0], [-.067, -.006, .048, .031], [-.053, .003, .092, .054],
    [-.028, .01, .124, .069], [0, .006, .133, .075], [.026, -.011, .117, .069],
    [.046, -.041, .087, .059], [.063, -.067, .058, .049], [.091, -.079, .041, .04], [.111, -.084, .018, .019],
  ]);
  const head = group(body, -.08, .087, 0);

  head.name = 'Dove head';
  contour(head, down, [
    [-.029, -.006, .021, .027], [-.016, -.009, .039, .038], [-.003, -.012, .048, .043],
    [.013, -.012, .052, .045], [.032, -.012, .048, .042], [.046, -.011, .039, .035],
    [.056, -.009, .027, .023], [.062, -.008, 0, 0],
  ]);
  const eyes = sides.map(s => {
    for (let i = 0; i < 6; i++) {
      const u = i / 5;
      const tuft = plume(head, i === 1 || i === 2 ? cream : snow,
        -.028 + u * .016, .008 - u * .016, s * (.039 - u * .002), .032, .006, -.19 + u * .4);
      tuft.rotation.y = s * .08;
    }
    const eye = group(head, -.033, .019, .039 * s);
    eye.rotation.y = s > 0 ? -.39 : Math.PI + .39;
    bead(eye, coral, 0, 0, 0, .012).scale.set(1.11, .97, .34);
    bead(eye, m.bronze, 0, 0, .002, .0107).scale.z = .33;
    bead(eye, iris, 0, 0, .003, .01).scale.z = .69;
    bead(eye, glint, -.003, .003, .009, .0021);
    bead(eye, m.pearl, .004, -.002, .009, .001);
    keepApart(eye, true);
    return eye;
  });
  const bill = group(head, -.057, .006, 0);
  for (const s of sides) {
    const half = turned(bill, s > 0 ? coral : m.bronze, 0, s * .003, 0, [[.012, 0], [.009, .018], [.005, .036], [.001, .045]]);
    half.scale.x = .47;
    half.rotation.z = 1.707 + s * .062;
    bead(bill, m.ivory, -.006, .008, s * .004, .006).scale.x = 1.55;
    bead(bill, m.walnut, -.012, .008, s * .008, .0021);
  }

  const tail = group(body, .073, -.019, 0);
  const fans: Node[] = [];
  for (let i = -5; i <= 5; i++) {
    const fan = group(tail, 0, -.0012 * Math.abs(i), 0);
    fan.rotation.y = i * .079;
    fans.push(fan);
    keepApart(fan, true);
    plume(fan, Math.abs(i) > 3 ? ash : cream, 0, 0, 0, .155 - .006 * Math.abs(i), .016, 0).rotation.x = -tau / 4;
  }
  const throat = bead(body, breast, -.087, .032, 0, .044);
  keepApart(throat);
  for (const s of sides) for (let row = 0; row < 3; row++) for (let j = 0; j < 6; j++) {
    const a = (j + .5 * (row % 2)) * .17;
    const tuft = plume(body, row === 0 ? snow : cream, -.084 - (.034 - .005 * row) * Math.cos(a),
      .034 - row * .016, s * (.058 + row * .006) * Math.sin(a), .031, .0065, -1.19 + a * .5);
    tuft.rotation.y = s * (.6 - a);
  }
  const wings = sides.map(s => {
    const side = group(body, 0, 0, 0);
    side.scale.z = s;
    for (let i = 0; i < 6; i++) {
      plume(side, i < 2 ? snow : i < 5 ? teal : cream, -.095 + .007 * i, .05 + .002 * i, .045 + .0027 * i, .049, .011, -.61);
    }
    for (let j = 0; j < 9; j++) {
      const angle = j * .255;
      plume(side, j % 3 ? snow : cream, -.034 + .021 * Math.cos(angle), .022 - .042 * Math.sin(angle),
        .074 + .002 * Math.cos(angle), .046, .012, -.38 - angle * .46);
    }
    const arm = group(side, -.043, .026, .052);
    arm.name = s > 0 ? 'Dove wing' : 'Far wing';
    arm.rotation.order = 'YZX';
    const wrist = group(arm, .087, -.024, .009);
    bead(arm, breast, .046, -.019, .009, .042).scale.set(1.58, 1, .53);
    for (let i = 0; i < 10; i++) {
      plume(wrist, i % 3 ? cream : ash, -.022, .022 - i * .004, .009 - i * .0014,
        .159 - .0058 * i, .014, -.036 * i - .024);
    }
    for (let i = 0; i < 9; i++) {
      plume(arm, ash, .032, .008 - i * .004, .026 - i * .001, .105 - .004 * i, .014, -.085 * i);
    }
    for (let tier = 0; tier < 3; tier++) for (let i = 0; i < 7; i++) {
      const a = i / 6;
      plume(arm, tier === 1 ? cream : snow, -.013 + tier * .024, .009 - a * .032, .032 - tier * .003 - i * .0007,
        .068 - a * .017, .013, -.95 * a + .021 * tier);
    }
    keepApart(wrist, true);
    keepApart(arm, true);
    return { arm, wrist };
  });
  for (const moving of [head, tail, body, feet]) keepApart(moving, true);

  return (t: number) => {
    // One short, two-beat stretch per long rest. Ease the shoulders in and out
    // before the wrist and tail settle. Most of the time just breathe and look around.
    const phase = t % DOVE_CYCLE;
    const pulse = (centre: number, half: number) => Math.cos(Math.min(1, Math.abs(phase - centre) / half) * tau / 4) ** 2;
    const call = pulse(DOVE_CUES.coo + .38, .38) + pulse(DOVE_CUES.coo + 1.43, .58);
    const preen = pulse(3.66, 1.01) + pulse(12.9, 1.23);
    const peck = pulse(7.71, .32) + pulse(8.25, .29) + pulse(14.8, .37);
    // A short hop along the perch and back. The toes travel with the body only during flight.
    const hop = (start: number) => Math.max(0, Math.min(1, (phase - start) / .35));
    const out = hop(6.58), back = hop(10.11);
    const lift = Math.sin(out * Math.PI) + Math.sin(back * Math.PI);
    feet.position.set(-.064 * (out - back), .015 + lift * .062, 0);
    feet.rotation.y = .54 + .19 * (out - back) - .19 * preen;
    throat.scale.set(1 + .34 * call, 1 + .26 * call, .95 + .32 * call);
    const u = (phase - DOVE_CUES.flutter + .09) / 1.36;
    const open = u > 0 && u < 1 ? Math.sin(u * Math.PI) ** 2 : 0;
    const beat = Math.cos(tau * 2.46 * (u - .5));
    for (const { arm, wrist } of wings) {
      arm.rotation.set(-open * 1.25, -open * 1.19, -.14 + open * (.87 + .53 * beat));
      wrist.rotation.set(-.23 * open, -.27 * open, -.06 + open * .37 * Math.sin(tau * 2.46 * (u - .5)));
    }
    const breath = Math.sin(t * 2.93);
    body.position.y = .105 + .0023 * breath + .006 * open * beat;
    body.rotation.z = -.079 + .015 * breath - .041 * open * beat + .47 * peck - .128 * call;
    body.position.y -= .013 * peck + .01 * preen;
    body.rotation.x = -.115 * preen;
    head.rotation.order = 'YXZ';
    const glance = Math.tanh(3.2 * Math.sin(t * 1.27));
    head.rotation.y = .264 * glance + .062 * Math.sin(t * 3.17);
    head.rotation.y += 2.14 * preen + .21 * peck;
    head.rotation.x = -.28 * preen + .14 * Math.sin(t * 2.31);
    head.position.y = .087 - .019 * preen - .011 * peck + .009 * call;
    head.rotation.z = preen * (.87 + .12 * Math.sin(t * 24)) + .52 * peck + .06 * breath + .31 * Math.pow(Math.max(0, Math.sin(t * 1.49)), 16);
    for (const eye of eyes) eye.scale.y = 1 - .949 * Math.max(0, Math.cos(t * 1.93 + .46)) ** 370;
    tail.rotation.z = -.148 - .108 * open * beat + .014 * breath;
    const spread = .057 * open + .039 * lift + .042 * pulse(9.6, .47);
    fans.forEach((fan, i) => { fan.rotation.y = (i - 5) * (.079 + spread); });
    return open + lift * .54;
  };
}
