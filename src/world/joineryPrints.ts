// Illustrations on the large surfaces of Odo's workshop pieces.
type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;

function border(c: Pen, colour: string) {
  c.save();
  for (let k = 0; k < 4; k++) {
    c.fillStyle = colour;
    for (const y of [5, 13, 32, 37]) c.fillRect(y, y, 512 - 2 * y, 2);
    for (let i = 0; i < 24; i++) {
      c.save();
      c.translate(26 + 20 * i, 23);
      c.rotate(tau / 8);
      c.fillRect(-5, -5, 10, 10);
      c.restore();
    }
    c.translate(512, 0);
    c.rotate(tau / 4);
  }
  c.restore();
}

export function tapestry(c: Pen) {
  const sky = c.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#11253c');
  sky.addColorStop(.49, '#356164');
  sky.addColorStop(1, '#0f3331');
  c.fillStyle = sky;
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = '#e9be69';
  c.beginPath();
  c.arc(270, 194, 102, 0, tau);
  c.fill();
  for (let i = 0; i < 90; i++) {
    c.fillStyle = '#f8d894';
    c.fillRect(48 + (i * 139) % 411, 48 + i * 73 % 204, i % 4 + 1, 3);
  }
  for (let i = 0; i < 58; i++) {
    const x = 46 + i * 7.36;
    const h = 133 + Math.sin(i * 7.45) * 36 + 150 * Math.pow(Math.abs(i / 29 - 1), 3);
    c.fillStyle = i % 3 ? '#1f4741' : '#183734';
    c.fillRect(x, 435 - h, 4, h);
    for (let k = 0; k < 7; k++) {
      const y = 428 - h + k * 15;
      c.fill(new Path2D(`M${x} ${y} l${8 + k * 3} 42 h${-16 - k * 6}Z`));
    }
  }
  c.fillStyle = '#dfae5f';
  c.fill(new Path2D('M128 265 Q156 257 186 267 Q245 285 281 220 L307 180 L324 185 L367 209 L359 221 L320 218 L310 274 Q308 302 275 315 L277 361 L296 402 L281 402 L255 358 L247 324 L191 320 L170 350 L184 407 L170 407 L151 347 L158 316 Q122 303 139 277 L114 247Z'));
  c.fillStyle = '#ffde95';
  c.fill(new Path2D('M157 298 Q241 333 304 213 L290 288 L267 312 L201 316Z M289 194 L260 165 L295 178Z'));
  c.fillStyle = '#412017';
  c.fillRect(325, 198, 7, 6);
  c.strokeStyle = '#ffdf9d';
  c.lineWidth = 6;
  c.lineCap = 'round';
  c.stroke(new Path2D('M309 192 Q248 144 230 73 M256 133 L196 115 L172 81 M219 120 L208 80 M272 152 L279 91 M307 190 Q367 167 368 97 M361 141 L395 121 L414 88 M353 157 L332 114'));
  for (let i = 0; i < 40; i++) {
    const x = 51 + i * 10.3, y = 438 - 19 * Math.sin(i * 1.51);
    c.fillStyle = i % 2 ? '#c87841' : '#edbe6c';
    c.fill(new Path2D(`M${x} ${y} q-22 -12 -16 -32 q17 9 16 32 q3 -21 14 -27 q1 16 -14 27`));
  }
  border(c, '#e2b567');
  c.fillStyle = '#171a323d';
  for (let y = 0; y < 512; y += 3) c.fillRect(0, y, 512, 1);
}

export function seaChart(c: Pen) {
  c.fillStyle = '#d4b581';
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = '#8d593745';
  for (let j = 0; j < 512; j += 23) {
    c.fillRect(j, 0, 1, 512);
    c.fillRect(0, j, 512, 1);
  }
  for (const [x, y, r] of [[94, 108, 96], [168, 182, 49], [337, 85, 58], [400, 137, 61],
    [296, 267, 63], [341, 329, 38], [118, 349, 48], [156, 413, 38], [222, 351, 12]]) {
    c.beginPath();
    for (let i = 0; i < 180; i++) {
      const a = i * tau / 180;
      const length = r * (1 + .22 * Math.cos(3 * a + x) + .12 * Math.sin(a * 7) + .055 * Math.sin(23 * a));
      c.lineTo(x + length * Math.cos(a), y + length * Math.sin(a));
    }
    c.closePath();
    c.lineWidth = 11;
    c.strokeStyle = '#5489888a';
    c.stroke();
    c.fillStyle = '#999053';
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = '#4e3724';
    c.stroke();
    for (let i = 0; i < r / 3; i++) {
      const u = x + .64 * r * Math.sin(i * 4.6), v = y + .5 * r * Math.cos(i * 1.2);
      c.fillStyle = '#514831';
      c.fill(new Path2D(`M${u} ${v} l5 -10 l6 10 l-6 -4Z`));
    }
  }
  c.strokeStyle = '#87422c';
  c.lineWidth = 3;
  c.setLineDash([7, 6]);
  c.stroke(new Path2D('M130 309 Q285 377 229 266 C190 190 303 143 371 186 Q437 229 325 285'));
  c.setLineDash([]);
  c.fillStyle = '#422f1c';
  c.font = 'italic 18px Georgia';
  c.fillText('North Reach', 68, 115);
  c.fillText('The Sound', 220, 172);
  c.fillText('Amber Isles', 283, 308);
  c.fillText('Westhaven', 78, 378);
  border(c, '#653e2b');
}

export function sailcloth(c: Pen) {
  c.fillStyle = '#bea77d';
  c.fillRect(0, 0, 512, 512);
  for (let k = 0; k <= 512; k += 64) {
    c.fillStyle = '#675738a4';
    c.fillRect(k, 0, 3, 512);
    c.fillStyle = '#efdbae';
    c.fillRect(k + 4, 0, 2, 512);
  }
  for (const y of [8, 23, 482, 497]) {
    c.fillStyle = '#8e2f27';
    c.fillRect(0, y, 512, 8);
  }
  c.translate(256, 256);
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8);
    c.fillStyle = '#81402e';
    c.fill(new Path2D('M0 -43 L-24 -80 L0 -160 L24 -80 Z'));
  }
  c.fillStyle = '#24464e';
  c.beginPath();
  c.arc(0, 0, 54, 0, tau);
  c.fill();
}

export function copperwork(c: Pen) {
  c.fillStyle = '#66341b';
  c.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 2; j++) {
    c.fillStyle = '#f6c778';
    for (const y of [9, 33, 86, 101]) c.fillRect(0, y, 512, 6);
    for (let i = 0; i < 32; i++) c.fillRect(i * 16, 49, 8, 24);
    c.translate(0, 512);
    c.scale(1, -1);
  }
  for (let i = 0; i < 8; i++) {
    c.save();
    c.translate(32 + i * 64, 256);
    c.scale(.71, 2.98);
    c.fillStyle = '#ecb665';
    c.fill(new Path2D('M0 -46 C-50 16 -28 23 0 46 C28 23 50 16 0 -46Z'));
    c.fillStyle = '#19544d';
    c.fill(new Path2D('M0 -33 Q-45 10 0 32 Q45 10 0 -33'));
    c.fillStyle = '#ffdd83';
    c.fill(new Path2D('M0 -19 L11 1 L0 19 L-11 1Z'));
    c.restore();
  }
}
