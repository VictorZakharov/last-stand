// The same small oils on the picker, the hero's wall and a visitor's wall.
// Work in a 500px square, keeping the subject readable through either crop.
import { mulberry } from '../../util.ts';

type Brush = CanvasRenderingContext2D;
type Tone = string | CanvasGradient;
const turn = 2 * Math.PI;

function path(c: Brush, fill: Tone, d: string) {
  c.fillStyle = fill;
  c.fill(new Path2D(d));
}

function oval(c: Brush, fill: Tone, x: number, y: number, rx: number, ry = rx, angle = 0) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, turn);
  c.fill();
}

function glow(c: Brush, x: number, y: number, r: number, ...tones: string[]) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  tones.forEach((tone, i) => g.addColorStop(i / (tones.length - 1), tone));
  return g;
}

function ground(c: Brush, ...tones: string[]) {
  c.fillStyle = glow(c, 210, 170, 390, ...tones);
  c.fillRect(0, 0, 500, 500);
}

function pair(c: Brush, draw: () => void) {
  for (const side of [-1, 1]) {
    c.save();
    c.translate(250, 0);
    c.scale(side, 1);
    draw();
    c.restore();
  }
}

// A close study of a horned owl. The breast markings follow the curve of its ruff.
function owl(c: Brush) {
  ground(c, '#ffdb8b', '#cb6b32', '#672336');
  oval(c, '#ffe2a5', 250, 215, 184);
  oval(c, '#352438', 250, 434, 172, 228);
  oval(c, '#cc9968', 250, 425, 120, 175);
  for (let i = 0; i < 6; i++) for (let j = -3; j <= 3; j++) {
    const x = 250 + j * 32 + i % 2 * 13;
    const y = 358 + i * 29 - j * j * 3;
    oval(c, '#724041', x, y, 7, 14, j * .16);
    oval(c, '#ffd995', x, y - 5, 4, 7);
  }
  pair(c, () => {
    path(c, '#241c32', 'M-1 111Q60 120 163 45L144 115L169 93Q171 142 148 153C188 230 141 323 73 338L92 318L0 369Z');
    path(c, '#9d5b45', 'M0 142Q85 114 145 76L119 135Q203 244 76 306L0 330Z');
    oval(c, '#ffe4ab', 69, 226, 73, 91, .4);
    for (let i = 0; i < 20; i++) {
      const a = i * .16;
      oval(c, '#b27656', 69 + 65 * Math.cos(a), 217 + 77 * Math.sin(a), 3, 8, a - 1.5);
    }
    oval(c, '#2b1a28', 67, 211, 53);
    oval(c, glow(c, 74, 229, 52, '#fff8a2', '#ffb320', '#ab3c11'), 67, 211, 42);
    oval(c, '#100f20', 67, 209, 25);
    oval(c, '#fff7dc', 57, 198, 7);
    path(c, '#261c32', 'M-1 149L149 112L105 150L136 136L10 208L0 242Z');
    path(c, '#d8945c', 'M0 184L107 142L8 196Z');
  });
  path(c, '#281326', 'M227 258L250 232L273 258L250 317Z');
  path(c, '#feb84d', 'M230 259L250 240V296Z');
}

