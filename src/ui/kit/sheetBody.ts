// Only the HUD and touch mirrors read body.in-hall in CSS. Their visibility is followed
// separately (shownOnPage), and rotateSheet observes the body and toggles #rotate.on.
// No sheet selector or theme colour depends on the hall. Keep every other class in order.
export function sheetBody(classes: string): string {
  if (!classes.includes('in-hall')) return classes;
  return classes.split(/\s+/).filter(c => c && c !== 'in-hall').join(' ');
}
