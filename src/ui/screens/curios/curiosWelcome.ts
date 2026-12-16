import type { Painted } from '../../kit/sheet';

// A brass armillary on a shelf, engraved into the empty collection panel.
export function welcomeArt(_el: Element, w: number, h: number): Painted {
  return { key: 'curio cabinet ' + w + 'x' + h, paint(c) {
    c.save();
    c.translate(w / 2, h / 2);
    const s = Math.min(h / 166, w / 308);
    c.scale(s, s);
    const sky = c.createRadialGradient(0, -12, 4, 0, -12, 164);
    sky.addColorStop(0, '#386366');
    sky.addColorStop(.46, '#183337');
    sky.addColorStop(1, '#101b20');
    c.fillStyle = sky;
    c.fillRect(-w / s / 2, -h / s / 2, w / s, h / s);
    const brass = c.createLinearGradient(-57, 0, 55, 24);
    ['#946135', '#ffe9a4', '#ab6832', '#ffdf8c', '#86603e'].forEach((v, i) => brass.addColorStop(i / 4, v));
    c.strokeStyle = brass;
    c.lineWidth = 1;
    c.stroke(new Path2D('M-141 58H141M-107 62H107M-26 55H26L16 50H-16Z M-8 50L-3 40H3L8 50'));
    c.translate(0, -10);
    function ring(a: number, b: number, tilt = 0) {
      c.beginPath();
      c.ellipse(0, 0, a, b, tilt, 0, Math.PI * 2);
      c.stroke();
    }
    c.globalAlpha = .38;
    ring(65, 65);
    c.setLineDash([1, 5]);
    ring(62, 62);
    c.setLineDash([]);
    c.globalAlpha = 1;
    c.lineWidth = 2;
    ring(48, 48);
    c.lineWidth = 1;
    ring(45, 45);
    c.rotate(-.38);
    c.stroke(new Path2D('M0 -56V56'));
    const globe = c.createRadialGradient(-13, -16, 0, 4, 3, 40);
    globe.addColorStop(0, '#9ddccd');
    globe.addColorStop(.42, '#367f85');
    globe.addColorStop(1, '#071b2b');
    c.fillStyle = globe;
    c.beginPath();
    c.arc(0, 0, 37, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    ring(17, 37);
    ring(31, 37);
    ring(37, 12);
    c.lineWidth = 2;
    ring(55, 12, .75);
    c.rotate(.38);
    c.fillStyle = '#ffe3a6';
    for (const [x, y, r] of [[-92,-24,6], [-123,20,3], [-72,24,4], [79,-27,3], [114,-12,5], [85,17,8], [130,40,2]]) {
      c.save();
      c.translate(x,y);
      c.scale(r,r);
      c.fill(new Path2D('M0 -1.5L.2 -.2L1 0L.2 .2L0 1.5L-.2 .2L-1 0L-.2 -.2Z'));
      c.restore();
    }
    c.restore();
  }};
}