// Vermilion and ivory koi round a pool, with a broken silver ripple.
function koi(c: Brush) {
  ground(c, '#45bcae', '#136675', '#0b284e');
  const rnd = mulberry(21);
  for (let i = 0; i < 85; i++) oval(c, '#89ffed30', rnd() * 500, rnd() * 500, rnd() * 18, rnd() * 7, -.45);
  for (const [x, y, r] of [[50, 381, 74], [420, 46, 78], [361, 83, 33], [136, 431, 47]]) {
    c.save();
    c.translate(x, y);
    c.rotate(x);
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, r, .5, turn);
    c.fillStyle = glow(c, -4, 15, r, '#175b58', '#6da44d', '#c9d681');
    c.fill();
    c.restore();
  }
  for (let i = 0; i < 2; i++) {
    c.save();
    c.translate(250, 250);
    c.rotate(Math.PI * i - .26);
    const fin = i ? '#ffba55' : '#fff1ca';
    path(c, '#0b364b99', 'M-133 123C-201 -50 -120 -174 9 -135C-119 -127 50 78 -133 123Z');
    path(c, fin, 'M-46 -135Q-6 -194 59 -171Q33 -160 12 -132Q20 -125 57 -105Q-3 -96 -46 -135ZM-138 35Q-204 18 -187 -46L-126 -18ZM-64 39Q-20 66 -21 -15L-66 -2Z');
    path(c, i ? '#ed5528' : '#fff2cf', 'M-105 111C-154 98 -170 -40 -102 -100Q-77 -125 -24 -140C-92 -71 -5 84 -105 111Z');
    path(c, i ? '#ffad35' : '#ce301c', 'M-103 -97Q-132 -69 -126 -31Q-101 -55 -65 -28L-68 -77ZM-58 -3Q-88 -26 -116 3L-87 23L-53 11Z');
    oval(c, i ? '#fff2c7' : '#db4024', -103, 55, 26, 22);
    for (const x of [-132, -77]) oval(c, '#191629', x, 74, 5, 7);
    for (let j = 0; j < 18; j++) oval(c, '#ffefbe88', -114 + rnd() * 34, -77 + rnd() * 99, 5, 3);
    c.restore();
  }
  c.strokeStyle = '#d3fff4a6';
  c.lineWidth = 3;
  for (const r of [195, 204]) {
    c.beginPath();
    c.arc(246, 248, r, .08, 1.5);
    c.stroke();
  }
}

function fox(c: Brush) {
  ground(c, '#83babe', '#376676', '#11323e');
  const rnd = mulberry(105);
  for (let i = 0; i < 85; i++) oval(c, '#fffeeb99', rnd() * 500, rnd() * 500, 1 + rnd() * 5);
  path(c, '#cae6e2', 'M0 292Q74 281 180 332Q297 346 500 274V500H0Z');
  oval(c, '#5c7f8799', 259, 393, 190, 28);
  oval(c, glow(c, 262, 164, 231, '#ffb347', '#d74617', '#6c1d22'), 251, 273, 171, 121);
  path(c, '#852527', 'M114 200L122 85Q176 108 187 164L246 163L302 105L283 228Z');
  path(c, '#2e2330', 'M123 177L127 105L167 164ZM236 169L291 126L271 196Z');
  path(c, '#fff0d6', 'M95 252L122 190L277 192L313 256Q258 253 194 332Q150 277 95 252Z');
  path(c, '#eb5821', 'M107 222Q175 88 274 182L304 232Q241 206 196 310Q168 234 107 222Z');
  path(c, '#361f23', 'M126 218Q152 244 172 230Q151 255 126 218ZM229 227Q244 239 267 217Q252 248 229 227ZM179 294Q195 286 210 294L195 311Z');
  path(c, '#e65b1c', 'M388 190C499 346 359 443 116 383L86 345C232 300 394 370 388 190Z');
  path(c, '#ffa531', 'M415 248Q422 374 180 363Q386 354 415 248Z');
  path(c, '#fff0d1', 'M66 312Q106 335 191 322L170 349L211 357L149 373L174 389Q76 382 66 312Z');
}

function moth(c: Brush) {
  ground(c, '#4c3d79', '#232449', '#0e112e');
  oval(c, '#dca55b', 250, 178, 117);
  oval(c, '#29264b', 250, 153, 103);
  pair(c, () => {
    path(c, '#e0ad62', 'M0 202Q8 122 47 124Q11 139 8 208Z');
    path(c, '#cb8a55', 'M4 225Q92 115 199 141Q204 231 118 253Q171 303 91 343L113 429Q54 421 13 283Z');
    path(c, '#207976', 'M7 234Q115 153 188 153Q155 250 7 260Q128 227 132 290Q85 349 96 405Q48 369 7 252Z');
    for (let j = 0; j < 6; j++) {
      oval(c, '#90d9af', 86 + j * 14, 227 - j * 12, 47 - j * 3, 6, -.48);
      oval(c, '#59b59a', 45 + j * 8, 304 - j * 3, 38, 6, 1 - j * .09);
    }
    for (const [x, y, r] of [[104, 198, 28], [84, 286, 24]]) {
      oval(c, '#173040', x, y, r);
      oval(c, '#ffbd5b', x, y, r * .74);
      oval(c, '#861b40', x, y, r * .49);
      oval(c, '#ffe8aa', x - 4, y - 5, r * .24);
    }
    for (let j = 0; j < 9; j++) oval(c, '#ffd889', 43 + j * 15, 229 - j * 11, 2 + j % 3);
  });
  oval(c, '#1b1434', 250, 253, 18, 74);
  for (let j = 0; j < 7; j++) oval(c, '#f6ce79', 250, 195 + j * 19, 14 - j, 10 - j);
}

