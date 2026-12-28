// Build a face's paint and shape in the same worker so gridFor can reuse the painted ray grid.
import { keepAll, openKept, useStore } from '../../core/kept';
import { keepWardFace } from '../../core/textures';
import { setHeroDetail } from '../../entities/models/detail';
import { faceData } from '../../entities/models/face';
import { headShapes, packHeadShapes, specOfKey, type PackedHeads } from '../../entities/models/head';

export interface Portrait { face: ReturnType<typeof faceData>; shapes: PackedHeads }

async function build(): Promise<void> {
  useStore('heads');
  const key = 'ward:' + self.name;
  // The page already checked the version. Open this worker's connection for
  // writing in parallel with sculpting, without cloning an obsolete portrait.
  const opened = openKept();
  const [spec, detail] = self.name.split('@');
  const { who, ...style } = specOfKey(spec);
  setHeroDetail(Number(detail));
  const face = faceData(who, 'ward');
  keepWardFace(who, face);
  headShapes(who, style);
  const { packed: shapes, buffers } = packHeadShapes();
  const portrait = { face, shapes };
  await opened;
  const saving = keepAll([[key, portrait]]);
  self.postMessage(portrait, { transfer: [...buffers, face.albedo.buffer, face.normal.buffer, face.rough.buffer] });
  await saving;
}

void build().catch(() => self.postMessage(null)).finally(() => self.close());
