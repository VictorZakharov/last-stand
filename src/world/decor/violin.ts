import { Attribute, Geometry, LitMaterial, Node } from '../../engine/api/index.ts';
import { keptPicture } from '../../core/keptPictures';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { mulberry } from '../../util';
import { shaped, tinted } from '../decorCarve';
import { part, turned, type DecorModel } from '../decorKit';
import { miniature } from '../miniature';

// Half the outline in millimetres, from the end button up to the heel.
// The little points to either side of the waist are the ends of the C bouts.
const outline = [
  [0, 38], [8, 38.5], [16, 39.7], [24, 42], [31, 45.5], [37, 50], [41.5, 55],
  [44.5, 61], [46, 67], [46.3, 73], [45, 80], [42, 86], [38, 91], [35, 95],
  [34, 98], [35, 100], [31, 100.8], [27.5, 102.5], [25, 106], [24, 111],
  [24, 116], [25, 121], [27, 125], [30, 127], [33, 127.6], [31, 130],
  [31, 133], [33, 138], [36, 144], [37.5, 150], [37.7, 156], [36.5, 163],
  [34, 169], [30.5, 174], [26, 178], [20, 181.5], [13, 183.8], [6, 185], [0, 185.5],
] as const;

// One atlas for the straight-grained soundboard and the flamed back. The
// drawn edge and the sound holes follow the arched plates without hovering.
function varnish() {
  const canvas = canvasOf(512), c = ctx2d(canvas), random = mulberry(1842);
  for (const face of [1, -1]) {
    c.save();
    c.translate(face > 0 ? 110 : 330, 256);
    c.scale(2.1, -2.5);
    c.translate(0, -112);
    c.beginPath();
    c.rect(-51.2, 9.6, 102.4, 204.8);
    c.clip();
    const glow = c.createRadialGradient(0, 105, 3, 0, 112, 84);
    glow.addColorStop(0, '#bb7337');
    glow.addColorStop(.52, '#9c4b20');
    glow.addColorStop(1, '#672918');
    c.fillStyle = glow;
    c.fillRect(-52, 9, 104, 206);
    for (let i = 0; i < 270; i++) {
      const x = random()*104-52;
      c.strokeStyle = i%3 ? 'rgba(64,15,4,.17)' : 'rgba(255,185,92,.26)';
      c.lineWidth = .12 + random()*.47;
      c.beginPath();
      c.moveTo(x, 12);
      c.bezierCurveTo(x+.7, 68, x-.8, 135, x+.5, 206);
      c.stroke();
    }
    for (let y = 24; y < 197; y += 2+random()*3) {
      c.strokeStyle = face > 0 ? 'rgba(92,24,6,.08)' : 'rgba(75,17,5,.28)';
      c.lineWidth = .8+random()*2;
      c.beginPath();
      for (const s of [-1, 1]) {
        c.moveTo(0, y);
        c.bezierCurveTo(s*15, y+3, s*26, y-5, s*51, y+1);
      }
      c.stroke();
    }
    // Two fine dark seams around a pale strip of inlaid wood.
    c.beginPath();
    for (const [x, y] of outline) c.lineTo(x, y);
    for (const [x, y] of [...outline].reverse()) c.lineTo(-x, y);
    c.closePath();
    c.lineJoin = 'round';
    for (const [width, ink] of [[12, '#70291180'], [7, '#36150b'], [5.5, '#e2ab5d'],
      [4, '#33150b'], [2.7, '#c87635']] as const) {
      c.lineWidth = width;
      c.strokeStyle = ink;
      c.stroke();
    }
    if (face > 0) for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      c.translate(2, -2);
      c.fillStyle = '#1b0d08';
      c.beginPath();
      c.moveTo(12, 129.5);
      c.bezierCurveTo(26, 134, 10, 91, 24, 96);
      c.bezierCurveTo(10, 86, 20, 128, 12, 129.5);
      c.fill();
      for (const [x, y, r] of [[12, 127.6, 2.5], [23, 94.6, 2.8]]) {
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI*2);
        c.fill();
      }
      c.beginPath();
      c.moveTo(13, 110);
      c.lineTo(17, 112);
      c.lineTo(21, 111);
      c.lineTo(17, 109);
      c.fill();
      c.restore();
    }
    c.restore();
  }
  // A separate strip follows the ribs around both bouts. Projecting the
  // soundboard onto them would stretch its dark inlay across their depth.
  c.fillStyle = '#783214';
  c.fillRect(440, 0, 72, 512);
  for (let y = 0; y < 512; y += 3+random()*6) {
    c.strokeStyle = random() < .5 ? '#f39e5066' : '#49150999';
    c.lineWidth = 1+random()*4;
    c.beginPath();
    c.moveTo(440, y);
    c.bezierCurveTo(456, y-5, 482, y+7, 512, y);
    c.stroke();
  }
  return canvas;
}