function orbits(c: Brush) {
  ground(c, '#722656', '#341954', '#111638', '#070f20');
  const rnd = mulberry(313);
  for (let i = 0; i < 480; i++) {
    const x = rnd() * 500, y = rnd() * 500, r = .4 + rnd() ** 5 * 2;
    oval(c, '#ffefd4bc', x, y, r);
    if (r > 2.19) {
      oval(c, '#fff0a9aa', x, y, .75, 10);
      oval(c, '#fff0a9aa', x, y, 8, .75);
    }
  }
  c.translate(257, 235);
  c.rotate(-.46);
  const bands = [158, 168, 174, 184, 186, 206, 221, 233];
  function rings(front: boolean) {
    bands.forEach((r, i) => {
      c.beginPath();
      c.ellipse(0, 0, r, r * .24, 0, front ? 0 : Math.PI, front ? Math.PI : turn);
      c.lineWidth = [3, 6, 3, 5, 4, 20, 3, 2][i];
      c.strokeStyle = i % 2 ? '#ffe5aece' : '#ee8f74df';
      c.stroke();
    });
  }
  rings(false);
  oval(c, glow(c, -37, -57, 177, '#fff4ae', '#ff9751', '#b73c5c', '#271945'), 0, 0, 119);
  c.save();
  c.clip();
  for (let i = 0; i < 40; i++) {
    c.beginPath();
    c.ellipse(0, rnd() * 230 - 120, 155, 41, 0, 0, Math.PI);
    c.strokeStyle = i % 2 ? '#ffc57944' : '#68215344';
    c.lineWidth = 1 + rnd() * 8;
    c.stroke();
  }
  c.restore();
  rings(true);
  oval(c, glow(c, -98, -148, 41, '#fcffc9', '#50cdca', '#18375d'), -89, -141, 29);
  oval(c, '#ffeac0', 41, 177, 10);
}

function poppies(c: Brush) {
  ground(c, '#b5b979', '#386655', '#182d36');
  path(c, '#734431', 'M0 403L500 390V500H0Z');
  oval(c, '#301d27', 286, 422, 159, 24);
  const rnd = mulberry(75);
  const blooms = [[132, 151, 53], [228, 100, 62], [336, 130, 47], [379, 212, 41],
    [246, 199, 70], [144, 240, 32], [306, 248, 24]];
  c.strokeStyle = '#a5aa53';
  c.lineWidth = 6;
  for (const [x, y] of blooms) {
    c.beginPath();
    c.moveTo(245, 326);
    c.quadraticCurveTo(x + 19, 204, x, y);
    c.stroke();
    for (let i = 0; i < 7; i++) oval(c, i % 2 ? '#9bac56' : '#356039',
      x + rnd() * 55 - 30, y + 10 + rnd() * 76, 13, 43, rnd() * 3);
  }
  for (const [x, y, r] of blooms) {
    for (let i = 0; i < 9; i++) {
      const a = turn * i / 9;
      const pink = x === 132 || x === 306;
      oval(c, pink ? (i % 2 ? '#fff3ce' : '#ffcc84') : ['#a11624', '#e1361c', '#ff712c'][i % 3],
        x + Math.cos(a) * r * .49, y + Math.sin(a) * r * .45, r * .56, r * .38, a);
    }
    oval(c, '#371822', x, y, r * .31);
    for (let i = 0; i < 18; i++) oval(c, '#ffcf59', x + Math.cos(i) * r * .31, y + Math.sin(i) * r * .31, 2.8);
  }
  path(c, glow(c, 206, 323, 126, '#fcffe6', '#8cbfc3', '#2c445e'),
    'M181 269H319L303 304Q366 365 306 427H194Q134 365 197 304Z');
  for (let i = 0; i < 7; i++) oval(c, '#345078', 180 + i * 23, 344 + Math.sin(i * .52) * 14, 7, 19, -.64);
  path(c, '#efc47d', 'M181 269H319L316 278H184ZM187 418H313L306 427H194Z');
}

