// How far a hero drawn from fewer triangles may be from every triangle of him, by how tall he stands on the screen
// (`lab ladder`). The smaller he is the more of his pixels lie on an edge, so the same loss is a larger share of him:
// one limit for every height was met only close up. These were set from the pictures at each height (the
// warrior's in #1842, the mage's in #1845), the owner choosing to leave both as they are, their faces at 200 px too.

/** The most of his pixels that may be apart from whole, for a hero at least so many pixels tall, tallest first. */
const LIMITS: readonly { tall: number; share: number }[] = [
  { tall: 400, share: 0.03 },
  { tall: 200, share: 0.07 },
  { tall: 100, share: 0.1 },
  { tall: 0, share: 0.13 },
];

/** The share of his pixels a hero `tall` pixels tall may be apart from whole in. */
export function limitAt(tall: number): number {
  return LIMITS.find((limit) => tall >= limit.tall)!.share;
}
