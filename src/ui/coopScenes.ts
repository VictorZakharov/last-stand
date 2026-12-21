// One ridge and treeline for the paths into co-op. Gather at the campfire
// to open a room and follow the lights to the cottage to visit a friend.
import { uiScales } from './scale';
import type { Mark } from './kit/sheetRules';
import { now, reducedMotion } from './kit/motion';
import { runsOnTheClock } from './kit/sheetDirty';
import type { Painted, Rule } from './kit/sheet';
import { engraving } from './gearTrim';

type Brush = CanvasRenderingContext2D;

function pine(c: Brush, x: number, foot: number, height: number, ink: string) {
  c.save();
  c.translate(x, foot);
  c.scale(height / 60, height / 60);
  c.fillStyle = ink;
  c.fill(new Path2D('M0 -60L-5 -43L-2 -45L-9 -34L-5 -36L-11 -25L-6 -27L-13 -15L-8 -18L-15 -6L-2 -8L-1 0H1L2 -8L15 -6L8 -18L13 -15L6 -27L11 -25L5 -36L9 -34L2 -45L5 -43Z'));
  c.restore();
}

function light(c: Brush, x: number, y: number, r: number, colour: string) {
  const glow = c.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, 'transparent');
  c.fillStyle = glow;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function cottage(c: Brush) {
  const shape = (d: string, colour: string) => {
    c.fillStyle = colour;
    c.fill(new Path2D(d));
  };
  // The long roof, a dormer over the porch and the chimney behind it.
  shape('M-40 70V45L-19 22H24L45 44V72Z', '#291b20');
  shape('M-36 46H38V69H-36Z', '#9d5a31');
  shape('M-43 48L-25 21H25L45 48Z', '#172337');
  shape('M-43 48L-25 21H25L39 40L23 25H-23Z', '#a1a3ac');
  shape('M-42 46H45V50H-42Z M-33 48V70H-36V48 M36 48V70H33V48 M17 27V14H16V11H27V14H26V33Z', '#15131a');
  shape('M17 14H19V26H17Z M16 11H27V12H16Z', '#e2bc8c');
  shape('M-15 68V37L0 17L15 37V68Z', '#ac7144');
  shape('M-22 43L0 11L23 43H16L0 21L-16 43Z M-15 43H15V46H-15Z M-16 41H-13V68H-16Z M13 41H16V68H13Z', '#251a1c');
  shape('M-22 42L0 10L23 42L0 15Z', '#efcf93');
  shape('M-8 69V52Q0 43 8 52V69Z', '#351b12');
  shape('M-5 69V54Q0 48 5 54V69Z', '#ffc66b');
  for (const [x, y] of [[-25, 57], [25, 57], [0, 35]]) {
    c.fillStyle = '#29130b';
    c.fillRect(x - 5, y - 6, 10, 12);
    c.fillStyle = '#fff2a5';
    for (const u of [-3, .6]) for (const v of [-4, .6]) c.fillRect(x + u, y + v, 2.6, 3.5);
    light(c, x, y, 16, '#ff892fd0');
  }
  light(c, 0, 61, 26, '#ff911bad');
  shape('M-7 69H6Q23 73 0 79T32 89L-20 90Q-36 84 -6 78T-7 69Z', '#eaa869');
}

function camp(c: Brush) {
  // Half-open tents on either side of the fire, one closer to the viewer.
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    if (side === 1) { c.translate(8, 12); c.scale(.84, .78); }
    const face = (d: string, colour: string) => {
      c.fillStyle = colour;
      c.fill(new Path2D(d));
    };
    face('M33 74L71 32L110 29L143 70L94 74Z', '#16192b');
    face('M22 76L71 32L93 75Z', '#b46a39');
    face('M30 74L71 32L67 51L50 74Z', '#ffb763');
    face('M55 74L71 34L85 74Z', '#5f331d');
    face('M64 74L71 34L81 74Z', '#1b1419');
    face('M71 32L110 29L118 38L110 33Z M71 33L93 74L85 72Z', '#75605a');
    c.strokeStyle = '#08080d'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(70, 26); c.lineTo(71, 36); c.lineTo(17, 77); c.stroke();
    c.restore();
  }
}

// A short tongue curls as the tip lifts, then folds into the next one.
// Keep the base planted on the logs while the tips catch the same breeze.
function flame(c: Brush, x: number, width: number, height: number, bend: number, curl: number, ink: string) {
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(x - width, 71);
  c.bezierCurveTo(x - width * 1.55, 60, x + curl, 72 - height * .55, x + bend, 71 - height);
  c.bezierCurveTo(x + bend + width, 71 - height * .69, x + width - curl * .4, 56, x + width, 71);
  c.fill();
}

