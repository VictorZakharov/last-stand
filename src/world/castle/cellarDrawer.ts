// The transfer shelf above each bin takes the whole parcel. Individual measures
// below it use the same balance as the brass tally. A roller blind closes over
// the recess for the last part of each set-down and the first part of the lift.
import { InstancedMesh, Mat4, Node, Quat, Vec2, Vec3 } from '../../engine/api/index.ts';
import { box, lathe } from '../../engine/api/shapes/index.ts';
import { keepApart } from '../rooms';
import { eased } from './cellarDeliveryPath';
import { TRANSFER, type Goods } from './dayBook';
import { board, type Paint } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';

const shelf = 0.274, roller = 0.506;
const positions = {
  chest: { across: 8, deep: 4, pitch: 0.104 },
  sack: { across: 7, deep: 4, pitch: 0.064 },
  barrel: { across: 4, deep: 3, pitch: 0.108 },
  basket: { across: 4, deep: 3, pitch: 0.108 },
};

function measures(rack: Node, m: CastleMats, load: Goods, depth: number) {
  const { across, deep, pitch } = positions[load];
  const pieces: InstancedMesh[] = [];
  const pos = new Vec3(), scale = new Vec3(), turn = new Quat(), matrix = new Mat4();
  const up = new Vec3(0, 1, 0);
  function layer(paint: Paint, ...outline: [number, number][]) {
    const shape = lathe(outline.map(([x, y]) => new Vec2(x, y)), 10);
    const row = new InstancedMesh(shape, paint, across * deep);
    row.name = 'reserve ' + load + ' ' + pieces.length;
    row.frustumCulled = row.castShadow = false;
    row.receiveShadow = true;
    // Fill one column at a time so a visitor sees the front row empty out.
    for (let i = 0; i < row.count; i++) {
      const x = (Math.floor(i / deep) - (across - 1) / 2) * pitch;
      const z = (0.5 - (i % deep + 0.5) / deep) * (depth - 0.086);
      pos.set(x, shelf, z);
      turn.setFromAxisAngle(up, i * 2.4);
      scale.set(1, 1 - (i * 3 % 7) * 0.014, 1);
      row.setMatrixAt(i, matrix.compose(pos, turn, scale));
    }
    row.instanceMatrix.needsUpdate = true;
    keepApart(row);
    rack.add(row);
    pieces.push(row);
  }
  switch (load) {
    case 'chest':
      layer(m.turnip, [0, 0], [0.021, 0], [0.043, 0.045], [0.045, 0.069], [0.035, 0.094], [0, 0.102]);
      layer(m.leaf, [0.008, 0.098], [0.016, 0.134], [0.004, 0.13], [0, 0.1]);
      break;
    case 'sack':
      layer(m.canvas, [0, 0], [0.022, 0], [0.029, 0.014], [0.029, 0.086], [0.022, 0.119],
        [0.009, 0.135], [0.018, 0.156], [0, 0.153]);
      layer(m.madder, [0.012, 0.13], [0.014, 0.132], [0.013, 0.14], [0.011, 0.141]);
      break;
    case 'barrel':
      layer(m.clay, [0, 0], [0.041, 0], [0.049, 0.016], [0.049, 0.105], [0.042, 0.119],
        [0.046, 0.121], [0.046, 0.13], [0, 0.13]);
      layer(m.bread, [0.046, 0.13], [0.049, 0.134], [0.045, 0.149], [0, 0.149]);
      break;
    case 'basket':
      layer(m.glazed, [0, 0], [0.031, 0], [0.045, 0.018], [0.046, 0.099], [0.04, 0.123],
        [0.016, 0.149], [0.016, 0.173], [0.021, 0.176], [0.021, 0.184], [0, 0.184]);
      layer(m.ochre, [0.014, 0.184], [0.016, 0.198], [0, 0.198]);
      break;
  }
  return (count: number) => {
    for (const piece of pieces) {
      piece.visible = count > 0;
      piece.count = count;
    }
  };
}

export function reserveDrawer(rack: Node, m: CastleMats, load: Goods, width: number, depth: number) {
  const front = depth / 2;
  board(rack, width - 0.14, 0.36, 0.03, 0, shelf, -front + 0.018, m.darkWood);
  board(rack, width - 0.14, 0.129, depth - 0.094, 0, roller, -0.017, m.darkWood);
  const stock = measures(rack, m, load, depth);
  const span = width - 0.144;
  const blind = add(rack, box(span, roller - shelf, 0.003).translate(0, (shelf - roller) / 2, 0),
    m.blue, 0, roller, front - 0.0095);
  blind.name = 'reserve blind ' + load;
  keepApart(blind);
  const bar = board(rack, span, 0.013, 0.009, 0, shelf, front - 0.005, m.copper, { ease: 0.002 });
  keepApart(bar);
  const axle = span / 2;
  pole(rack, new Vec3(-axle, roller, front - 0.024), new Vec3(axle, roller, front - 0.024), 0.015, m.blue, 12);
  for (const side of [-1, 1]) {
    board(rack, 0.034, 0.249, 0.015, side * (axle - 0.01), shelf, front - 0.024, m.timber);
  }
  return {
    stock,
    // The outgoing carry replays u backwards. Ease from both sides of
    // contact and leave several covered frames even at 24 Hz.
    wind(u: number) {
      const range = Math.abs(u - TRANSFER.rack);
      const down = eased(range, 0.83, 0.17);
      blind.scale.y = 0.075 + down * 0.925;
      bar.position.y = roller - (roller - shelf) * blind.scale.y + 0.0065;
    },
  };
}
