// The study corner's framed plate (#964; world/scrollShelf.ts hangs it over the scroll shelf): an anatomical plate of
// the Voidling as a naturalist engraves one, in fine ink on parchment. Side on and crouched, its long skull and ridged
// horns curled back, needle teeth, a torn bat wing half spread, a spined back, hooked claws and a barbed tail
// (entities/models/imp.ts is the model it's drawn from), shaded by hatching, each part named by a leader line, its
// plate number and title under it. It took the place of a beast sketch that read as a child's stick drawing (from
// Kenneth's play: "looks like a child's drawing"). Drawn once onto the room's writing canvas: no texture of its own.
import { BODY, DISPLAY } from './rooms';

type Ctx = CanvasRenderingContext2D;
type P = [number, number];

/** the ink, its wash and the line weights (px of a 600 px wide plate) */
const INK = '#2e1d0c', WASH = 'rgba(96, 60, 26, 0.18)', LINE = 1.6, FINE = 0.8;

/** A smooth path through `pts` (a Catmull-Rom spline drawn as Béziers), closed when asked. */
function curve(cx: Ctx, pts: P[], closed = false): void {
  const at = (i: number): P => pts[closed ? (i + pts.length) % pts.length : Math.max(0, Math.min(pts.length - 1, i))];
  cx.moveTo(...pts[0]);
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    cx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (closed) cx.closePath();
}

/** A shape washed in sepia, inked round, and hatched inside it at `angle` every `gap` px (none if `gap` is 0). */
function part(cx: Ctx, pts: P[], gap = 0, angle = 0.8): void {
  cx.beginPath();
  curve(cx, pts, true);
  cx.fillStyle = WASH;
  cx.fill();
  if (gap) {
    cx.save();
    cx.clip();
    cx.lineWidth = FINE;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    for (let t = -700; t < 700; t += gap) {
      cx.beginPath();
      cx.moveTo(300 + dy * t - dx * 700, 330 - dx * t - dy * 700);
      cx.lineTo(300 + dy * t + dx * 700, 330 - dx * t + dy * 700);
      cx.stroke();
    }
    cx.restore();
  }
  cx.beginPath();
  curve(cx, pts, true);
  cx.lineWidth = LINE;
  cx.stroke();
}

/** An open stroke along `pts`, `width` px. */
function stroke(cx: Ctx, pts: P[], width = LINE): void {
  cx.beginPath();
  curve(cx, pts);
  cx.lineWidth = width;
  cx.stroke();
}

/** A horn: a tapering curl of ridged rings from its root `from` round to its tip. */
function horn(cx: Ctx, path: P[], root: number): void {
  for (let i = 0; i < path.length - 1; i++) {
    const [a, b] = [path[i], path[i + 1]], k = 1 - i / (path.length - 1);
    const [nx, ny] = [-(b[1] - a[1]), b[0] - a[0]], len = Math.hypot(nx, ny) || 1, r = root * k;
    cx.beginPath();
    cx.moveTo(a[0] + (nx / len) * r, a[1] + (ny / len) * r);
    cx.lineTo(a[0] - (nx / len) * r, a[1] - (ny / len) * r);
    cx.lineWidth = FINE;
    cx.stroke();
  }
  stroke(cx, path, root * 0.9);
}

/** A hooked claw at `at`, pointing `dir` (rad). */
function claw(cx: Ctx, at: P, dir: number, long = 14): void {
  const [x, y] = at, tip: P = [x + Math.cos(dir) * long, y + Math.sin(dir) * long];
  const bend: P = [x + Math.cos(dir - 0.6) * long * 0.7, y + Math.sin(dir - 0.6) * long * 0.7];
  cx.beginPath();
  cx.moveTo(x, y);
  cx.quadraticCurveTo(bend[0], bend[1], tip[0], tip[1]);
  cx.lineWidth = LINE;
  cx.stroke();
}

/** A leader line from the part at `from` to its name at `to`, the name set beside the line's end. */
function label(cx: Ctx, from: P, to: P, text: string): void {
  cx.beginPath();
  cx.arc(from[0], from[1], 1.8, 0, Math.PI * 2);
  cx.fill();
  cx.beginPath();
  cx.moveTo(...from);
  cx.lineTo(...to);
  cx.lineWidth = FINE;
  cx.stroke();
  const left = to[0] < from[0];
  cx.textAlign = left ? 'right' : 'left';
  cx.fillText(text, to[0] + (left ? -5 : 5), to[1] + 4);
}

