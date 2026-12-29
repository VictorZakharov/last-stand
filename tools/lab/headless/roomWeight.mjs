// What a house's room is made of, by weight: its triangles as `roomTriangles.mjs` reads them, counted by the part
// they belong to and by what they look like, the heaviest first (`lab roomfaults --weigh`).

/** The heaviest `most` of `counts`, each with its share of `whole`. */
function heaviest(counts, whole, most) {
  return [...counts]
    .sort(([, one], [, two]) => two - one)
    .slice(0, most)
    .map(([part, count]) => `  ${String(count).padStart(7)} ${((count / whole)
      * 100).toFixed(1).padStart(5)}% ${part}`);
}

/** How many of `triangles` each part `tell` names has. */
function counted(triangles, tell) {
  const counts = new Map();
  for (const triangle of triangles) {
    const part = tell(triangle);
    counts.set(part, (counts.get(part) ?? 0) + 1);
  }
  return counts;
}

/** `triangles` weighed: the `most` heaviest parts (a part by the names over it, the nearest two), then each look's. */
export function weighed(triangles, most) {
  const byPart = counted(triangles, ({ over, look }) => `${over.slice(0, 2).join(' in ') || 'the room'}: ${look}`);
  const byLook = counted(triangles, ({ look }) => look.replace(/ of .*$/, ''));
  return [
    `by part, of ${triangles.length} triangles:`, ...heaviest(byPart, triangles.length, most),
    'by look:', ...heaviest(byLook, triangles.length, most),
  ];
}