function fire(c: Brush, t: number) {
  const wind = 6 * Math.sin(t * 2.1) + 3 * Math.sin(t * 4.2);
  const lift = Math.sin(8 * t) + .55 * Math.sin(17 * t) + .28 * Math.sin(23 * t);
  light(c, 0, 62, 85 + 9 * lift, '#ff681475');
  light(c, 0, 65, 46 + 5 * lift, '#ffb32d94');
  for (const side of [-1, 1]) {
    const sway = Math.sin(10 * t + side * 2);
    c.globalAlpha = .32 + .12 * lift + .08 * sway;
    light(c, 49 * side, 63, 33, '#ff9e35');
    c.globalAlpha = 1;
    flame(c, 11 * side, 8, 26 + 8 * sway, wind * .6 + side * 6, -side * 8, '#d95017');
  }
  flame(c, 0, 14, 44 + 7 * lift, wind + Math.sin(8 * t) * 4, Math.cos(6 * t) * 15, '#f47417');
  flame(c, -5, 10, 27 + 5 * Math.cos(12 * t), wind - 3, 8, '#ffae22');
  flame(c, 6, 9, 32 + 6 * Math.sin(10 * t), wind + 5, -10, '#ffc236');
  flame(c, 0, 9, 18 + 4 * lift, wind * .45, Math.sin(15 * t) * 6, '#fff9ba');

  for (const angle of [-.21, .24]) {
    c.save(); c.translate(0, 71); c.rotate(angle);
    c.fillStyle = '#25141b'; c.fillRect(-23, 0, 46, 6);
    c.fillStyle = '#f69444'; c.fillRect(-23, 0, 46, 1);
    c.restore();
  }

  // Sparks rise fast out of the coals and drift as they cool. Each starts
  // and fades independently, so there is no common reset at the loop seam.
  for (let i = 0; i < 20; i++) {
    const age = (i * .618 + t * (.53 + (i % 5) * .12)) % 1;
    const y = 64 - (42 + i % 7 * 3) * age * (1.6 - .6 * age);
    const x = 15 * Math.sin(i * 7) + age * (wind + 10 * Math.sin(i + 5 * t) + 9);
    c.globalAlpha = Math.min(1, 5 * age, 3 * (1 - age));
    c.fillStyle = i % 2 ? '#ffdf83' : '#ff8d36';
    c.fillRect(x, y, 1.6 - age * .7, 2.8 - age * 1.6);
  }
  c.globalAlpha = 1;
}

// A couple of wisps passing through the moonlight. Fade into the sky on
// either side of the moon so each one loops out of sight.
function moon(c: Brush, t: number) {
  const haze = c.createRadialGradient(72, 27, 7, 72, 27, 26);
  haze.addColorStop(0, '#46507379');
  haze.addColorStop(.55, '#5f6b8a66');
  haze.addColorStop(1, 'transparent');
  c.fillStyle = haze;
  for (let i = 0; i < 2; i++) {
    const x = 72 + (t * (7 + 2 * i) + i * 58) % 112 - 56;
    const y = 24 + 9 * i;
    c.beginPath();
    c.moveTo(x - 26, y);
    c.quadraticCurveTo(x - 8, y - 1, x - 5, y - 3);
    c.quadraticCurveTo(x + 2, y - 5, x + 8, y - 2);
    c.lineTo(x + 24, y - 1);
    c.quadraticCurveTo(x, y + 1.8, x - 26, y);
    c.fill();
  }
}

function night(c: Brush, t: number) {
  // The chimney ends just below the skyline. The smoke curls to the right
  // before it disappears into the upper edge of the illustration.
  for (let i = 0; i < 14; i++) {
    const age = (i / 14 + t * .34) % 1;
    const x = 21.5 + age * age * 42 + 5 * age * Math.sin(3 * t - 8 * age);
    const y = 11 - 6 * age + 4 * age * Math.cos(3 * t - 11 * age);
    c.globalAlpha = .55 * (1 - age * age);
    light(c, x, y, 3 + 9 * age, '#e5e2d9');
  }
  c.globalAlpha = 1;
  for (const x of [-25, 0, 25]) {
    const glow = .43 + .26 * Math.sin(2.1 * t + x * .1) + .14 * Math.sin(5.4 * t + x);
    c.globalAlpha = glow;
    light(c, x, 58, x ? 21 : 29, '#ffaf47');
  }
  // Fireflies around the fence, with a pinprick at the centre of each halo.
  for (let i = 0; i < 12; i++) {
    const x = (i % 2 ? 1 : -1) * (39 + (i * 19) % 53 + 9 * Math.sin(t * .81 + i));
    const y = 57 + 12 * Math.sin(i * 1.7 + t * .96) + 4 * Math.cos(2.2 * t + i);
    const glow = .5 + .5 * Math.sin(t * (1.7 + i * .09) + i * 2.4);
    c.globalAlpha = glow * glow;
    light(c, x, y, 7, '#ffd64bcb');
    c.fillStyle = '#fffab1';
    c.beginPath();
    c.arc(x, y, .6 + glow * .65, 0, 2 * Math.PI);
    c.fill();
  }
  c.globalAlpha = 1;
}