/** The Voidling, crouched side on, facing right, its middle about (300, 330). */
function voidling(cx: Ctx): void {
  cx.strokeStyle = INK;
  cx.fillStyle = INK;
  cx.lineJoin = 'round';
  cx.lineCap = 'round';
  // (its torn wing first, behind the body: three finger bones from the shoulder and a scalloped membrane)
  const shoulder: P = [292, 268];
  const fingers: P[] = [[150, 150], [128, 222], [170, 290]];
  cx.beginPath();
  cx.moveTo(...shoulder);
  cx.lineTo(...fingers[0]);
  cx.quadraticCurveTo(150, 196, fingers[1][0], fingers[1][1]);
  cx.quadraticCurveTo(162, 250, fingers[2][0], fingers[2][1]);
  cx.quadraticCurveTo(228, 286, 262, 300);
  cx.closePath();
  cx.fillStyle = 'rgba(96, 60, 26, 0.1)';
  cx.fill();
  cx.fillStyle = INK;
  cx.lineWidth = FINE;
  cx.stroke();
  for (const f of fingers) stroke(cx, [shoulder, [(shoulder[0] + f[0]) / 2, (shoulder[1] + f[1]) / 2 - 8], f], LINE);
  // (its tears: a few nicks in the membrane's edge)
  stroke(cx, [[142, 205], [150, 212], [146, 218]], FINE);
  stroke(cx, [[176, 268], [184, 262], [190, 270]], FINE);
  // (its barbed tail, whipping back and up)
  stroke(cx, [[228, 360], [180, 372], [130, 350], [96, 306], [84, 268]], 3);
  part(cx, [[84, 268], [70, 256], [92, 250], [96, 262]]);
  // (its far legs, a shade lighter, then the body)
  cx.globalAlpha = 0.55;
  part(cx, [[268, 378], [250, 420], [262, 452], [276, 450], [270, 420], [286, 386]]);
  cx.globalAlpha = 1;
  // (the body: a narrow chest, a wasp waist, haunches, its spined back curving down to its tail)
  const body: P[] = [[300, 262], [340, 270], [360, 300], [352, 334], [326, 352], [300, 360], [260, 372], [226, 366],
    [212, 340], [226, 312], [258, 290]];
  part(cx, body, 6, 1.0);
  // (the split in its belly, where the void shows)
  stroke(cx, [[300, 346], [318, 340], [334, 330]], FINE);
  stroke(cx, [[304, 349], [320, 344]], FINE);
  // (its spines along the back)
  for (let i = 0; i < 6; i++) {
    const x = 296 - i * 14, y = 262 + i * 6;
    cx.beginPath();
    cx.moveTo(x, y);
    cx.lineTo(x - 6, y - 14 + i);
    cx.lineTo(x - 10, y + 2);
    cx.lineWidth = FINE;
    cx.stroke();
  }
  // (its near hind leg: thigh, a backward knee, a long foot, its spur and claws)
  part(cx, [[246, 352], [276, 344], [290, 380], [282, 418], [300, 446], [318, 450], [316, 458], [282, 458],
    [266, 424], [262, 392], [240, 376]], 5, 2.2);
  stroke(cx, [[262, 392], [250, 398]], LINE);
  for (const [x, d] of [[316, 0.2], [306, 0.5], [296, 0.8]] as const) claw(cx, [x, 456], d, 10);
  // (its near arm, reaching forward low, its hand's hooked claws)
  part(cx, [[338, 290], [358, 300], [372, 338], [396, 368], [404, 380], [394, 386], [366, 352], [344, 318]], 5, 2.6);
  for (const d of [0.9, 1.3, 1.7]) claw(cx, [400, 384], d, 14);
  // (its neck and long skull, the jaw open on needle teeth)
  part(cx, [[330, 268], [352, 248], [386, 236], [430, 240], [452, 256], [446, 268], [420, 270], [400, 282], [372, 286],
    [348, 284]], 5, 0.4);
  part(cx, [[392, 282], [428, 278], [450, 288], [430, 296], [400, 294]]);
  for (let i = 0; i < 7; i++) {
    const x = 404 + i * 6;
    stroke(cx, [[x, 270 + i * 0.6], [x + 1.5, 278 + i * 0.4]], FINE);
    stroke(cx, [[x, 288], [x + 1.5, 281]], FINE);
  }
  // (its eye, a ring and a dark slit)
  cx.beginPath();
  cx.arc(412, 250, 5, 0, Math.PI * 2);
  cx.lineWidth = LINE;
  cx.stroke();
  cx.beginPath();
  cx.ellipse(412, 250, 1.2, 4, 0, 0, Math.PI * 2);
  cx.fill();
  // (its ridged horns curling back over the skull)
  horn(cx, [[384, 238], [370, 214], [346, 200], [320, 204], [306, 222], [314, 236]], 7);
  horn(cx, [[398, 236], [394, 208], [378, 186], [356, 180]], 5);
}

/** The whole plate drawn onto `cx` (`w` by `h` px, parchment already laid by the caller). */
export function drawFoePlate(cx: Ctx, w: number, h: number): void {
  const sx = w / 600, sy = h / 700;
  cx.save();
  cx.scale(sx, sy);
  // (the plate's ruled border, double, as an engraver's)
  cx.strokeStyle = INK;
  cx.lineWidth = 2;
  cx.strokeRect(22, 22, 556, 656);
  cx.lineWidth = FINE;
  cx.strokeRect(30, 30, 540, 640);
  cx.fillStyle = INK;
  cx.textAlign = 'center';
  cx.font = `600 18px ${BODY}`;
  cx.fillText('PLATE IV', 300, 62);
  // (the creature, and a ground line under its feet)
  voidling(cx);
  stroke(cx, [[150, 462], [460, 462]], FINE);
  // (its parts named, small italic, round it)
  cx.font = `italic 500 17px ${BODY}`;
  label(cx, [348, 196], [440, 130], 'ridged horns');
  label(cx, [418, 284], [500, 330], 'needle teeth');
  label(cx, [140, 200], [80, 130], 'torn wing');
  label(cx, [402, 388], [470, 430], 'hooked claws');
  label(cx, [78, 260], [62, 420], 'barbed tail');
  label(cx, [318, 340], [420, 500], 'void-split belly');
  label(cx, [270, 284], [180, 112], 'spined back');
  // (its title and a line of the scholar's hand under it)
  cx.textAlign = 'center';
  cx.font = `700 34px ${DISPLAY}`;
  cx.fillText('The Voidling', 300, 566);
  cx.font = `italic 500 17px ${BODY}`;
  cx.fillText('Daemon minor, drawn from the life. Light of body:', 300, 600);
  cx.fillText('every blow throws it, and alone it loses heart.', 300, 624);
  cx.restore();
}
