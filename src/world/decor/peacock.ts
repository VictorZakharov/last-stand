import { painted, shaped } from '../decorCarve';
import { part, turned, type DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, oval, bar, carve } = miniature(g);
  base(83);

  // Three staggered fans. Each quill bows forward towards the viewer at
  // the sides. A narrow root and scalloped vanes let the next tier show.
  for (let row = 0; row < 3; row++) {
    const count = 17-3*row, step = 3.56/(count-1);
    for (let i = 0; i < count; i++) {
      const a = (i-(count-1)/2)*step, x = Math.sin(a), y = Math.cos(a);
      const r = 146-33*row-5*x*x, w = 18-row*2.4, h = r*.42;
      const z = -42+row*16+19*x*x+(i%2)*3;
      const at = (l: number, d: number, lift: number): [number, number, number] =>
        [x*l+y*d, 97+y*l-x*d, z+lift];
      const plume = carve(at(r-h, 0, 0), v => {
        v.x *= w*(1+.39*v.y)*(.96+.08*Math.cos(18*v.y));
        v.z = v.z*4-.2*Math.abs(v.x);
        v.y *= h;
      }, ({ x, y }) => {
        const rib = .78+.19*Math.sin(y*.8-Math.abs(x)*.48);
        const t = (.65+.33*y/h)*rib;
        return [.003+.014*t, .065+.32*t, .07+(.12+.08*row)*t];
      }, 10);
      plume.rotation.z = -a;
      const eye = r-w*1.2;
      bar(F.brass, [0, 92, -17], at(r-h, 0, 4), 1);
      bar(F.brass, at(r-h, 0, 4), at(eye, 0, 4), 1);
      for (const s of [-1, 1]) {
        for (let k = 0; k < 2; k++) {
          const t = eye-w*1.8-k*h*.31;
          bar(k === 0 ? F.gold : F.turquoise, at(t, 0, 4.7), at(t+w*.89, s*w*.84, 2.25), .85);
        }
      }
      // Teardrop-shaped eyes, with an off-centre blue pupil and a crescent of light.
      oval(F.brass, at(eye, 0, 5), .69*w, .92*w, 3, -a, 8);
      oval(F.turquoise, at(eye-1, 0, 7), .56*w, .71*w, 3, -a, 8);
      oval(F.sapphire, at(eye-3, 0, 9), .36*w, .48*w, 3, -a, 8);
      oval(F.pearl, at(eye, -2, 11), 1.6, 2.4, 1.2, -a, 6);
    }
  }
  for (const s of [-1, 1]) {
    bar(F.brass, [s*12, 20, 16], [s*14, 70, 10], 3);
    oval(F.gold, [s*13, 32, 15], 3.7, 4, 3.7);
    for (const toe of [-1, 0, 1]) bar(F.gold, [s*12, 23, 15], [s*12+toe*9, 21, 34], 1.8);
  }

  // Shape the chest and neck as one continuous curve, turning into a profile.
  const body = turned([[0, 37], [18, 41], [28, 56], [32, 75], [31, 90],
    [25, 105], [18, 117], [13, 131], [11, 142], [10, 151], [11, 163], [0, 170]], 24);
  shaped(body, v => {
    const t = Math.max(0, (v.y-88)/82);
    v.x += 13*Math.sin(t*Math.PI)-20*t*t;
    v.z = v.z*(1.25-.3*t)+7+22*t;
  });
  part(g, painted(body, ({ x, y }) => {
    const k = .72+.15*Math.sin(y*.5+.8*Math.cos(x*.6))+.12*Math.sin(x*.3);
    return [.01, .03+.11*k*Math.max(0, (y-60)/110), .16+.4*k];
  }).scale(.001, .001, .001), F.paintedGloss);
  for (const s of [-1, 1]) {
    oval(F.greenstone, [s*27, 77, 6], 13, 28, 20, s*.31);
    for (let j = 0; j < 6; j++) {
      const x = 25+2*j, y = 66+j*4;
      oval(j%2 ? F.jade : F.turquoise, [s*x, y, 32-j*3.6], 6, 18, 6, s*.61, 10);
      oval(F.brass, [s*(x-4), y+13, 36-j*4], 4, 7, 3, s*.55, 8);
    }
  }
  oval(F.cobalt, [-18, 165, 31], 21, 15, 15, .12, 20);
  oval(F.ivory, [-23, 161, 36], 13, 7, 11);
  for (const s of [-1, 1]) {
    oval(F.pearl, [-23, 168, 31+s*13], 11, 4, 2, .12);
    oval(F.ebony, [-25, 167, 31+s*15], 4, 4, 3);
    oval(F.gold, [-26, 168, 31+s*17], 1.5);
  }
  // The beak has a dark lower edge, and the crest opens like a small fan.
  oval(F.bronze, [-37, 160, 33], 10, 3, 5, .13);
  carve([-40, 163, 33], v => v.set(v.x*12, v.y*4+3*v.x, v.z*(6+4*v.x)), () => [.65, .33, .067]);
  for (let i = -2; i <= 2; i++) {
    const x = -9+i*6, y = 199-i*i*1.7;
    bar(F.gold, [-17, 178, 30], [x, y, 30], 1);
    oval(F.turquoise, [x, y, 30], 3.5, 6, 3, -.31-i*.25, 8);
    oval(F.sapphire, [x, y, 32], 2, 3, 2, -.31-i*.25, 8);
  }
};