let wood: LitMaterial | undefined;

// A section runs from the rib's seam, out over the projecting lip, through
// the shallow channel inside it and up to the crown along the centre line.
function soundbox() {
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  // Duplicate the corner at the texture seam under the lip.
  const section = [
    [.95, 0], [.95, 6.5], [.95, 6.5], [.99, 6.8], [1, 7.6], [1, 8.4], [.987, 9.1],
    [.965, 9.4], [.92, 9], [.86, 9.3], [.72, 10.7], [.5, 13.1], [.26, 15], [0, 15.6],
  ];
  for (const face of [1, -1]) for (const side of [1, -1]) {
    for (const [row, [r, y]] of outline.entries()) {
      const end = Math.sign(112-y)*Math.max(0, Math.abs(y-112)-49);
      const width = side*r;
      for (const [column, [t, height]] of section.entries()) {
        const x = width*t, py = y + end*(1-t)*.62;
        const a = positions.length/3, b = a-section.length;
        positions.push(x, py, face*height);
        const u = column < 2 ? 476+face*height*5 : (face > 0 ? 110 : 330)+x*2.1;
        uv.push(u/512, .5 + (py-112)*2.5/512);
        if (row && column && column !== 2) {
          if (side === face) indices.push(b-1, a-1, a, b-1, a, b);
          else indices.push(b-1, a, a-1, b-1, b, a);
        }
      }
    }
  }
  const surface = new Geometry();
  surface.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  surface.setAttribute('uv', new Attribute(new Float32Array(uv), 2));
  surface.setIndex(indices);
  surface.computeVertexNormals();
  return surface.scale(.001, .001, .001);
}

