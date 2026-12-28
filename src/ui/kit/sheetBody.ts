// The HUD and touch mirrors follow in-hall separately (shownOnPage). On a phone the
// first choice can also set landscape-only. Only rotateSheet needs that change and
// its own observer toggles #rotate.on. Keep every other class in order.
export function sheetBody(classes: string): string {
  if (!classes.includes('in-hall') && !classes.includes('landscape-only')) return classes;
  return classes.split(/\s+/).filter(c => c && c !== 'in-hall' && c !== 'landscape-only').join(' ');
}