// A campfire laid out 0 tall paints its pictures too, unseen: a rewrite held in the box the page before had
// (`sheetHold.ts`) lays it out so till it lets go, and painted only then, it showed a frame late (leaving a room
// on an upright tablet, `lab ui --states coopOpenRoom`).
const fitsCamp = (w: number, h: number) => h === 0 || (h >= 68 && w >= 320);
const FPS = 30;

// The artwork is 560 × 104, regardless of the UI scale. Measure against
// its fixed frame so moving the layers never moves the pointer target.
type Layer = NonNullable<Mark['picture']>;
type View = { x: number; y: number; w: number; h: number };
interface Drift {
  x: number;
  y: number;
  at: number;
  pointer?: { x: number; y: number };
}
const drifts = new WeakMap<Element, Drift>();

// Use the kit's pointer events on the fixed span. Tracking the moving
// artwork itself would let the edges dodge the pointer.
function followMouse(element: Element, time: number): Drift {
  const view: Drift = { x: 0, y: 0, at: time };
  element.addEventListener('pointermove', e => {
    if (e instanceof PointerEvent && e.pointerType === 'mouse') view.pointer = { x: e.clientX, y: e.clientY };
  });
  element.addEventListener('pointerleave', () => { view.pointer = undefined; });
  drifts.set(element, view);
  return view;
}

function drift(element: Element, box: View, time: number, still: boolean) {
  const view = drifts.get(element) ?? followMouse(element, time);
  const dt = time - view.at;
  view.at = time;
  // A closed dialog can reuse the same element. Start it at rest.
  if (still || dt < 0 || dt > .5) {
    view.pointer = undefined;
    view.x = view.y = 0;
    return view;
  }
  const p = view.pointer;
  const x = p ? (p.x - box.x) * 2 / box.w - 1 : 0;
  const y = p ? (p.y - box.y) * 2 / box.h - 1 : 0;
  const over = p && Math.abs(x) <= 1 && Math.abs(y) <= 1;
  const ease = -Math.expm1(-Math.min(.05, dt) / (over ? .09 : .13));
  const follow = (from: number, to: number) => Math.abs(to - from) < .001 ? to : from + (to - from) * ease;
  view.x = follow(view.x, over ? x : 0);
  view.y = follow(view.y, over ? y : 0);
  return view;
}

// Equal and opposite insets translate a layer without stretching it. The
// left and right margins clip out empty space in the smaller atlas tiles.
function layer(picture: Layer, x: number, y: number): Mark {
  const margin = (1 - picture.size[0] / 560) * 50;
  return { picture, inset: [`${y}%`, `${margin - x}%`, `${-y}%`, `${margin + x}%`] };
}

// Pines stand behind the tents but the fence passes in front of the
// house. Send the brighter layer along with its source, even between
// 30 Hz changes of the light. Only that tile ever needs repainting.
export const sceneLight: Rule = {
  at: '.scene-light', hits: true, box: { position: 'absolute', inset: 0 },
  marks(element, parent) {
    if (!parent) return [];
    const box = parent.rect(), scale = uiScales[parent.scaled];
    const home = element.parentElement!.classList.contains('home-scene');
    if (!box || !box.w || (!box.h && home) || (!home && !fitsCamp(box.w / scale, box.h / scale))) return [];
    // (unseen at 0 tall: its light held still, so it runs nothing on the clock)
    const still = reducedMotion() || !box.h, time = now();
    if (!still) runsOnTheClock();
    const aim = drift(element, box, time, still);
    // At the edges the nearer plane travels 1.5% across or 2% vertically.
    const x = -1.5 * aim.x, y = -2 * aim.y;
    const subject = home ? .52 : 1;
    const grove = home ? 1 : .45;
    const trees = layer(home ? fence : pines, x * grove, y * grove);
    const focus = layer(home ? house : tents, x * subject, y * subject);
    const frame = still ? 0 : Math.floor(time * FPS);
    const glow = layer({ key: 'evening-light-' + home + '-' + frame, size: [224, 104], paint(c) {
      c.save();
      c.translate(110, 2);
      moon(c, frame / FPS);
      if (home) night(c, frame / FPS);
      else fire(c, frame / FPS);
      c.restore();
      soften(c, 224);
    } }, x * subject, y * subject);
    return home ? [focus, trees, glow, trim] : [trees, focus, glow, trim];
  },
};