export const model: DecorModel = root => {
  const g = new Node();
  g.position.y = .012;
  root.add(g);
  const { F, block, oval, bar, trace, curve, lathe } = miniature(g);
  miniature(root).base(66, F.ebony);
  // Two padded forks support the lower bout clear of the base. The post
  // stays behind the back plate, with a leather pad where it meets the heel.
  lathe(F.bronze, [[0, 7], [11, 7], [11, 10], [7, 14], [4, 23], [4, 157],
    [6, 161], [6, 166], [0, 166]], [0, 0, -27]);
  bar(F.brass, [0, 161, -27], [0, 161, -17], 4);
  oval(F.leather, [0, 161, -16], 8, 8, 3);
  for (const s of [-1, 1]) {
    const x = 26*s;
    lathe(F.brass, [[0, 7], [7, 7], [7, 10], [4, 13], [3, 16], [0, 16]], [x, 0, -8], 16);
    curve(F.bronze, [[x, 15, -8], [x, 27, -6], [x, 35, 1], [x, 36, 12], [x, 45, 15]], [3, 3, 3, 3, 2]);
    bar(F.leather, [x, 38, -5], [x, 38, 10], 5);
    oval(F.leather, [x, 46, 13], 3.5, 5, 4.5);
    oval(F.brass, [x, 46, 17], 2);
  }
  wood ??= new LitMaterial({ map: textureFromCanvas(keptPicture('violin wood', varnish)), roughness: .66, envMapIntensity: .72 });
  part(g, soundbox(), wood);

  // The fingerboard rises away from the belly as it approaches the bridge.
  curve(F.walnut, [[0, 177, 1], [0, 186, 2], [0, 193, 7], [0, 230, 11], [0, 238, 11]], [10, 10, 9, 8, 9]);
  const board = shaped(turned([[0, 132], [13, 132], [9, 231], [0, 231]], 24), v => {
    v.z = 17 + (231-v.y)*.055 + v.z*.28;
  });
  part(g, board.scale(.001, .001, .001), F.ebony);
  block(F.ivory, [0, 230.8, 19], 19, 2.4, 6);

  // Open pegbox, swept back from the nut. Wind the outer strings onto
  // the nearest two shafts so the inner pair can pass between them.
  const front = (y: number) => 22 - (y - 232) * .36;
  const rake = -Math.atan(.36);
  block(F.leather, [0, 234, front(255)-13.5], 18, 42, 4).rotation.x = rake;
  for (const s of [-1, 1]) {
    block(F.walnut, [11*s, 230, front(255)-7], 6, 50, 14).rotation.x = rake;
    bar(F.sand, [11*s, 234, front(234)+1.25], [11*s, 275, front(275)+1.25], .85);
  }
  // A rolled scroll with a fluted centre and a spiral cut into each end.
  const scroll = lathe(F.walnut, [[0,-13], [6,-13], [8,-11], [10,-10], [12,-7],
    [12,-5], [10,0], [12,5], [12,7], [10,10], [8,11], [6,13], [0,13]], [0, 282, 3]);
  scroll.rotation.z = Math.PI/2;
  for (const s of [-1, 1]) {
    const spiral: [number, number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const a = i*Math.PI/9, r = 11 - i*.4;
      spiral.push([s*(10+i*.15), 282-r*Math.cos(a), 3+r*Math.sin(a)]);
    }
    trace(F.rosewood, spiral, 1.5);
    oval(F.brass, [14*s, 282, 3], 1, 2.6, 2.6);
  }

  // Maple bridge with an open arch between the feet.
  for (const s of [-1, 1]) {
    block(F.sand, [10*s, 108, 15], 7, 3, 4);
    curve(F.sand, [[10*s, 109, 16], [8*s, 109, 21], [5*s, 109, 24], [0, 109, 24]], [2, 2, 2, 2.5]);
    bar(F.sand, [8*s, 109, 21], [12*s, 109, 27], 1.8);
    bar(F.sand, [3*s, 109, 24], [5*s, 109, 28], 1.8);
  }
  curve(F.sand, [[-14, 109, 26], [0, 109, 29], [14, 109, 26]], [1.5, 2, 1.5]);

  // A shallow flared tailpiece, anchored to the button under the lower rim.
  bar(F.ebony, [0, 36, 0], [0, 40, 0], 3);
  trace(F.leather, [[0, 37, 0], [0, 37, 10], [0, 46, 15]], 1.5);
  const tail = shaped(turned([[0, 42], [4, 42], [5, 55], [10, 73], [10, 79], [0, 80]], 24), v => {
    v.z = 14 + (v.y-42)*.22 + v.z*.28;
  });
  // The underside faces straight into the fire on the mantel. Give the
  // tailpiece a rubbed finish so its silhouette survives that light.
  part(g, tinted(tail, [.019, .011, .008]).scale(.001, .001, .001), F.paintedMatte);
  bar(F.brass, [-9, 78, 25.1], [9, 78, 25.1], .8);
  oval(F.ebony, [-21, 53, 15], 16, 9, 3.5, -.35);
  for (const x of [-24, -18]) {
    const y = x === -24 ? 40 : 38.5;
    bar(F.pewter, [x, y, -9], [x, y, 15], 1.1);
    bar(F.pewter, [x, y, 15], [x, 48, 15], 1.1);
    bar(F.leather, [x, y, -9], [x, 48, -9], 1.6);
  }
  for (let i = 0; i < 4; i++) {
    const s = i%2 ? 1 : -1, y = 239+i*9, z = front(y)-6;
    bar(F.ebony, [-16*s, y, z], [22*s, y, z], 2.5);
    bar(F.gold, [16*s, y, z], [18*s, y, z], 3.6);
    oval(F.ebony, [23*s, y, z], 6, 7, 4, s*.28);
    oval(F.brass, [24*s, y, z+3.6], 2, 2, 1);
    const x = s*(i < 2 ? 9 : 3);
    oval(F.gold, [x*.8, 75, 24], 1.5);
    trace(F.pearl, [[x*.8, 75, 24], [x, 109, 31-Math.abs(x)*.22],
      [x*.72, 232, 22], [x*.72, y, z+2]], .58);
  }
};
