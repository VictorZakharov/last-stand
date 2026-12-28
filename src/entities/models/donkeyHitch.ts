/** Offset of each shaft eye from the animal's centre, its height and
 * position along the girth. The village cart keeps its original fit and
 * cache entry. A wider pair of shafts needs a different leather skin. */
export function tugFit(x = 0.312) {
  return { x, y: 0.72, z: 0.12, key: x === 0.312 ? 'donkey' : `donkey-${x}` };
}