const trim: Mark = { inset: [`${60 / 104 * 100}%`, 0, 0, 0], picture: {
  key: 'evening-trim', shared: true, size: [560, 44], paint: c => engraving(c, 560, 32),
} };

function soften(c: Brush, w: number) {
  c.save();
  c.globalCompositeOperation = 'destination-in';
  const fade = c.createLinearGradient(0, 0, 0, 100);
  fade.addColorStop(0, 'transparent'); fade.addColorStop(.2, '#fff');
  fade.addColorStop(.66, '#fff'); fade.addColorStop(.95, 'transparent');
  c.fillStyle = fade;
  c.fillRect(0, 0, w, 104);
  c.restore();
}

function fadeEdges(c: Brush) {
  c.save();
  c.globalCompositeOperation = 'destination-in';
  const veil = c.createRadialGradient(280, 48, 14, 280, 48, 260);
  veil.addColorStop(0, '#fff'); veil.addColorStop(.38, '#fff'); veil.addColorStop(1, 'transparent');
  c.fillStyle = veil;
  c.fillRect(0, 0, 560, 104);
  c.restore();
  soften(c, 560);
}

const backdrop: Painted = {
  key: 'evening-sky', shared: true, size: [560, 104], paint(c) {
    c.save();
    const sky = c.createLinearGradient(0, 0, 0, 91);
    sky.addColorStop(0, '#101b32');
    sky.addColorStop(.44, '#51658b');
    sky.addColorStop(.73, '#efab75');
    sky.addColorStop(1, '#311512');
    c.fillStyle = sky;
    c.fillRect(0, 0, 560, 104);
    for (let i = 0; i < 74; i++) {
      c.fillStyle = i % 4 ? '#fff2b58c' : '#ffe4b0';
      c.fillRect((i * 173) % 560, (i * i * 17) % 53, i % 3 ? 1 : 1.6, 1);
    }
    light(c, 350, 30, 44, '#ffedd173');
    c.beginPath();
    c.arc(350, 30, 12, 0, Math.PI * 2);
    c.fillStyle = '#fff1c9';
    c.fill();
    c.fillStyle = '#373f59';
    c.fill(new Path2D('M0 66L65 26L96 47L129 37L151 49L193 18L206 30L216 28L253 51L309 52L342 37L359 44L401 15L427 38L456 25L552 56V90H0Z'));
    c.fillStyle = '#aeb0be';
    c.fill(new Path2D('M163 40L193 18L207 31L195 26L197 32L190 26Z M372 35L401 15L422 34L403 23L409 31L398 25L392 30L393 26Z'));
    for (let i = 0; i < 88; i++) {
      const x = i * 6.5;
      pine(c, x, 74, 12 + (i * 43) % 18 + 10 * Math.cos(x * .04), '#1a2637');
    }
    c.fillStyle = '#100f14';
    c.fill(new Path2D('M0 45Q100 42 204 61Q277 67 343 62T560 45V104H0Z'));
    c.restore();
    fadeEdges(c);
  },
};

export const hearth = (): Painted => backdrop;

// The field below the room controls takes spare height only.
export function campsite(_: Element, w: number, h: number): Painted | null {
  return fitsCamp(w, h) ? backdrop : null;
}

function treeline(home: boolean): Layer {
  return { key: home ? 'home-pines' : 'camp-pines', shared: true, size: [560, 104], paint(c) {
    c.save();
    c.translate(278, 2);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      for (let i = 0; i < 20; i++) {
        const x = 47 + i * 11;
        pine(c, x, 78 + i % 3, 25 + (17 * i + 7 * side) % 31 + x / 6, i % 2 ? '#090c11' : '#10151d');
      }
      if (!home) { c.restore(); continue; }
      // Fence receding towards the porch.
      c.strokeStyle = '#100c0b';
      c.lineWidth = 2;
      for (const y of [71, 75]) {
        c.beginPath();
        c.moveTo(19, y - 4); c.lineTo(107, y + 1); c.stroke();
      }
      for (let x = 19; x < 110; x += 14) {
        c.fillStyle = '#110e0b';
        c.fillRect(x, 63 + x * .04, 3, 18);
      }
      c.restore();
    }
    c.restore();
    fadeEdges(c);
  } };
}

function subject(home: boolean): Layer {
  const w = home ? 112 : 336;
  return { key: home ? 'evening-house' : 'evening-tents', shared: true, size: [w, 104], paint(c) {
    c.save();
    c.translate(w / 2 - 2, 2);
    if (home) cottage(c);
    else camp(c);
    c.restore();
    soften(c, w);
  } };
}

const pines = treeline(false), fence = treeline(true);
const house = subject(true), tents = subject(false);
