// A mouse drawn with the button to press lit: a key's cap in the guide (guide/parts.ts), and wherever words would
// say LMB or RMB (screens/versus, screens/warband). An inline SVG, its colours `_guide.scss`'s `.gd-mouse`.
const MOUSE_SHELL = 'M7 1.2C3.5 1.2 1.2 3.7 1.2 7.1v5.8c0 3.5 2.3 5.9 5.8 5.9s5.8-2.4 5.8-5.9V7.1C12.8 3.7 10.5 1.2 7 1.2Z';
const MOUSE_LINES = `${MOUSE_SHELL}M1.2 10.6h11.6M7 1.2v9.4`;
const MOUSE_BUTTON = {
  left: 'M7 1.2C3.5 1.2 1.2 3.7 1.2 7.1V10.6H7Z',
  right: 'M7 1.2C10.5 1.2 12.8 3.7 12.8 7.1V10.6H7Z',
};

/** The button a mouse key presses, lit on a drawn mouse: one cap's width as a digit's, where the words were three. Its
 *  body dark, the pressed button solid gold over half its height, the other empty, the split drawn: at a cap's size a
 *  lit wedge on an outline left the two mice alike, and the pressed side tinted down the body too read as both lit. */
export function mouseGlyph(side: 'left' | 'right'): string {
  return '<svg class="gd-mouse" viewBox="0 0 14 20" aria-hidden="true">'
    + `<path class="gd-mouse-shell" d="${MOUSE_SHELL}"/>`
    + `<path class="gd-mouse-lit" d="${MOUSE_BUTTON[side]}"/>`
    + `<path class="gd-mouse-line" d="${MOUSE_LINES}"/></svg>`;
}