function vessel(c: Brush) {
  ground(c, '#fff6ce', '#dba87c', '#5f8292', '#33465f');
  const rnd = mulberry(80);
  for (let i = 0; i < 38; i++) oval(c, '#fcdfb654', rnd() * 500, rnd() * 228, 40 + rnd() * 120, 6, -.14);
  for (const [x, y] of [[115, 105], [148, 95], [110, 131]]) {
    c.strokeStyle = '#3b3144';
    c.lineWidth = 3;
    c.stroke(new Path2D(`M${x} ${y}q11 -5 17 2q0 -7 14 -10`));
  }
  path(c, '#27495a', 'M0 299L500 270V500H0Z');
  c.translate(245, 303);
  c.rotate(-.16);
  path(c, '#321b27', 'M-164 -43L-117 36L96 58L161 -14Z M-4 -244H3V12H-4Z');
  path(c, '#ffe9bb', 'M-12 -207Q-128 -154 -136 -65Q-99 -77 -12 -47Z');
  path(c, '#ee5431', 'M10 -223Q82 -142 136 -27L9 -43Q48 -127 10 -223Z');
  path(c, '#963533', 'M10 -221Q57 -105 10 -43L55 -38Q72 -101 10 -221Z');
  path(c, '#d9b073', 'M-123 -80L-24 -185Q-103 -137 -123 -80Z M-158 -32L149 -7L137 3L-151 -20Z');
  path(c, '#a62628', 'M0 -244Q32 -221 97 -234L44 -213L0 -221Z');
  for (let j = 0; j < 6; j++) oval(c, '#fdb65d', j * 36 - 102, 1 + j * 3, 5);
  c.rotate(.16);
  for (let i = 0; i < 8; i++) {
    const y = 3 + i * 27;
    const x = -350 + rnd() * 120;
    c.fillStyle = ['#abcabb', '#277577', '#17465a', '#152b40'][i % 4];
    c.beginPath();
    c.moveTo(x, y);
    for (let j = 0; j < 6; j++) {
      const left = x + j * 113;
      c.bezierCurveTo(left + 28, y + 42, left + 86, y - 48, left + 113, y);
    }
    c.lineTo(330, 265);
    c.lineTo(x, 265);
    c.fill();
    for (let j = 0; j < 8; j++) oval(c, '#eae7c9aa', rnd() * 500 - 250, y + rnd() * 19, 12, 2, -.15);
  }
}

function harvest(c: Brush) {
  ground(c, '#875532', '#452333', '#190f22');
  path(c, '#be7745', 'M0 336L500 303V500H0Z');
  path(c, '#194263', 'M0 364L341 340L416 500H0Z');
  for (let x = 16; x < 350; x += 23) {
    c.fillStyle = '#95afb858';
    c.fillRect(x, 366, 6, 145);
  }
  oval(c, '#2f1728bb', 272, 389, 182, 33);
  oval(c, '#1c2532', 238, 273, 163, 43);
  path(c, '#553017', 'M303 149Q294 88 336 46L344 54Q317 77 313 158Z');
  path(c, '#849145', 'M316 92Q362 40 406 101Q362 102 316 92Z');
  path(c, glow(c, 266, 164, 157, '#fff4a2', '#edc436', '#ad6121', '#67201f'),
    'M244 190Q280 85 306 106C350 125 312 165 371 218Q405 281 327 304H238Q173 268 244 190Z');
  for (const [x, y, r] of [[170, 206, 69], [278, 271, 56], [119, 268, 39]]) {
    oval(c, glow(c, x - r * .36, y - r * .46, r * 1.45, '#ffad5f', '#d23728', '#6e0b26', '#321221'), x, y, r);
    oval(c, '#fed9a3', x - r * .5, y - r * .44, .15 * r, .07 * r, -.76);
    oval(c, '#43232a', x + 4, y - r, 4, 17, .3);
  }
  path(c, glow(c, 161, 294, 203, '#ffedc2', '#c79873', '#433449'),
    'M75 271Q256 328 401 271Q381 361 282 383L290 398H181L190 383Q91 360 75 271Z');
  path(c, '#384375', 'M79 285Q240 341 396 285L390 300Q261 353 85 300Z');
  for (const [x, y] of [[353, 386], [387, 388], [372, 412], [340, 416], [400, 422]]) {
    oval(c, glow(c, x - 8, y - 7, 26, '#cf9abe', '#462c65', '#1b1730'), x, y, 20);
  }
}

export const wildlife = [owl, koi, fox, moth];
export const studies = [orbits, poppies, vessel, harvest];
