import { painted, shaped, type Rgb } from '../decorCarve';
import { part, turned, type DecorModel } from '../decorKit';
import { miniature } from '../miniature';

// The eyespot is a shallow enamel inlay with a bronze rim, a turquoise
// crescent and a notched, dark sapphire centre. One profile, from the back
// to the face, with the colour changes at its steps.
const eyeBands: [number, number, Rgb][] = [
  [0, -2, [.02, .08, .046]], [1, 0, [.025, .13, .065]],
  [.94, .42, [.66, .34, .06]], [.76, .72, [.49, .19, .028]],
  [.73, .83, [.012, .55, .5]], [.55, 1.1, [.008, .31, .46]],
  [.51, 1.24, [.009, .09, .52]], [.34, 1.55, [.006, .045, .36]],
  [.3, 1.64, [.003, .008, .06]], [0, 1.85, [.003, .006, .032]],
];

export const model: DecorModel = g => {
  const { F, base, oval, bar, carve, lathe, trace } = miniature(g);
  base(78);
  lathe(F.greenstone, [[0, 20], [58, 20], [53, 24], [45, 26], [0, 26]]);
  const enamel = painted(turned(eyeBands.map(([r, h]) => [r, h]), 14),
    ({ y }) => eyeBands.find(([, h]) => Math.abs(y-h) < .001)![2]);

  // The coloured ridges run through the enamel itself. Sweep them along
  // each feather so no separate wires can cut into a neighbouring plume.
  const profile: [number, number][] = [[0, 0], [.15, .18], [.4, .37]];
  for (let j = 0; j < 6; j++) {
    const r = .55+j*.079, t = .425+j*.067;
    profile.push([r, t], [r+.02, t+.012], [r-.065, t+.03]);
  }
  profile.push([1, .81], [.9, .88], [.62, .95], [.32, .986], [0, 1]);
  const vane = painted(turned(profile, 12), ({ x, y, z }) => {
    const rib = (y-.425)/.067;
    if (Math.abs(x) < .001 && y > .35 && y < .81) return [.26, .28, .079];
    if (rib > -.01 && rib < 5.1 && Math.abs(rib-Math.round(rib)) < .01) {
      return Math.round(rib) === 2 ? [.43, .31, .058] : [.024, .48, .39];
    }
    const k = (.54+.46*y)*(1-.48*Math.abs(x))*(z > 0 ? 1 : .7);
    return [.006+.019*k, .021+.3*k, .03+.21*k];
  });

  // The train cups around the bird. All three ranks grow from the same
  // point on the rump, then separate in depth as they spread.
  for (let row = 0; row < 3; row++) {
    const count = 17-4*row;
    for (let i = 0; i < count; i++) {
      const angle = (i/(count-1)-.5)*(3.84-.18*row)+.012*Math.sin(13*i+row);
      const side = Math.sin(angle);
      const length = 166-38*row-25*side*side+3.3*Math.cos(i*4.5+row);
      const w = 20-2*row;
      const depth = (t: number) => -21+t*(-36+14*row+31*side*side+3*(i%2))-9*t*(1-t);
      // Bend the barbs away from the central rib, leaving a fine serrated edge.
      const feather = shaped(vane.clone(), v => {
        const t = v.y+.112*Math.abs(v.x)*(1-v.y**5);
        v.set(w*v.x, length*t, depth(t)+v.z*2.6-3.6*Math.abs(v.x));
      });
      part(g, feather.scale(.001, .001, .001), F.paintedGloss, [0, .093, 0], [0, 0, -angle]);
      const eye = shaped(enamel.clone(), v => {
        const notch = Math.max(0, 1-4*Math.abs(v.x))*Math.max(0, v.z)*Math.max(0, v.y-1.2);
        v.set(v.x*w*.55*(1-.35*v.z), (-v.z-.12*v.y+notch)*w*.79, v.y*1.28);
      });
      const x = length*.842*side, y = 93+length*.842*Math.cos(angle), z = depth(.842)+2.55;
      const inlay = part(g, eye.scale(.001, .001, .001), F.paintedGloss, [x/1000, y/1000, z/1000]);
      inlay.rotation.set(Math.atan((depth(1)-depth(.7))/(length*.3)), 0, -angle, 'ZXY');
    }
  }

  // Bent ankle, three toes and the shorter hind toe on the stone.
  for (const s of [-1, 1]) {
    trace(F.brass, [[s*13, 56, 14], [s*14, 42, 7], [s*15, 28, 14]], 2.6);
    oval(F.bronze, [s*14, 42, 7], 3.3);
    for (const d of [-1, 0, 1]) {
      bar(F.brass, [s*15, 28, 14], [s*15+d*8, 26, d ? 29 : 35], 1.6);
    }
    bar(F.brass, [s*15, 28, 14], [s*17, 26, 6], 1.5);
  }

  // A deep breast tapering to a long S-shaped neck. The body leans forward
  // to counterbalance the train, then the head turns over the near shoulder.
  const neck = (y: number) => {
    const t = Math.max(0, Math.min(1, (y-93)/85));
    return 11*Math.sin(t*Math.PI*1.4)-8*t*t;
  };
  const body = turned([[0, 45], [14, 47], [23, 56], [29, 70], [32, 83], [31, 95],
    [26, 107], [21, 115], [17, 122], [14, 129], [12, 136], [11, 143],
    [10, 150], [10, 157], [10, 164], [11, 171], [11, 178], [0, 183]], 28);
  shaped(body, v => {
    const t = Math.max(0, (v.y-95)/88);
    v.x += neck(v.y);
    v.z = v.z*(1.39-.45*t)+11+24*Math.sin(t*1.56);
  });
  part(g, painted(body, ({ x, y, z }) => {
    const sheen = .7+.17*Math.cos((x-neck(y))*.4)+.13*Math.cos(.22*y);
    const throat = Math.max(0, (y-87)/94);
    return [.007, .028+(.092+.17*throat)*sheen, .13+.52*sheen*(z > 6 ? 1 : .5)];
  }).scale(.001, .001, .001), F.paintedGloss);

  // Lap the smaller breast feathers over the roots of the row below.
  for (let row = 0; row < 8; row++) {
    const y = 66+row*8, r = [27, 30, 31, 30, 29, 25, 20, 16][row];
    for (let i = -3; i <= 3; i++) {
      const a = (i+(row%2)*.5)*.29;
      const feather = carve([neck(y)+r*Math.sin(a), y, 11+1.39*r*Math.cos(a)+Math.max(0, (y-95)*.43)],
        v => v.set(v.x*r*.17*(1+.23*v.y), v.y*7.5, 1.6*v.z-1.1*v.y), ({ y }) => {
          const edge = Math.max(0, (-y-2)/5.5);
          return [.006, .05+.018*row+.15*edge, .26+.03*row+.18*edge];
        }, 8);
      feather.rotation.set(row < 2 ? .48 : row > 3 ? -.31 : 0, a, 0, 'YXZ');
    }
  }

  // Folded flights point back towards the train. A row of bronze-tipped
  // coverts overlaps their shoulders.
  for (const s of [-1, 1]) {
    oval(F.greenstone, [s*28, 80, 3], 12, 23, 36, 0, 14).rotation.x = -.37;
    for (let i = 0; i < 6; i++) {
      const quill = carve([s*(34+5*Math.sin(i*.58)), 68+i*5, i*2], v => {
        v.set(4*v.x, 5.4*v.y*(1+.5*v.z), 31*v.z);
      }, ({ y, z }) => {
        const k = .5+.45*Math.cos(y*.53);
        return [.018+.18*k, .047+.22*k, .038+.085*k+.001*z];
      }, 10);
      quill.rotation.set(-.48, -s*.17, 0, 'YXZ');
    }
    for (let i = 0; i < 5; i++) {
      const x = 30+2.1*i, y = 77+i*5.2, z = 36-i*4.3;
      const covert = carve([s*x, y, z], v => {
        v.set(5*v.x, 13*v.y, v.z*6*(1+.37*v.y));
      }, ({ y }) => y < -9 ? [.57, .3, .061] : [.007, .26+.008*y, .215+.008*y], 10);
      covert.rotation.set(.44, s*.66, s*.38, 'YXZ');
    }
  }

  // White cheek and brow stop short of the eye. The bill tapers and hooks
  // down at its tip, the lower mandible meeting it just short of the hook.
  carve([-19, 179, 36], v => v.set(18*v.x, v.y*13.4+1.3*v.x, 13*v.z*(1+.12*v.x)),
    ({ y }) => [.008, .074+.004*y, .33+.013*y], 22);
  for (const s of [-1, 1]) {
    oval(F.ivory, [-22, 176, 36+s*11], 9, 2.5, 1.8, -.27);
    oval(F.ivory, [-22, 184, 36+s*11], 10, 1.75, 1.9, .13);
    oval(F.ebony, [-25, 180, 36+s*11.6], 5.5, 3.8, 2.2, .1);
    oval(F.brass, [-25, 180, 36+s*13], 3, 3, 1.6);
    oval(F.ebony, [-25, 180, 36+s*14], 2.4, 2.4, 1.7);
    oval(F.pearl, [-26, 181, 36+s*15.4], .84, .84, .84, 0, 8);
  }
  oval(F.bronze, [-36, 174, 36], 10, 2.6, 4, .19);
  carve([-39, 177, 36], v => v.set(v.x*11, v.y*3.5+3*v.x-2*v.x*v.x, v.z*(5+3*v.x)),
    ({ y }) => [.56+y*.033, .27+y*.03, .06]);
  for (let i = -3; i <= 3; i++) {
    const x = -11+i*5.3, y = 218-i*i*.74;
    bar(F.brass, [-15+i*.62, 190, 36], [x, y, 36], .84);
    oval(F.greenstone, [x, y, 36], 4.3, 7, 2.6, -.2-i*.21, 8);
    oval(F.turquoise, [x, y+1, 38], 3.1, 4, 1.6, -.2-i*.21, 8);
  }
};
