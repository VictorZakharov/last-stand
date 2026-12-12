// The Marshal's Medallion drawn as an SVG (from play, Kenneth's: "he hands you an artifact (that look very good)"): the
// picture on its artifact card (ui/screens/artifact) and on the war table's reward card (ui/warReward.ts), drawn from
// the model's own proportions (world/trophies/medallion.ts): its gold disc and beaded rim, its field engine-turned in
// rays inside a band of lettering, its laurel tied with red at its foot, two swords crossed behind its silver war-star,
// the ruby at the star's heart ringed in gold beads, a sapphire past each long point, its crowned bale and ring on a
// short loop of chain, and its pearl drop. Each picture's gradients are named with its own prefix, so two on the page
// never take each other's.

/** a number written short (one decimal) */
const n = (v: number): string => (Math.round(v * 10) / 10).toString();
/** the point at radius `r`, angle `a` (rad, from +x, y down) round (cx, cy) */
const at = (cx: number, cy: number, r: number, a: number): [number, number] => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];

/** The medallion's picture: an `<svg>` of class `cls` (viewBox 200 by 120: the medallion upright in its middle, its
 *  chain up to the top), its gradients named `${prefix}-…`. `halo`: a warm glow behind it (the artifact's card). */
export function medallionSvg(prefix: string, cls: string, halo = true): string {
  const id = (name: string): string => `${prefix}-${name}`;
  const url = (name: string): string => `url(#${id(name)})`;
  const cx = 100, cy = 64, R = 40;
  const parts: string[] = [];
  const defs = [
    `<linearGradient id="${id('gold')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdeaa8"/>`
      + '<stop offset=".45" stop-color="#dcaa50"/><stop offset="1" stop-color="#8a5c1e"/></linearGradient>',
    `<linearGradient id="${id('rim')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c2"/>`
      + '<stop offset=".35" stop-color="#e2b45a"/><stop offset=".7" stop-color="#a87428"/><stop offset="1" stop-color="#6e4614"/></linearGradient>',
    `<radialGradient id="${id('field')}" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#f8dc8c"/>`
      + '<stop offset=".6" stop-color="#d7a64e"/><stop offset="1" stop-color="#a87a30"/></radialGradient>',
    `<linearGradient id="${id('steel')}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8e96a4"/>`
      + '<stop offset=".5" stop-color="#f2f5fa"/><stop offset="1" stop-color="#9aa2b0"/></linearGradient>',
    `<radialGradient id="${id('ruby')}" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffc4c8"/>`
      + '<stop offset=".35" stop-color="#e0283a"/><stop offset="1" stop-color="#5e0610"/></radialGradient>',
    `<radialGradient id="${id('sapphire')}" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#cfe0ff"/>`
      + '<stop offset=".4" stop-color="#2f62e6"/><stop offset="1" stop-color="#0c1f6a"/></radialGradient>',
    `<radialGradient id="${id('pearl')}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/>`
      + '<stop offset=".5" stop-color="#efe6d4"/><stop offset="1" stop-color="#a8987c"/></radialGradient>',
    `<radialGradient id="${id('halo')}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(255,210,120,.42)"/>`
      + '<stop offset="1" stop-color="rgba(255,210,120,0)"/></radialGradient>',
  ];
  if (halo) parts.push(`<ellipse cx="${cx}" cy="${cy}" rx="90" ry="56" fill="${url('halo')}"/>`);
  // (its chain: a loop from its ring up out of the picture, links drawn as short strokes)
  for (const s of [-1, 1]) {
    parts.push(`<path d="M${cx} 13 Q${cx + s * 10} 7 ${cx + s * 16} 0" fill="none" stroke="#6e4614" stroke-width="2.6"/>`,
      `<path d="M${cx} 13 Q${cx + s * 10} 7 ${cx + s * 16} 0" fill="none" stroke="#f6d78c" stroke-width="1.6" stroke-dasharray="2 1.2"/>`);
  }
  // (its bale: the ring, a crowned block with three balls)
  parts.push(`<circle cx="${cx}" cy="15" r="4" fill="none" stroke="#6e4614" stroke-width="2.6"/>`,
    `<circle cx="${cx}" cy="15" r="4" fill="none" stroke="${url('gold')}" stroke-width="1.6"/>`,
    `<rect x="${cx - 8}" y="20" width="16" height="6" rx="1.5" fill="${url('gold')}" stroke="#6b4512" stroke-width=".6"/>`);
  for (const dx of [-5.5, 0, 5.5]) {
    parts.push(`<circle cx="${cx + dx}" cy="${dx ? 19.5 : 18.6}" r="2" fill="${url('gold')}" stroke="#6b4512" stroke-width=".5"/>`);
  }
  // (its pearl drop under it)
  parts.push(`<circle cx="${cx}" cy="${cy + R + 2}" r="1.8" fill="none" stroke="#c99a48" stroke-width="1"/>`,
    `<ellipse cx="${cx}" cy="${cy + R + 7.5}" rx="3.6" ry="4.4" fill="${url('pearl')}" stroke="#9a8a70" stroke-width=".5"/>`);
  // (the disc: its rim's shadow, the rim, the field and its rope)
  parts.push(`<circle cx="${cx + 1}" cy="${cy + 1.6}" r="${R}" fill="#4a2e0c" opacity=".55"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${url('rim')}" stroke="#6b4512" stroke-width=".8"/>`,
    `<circle cx="${cx}" cy="${cy}" r="36" fill="${url('field')}" stroke="#7a5418" stroke-width=".8"/>`);
  // (the field's rays, engine-turned)
  const rays: string[] = [];
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * Math.PI * 2, [x0, y0] = at(cx, cy, 7, a), [x1, y1] = at(cx, cy, 30.5, a);
    rays.push(`M${n(x0)} ${n(y0)}L${n(x1)} ${n(y1)}`);
  }
  parts.push(`<path d="${rays.join('')}" stroke="#7a4e14" stroke-width=".45" opacity=".35"/>`);
  // (the band of lettering between two cut lines)
  parts.push(`<circle cx="${cx}" cy="${cy}" r="31.2" fill="none" stroke="#6b4512" stroke-width=".6"/>`,
    `<circle cx="${cx}" cy="${cy}" r="33.4" fill="none" stroke="#6b4512" stroke-width="1.6" stroke-dasharray=".5 .9 .5 1.6 .5 .7 .5 2.4"/>`,
    `<circle cx="${cx}" cy="${cy}" r="35.4" fill="none" stroke="#fff0c0" stroke-width=".9" stroke-dasharray="1 1.1" opacity=".8"/>`);
  // (the beaded wire on the rim)
  for (let k = 0; k < 52; k++) {
    const [x, y] = at(cx, cy, 38.2, (k / 52) * Math.PI * 2);
    parts.push(`<circle cx="${n(x)}" cy="${n(y)}" r="1.05" fill="#fff2c4" stroke="#8a5f22" stroke-width=".35"/>`);
  }
  // (the swords crossed behind the star, points up and out)
  for (const s of [-1, 1]) {
    const turn = `rotate(${s * 45} ${cx} ${cy})`;
    parts.push(`<g transform="${turn}">`
      + `<path d="M${cx - 2.2} ${cy + 9} L${cx - 1.9} ${cy - 26} L${cx} ${cy - 31} L${cx + 1.9} ${cy - 26} L${cx + 2.2} ${cy + 9} Z" fill="${url('steel')}" stroke="#4a515c" stroke-width=".5"/>`
      + `<path d="M${cx} ${cy + 9} L${cx} ${cy - 29}" stroke="#ffffff" stroke-width=".5" opacity=".7"/>`
      + `<rect x="${cx - 7}" y="${cy + 9}" width="14" height="2.2" rx="1" fill="${url('gold')}" stroke="#6b4512" stroke-width=".5"/>`
      + `<rect x="${cx - 1.4}" y="${cy + 11.2}" width="2.8" height="6.5" fill="#6a3c18" stroke="#3a2008" stroke-width=".4"/>`
      + `<circle cx="${cx}" cy="${cy + 19.2}" r="2" fill="${url('gold')}" stroke="#6b4512" stroke-width=".5"/></g>`);
  }
  // (the laurel: a branch up each side from the ribbon at the foot, leaves in pairs out and in, a berry now and then)
  const leaves: string[] = [];
  for (const side of [1, -1]) {
    const from = (78 * Math.PI) / 180, to = (-48 * Math.PI) / 180, count = 10;
    const [sx0, sy0] = at(cx, cy, 28.5, from), [sx1, sy1] = at(cx, cy, 28.5, to);
    const mx = (v: number): number => (side > 0 ? v : 2 * cx - v);
    leaves.push(`<path d="M${n(mx(sx0))} ${n(sy0)} A28.5 28.5 0 0 ${side > 0 ? 0 : 1} ${n(mx(sx1))} ${n(sy1)}" fill="none" stroke="#8a5f22" stroke-width=".9"/>`);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count, a = from + (to - from) * t, size = 1 - t * 0.3;
      for (const out of [1, -1]) {
        const [x, y] = at(cx, cy, 28.5 + out * 2.4 * size, a);
        const deg = (a * 180) / Math.PI - 90 + out * 28;
        const turn = side > 0 ? deg : 180 - deg;
        leaves.push(`<ellipse cx="${n(mx(x))}" cy="${n(y)}" rx="${n(4.2 * size)}" ry="${n(1.7 * size)}" transform="rotate(${n(turn)} ${n(mx(x))} ${n(y)})" fill="${url('gold')}" stroke="#6b4512" stroke-width=".4"/>`);
      }
      if (i % 3 === 1) {
        const [x, y] = at(cx, cy, 28.2, a);
        leaves.push(`<circle cx="${n(mx(x))}" cy="${n(y)}" r="1.1" fill="#fff0c0" stroke="#8a5f22" stroke-width=".3"/>`);
      }
    }
  }
  parts.push(...leaves);
  // (its red ribbon tying them at the foot, its tails hanging)
  parts.push(`<path d="M${cx - 3} ${cy + 29} L${cx - 6.5} ${cy + 35} L${cx - 3.6} ${cy + 34} L${cx - 2} ${cy + 36} L${cx - 0.5} ${cy + 30} Z"
    fill="#a8141e" stroke="#4a0408" stroke-width=".4"/>`.replace(/\s+/g, ' '),
  `<path d="M${cx + 3} ${cy + 29} L${cx + 6.5} ${cy + 35} L${cx + 3.6} ${cy + 34} L${cx + 2} ${cy + 36} L${cx + 0.5} ${cy + 30} Z" fill="#a8141e" stroke="#4a0408" stroke-width=".4"/>`,
  `<rect x="${cx - 4.6}" y="${cy + 26.4}" width="9.2" height="4.4" rx="1.4" fill="#c8202c" stroke="#4a0408" stroke-width=".5"/>`);
  // (the war-star: sixteen facets, lit and shaded in turn, its cardinal points long)
  const rim: [number, number][] = [];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 - Math.PI / 2;
    rim.push(at(cx, cy, k % 2 ? 6.6 : k % 4 ? 14 : 20.5, a));
  }
  parts.push(`<path d="M${rim.map(([x, y]) => `${n(x)} ${n(y)}`).join(' L')} Z" fill="#3a404a" transform="translate(.8 1.2)" opacity=".5"/>`);
  for (let k = 0; k < 16; k++) {
    const [x0, y0] = rim[k], [x1, y1] = rim[(k + 1) % 16];
    // (a facet's tone by which way it faces: the light from the upper left)
    const facing = Math.cos(((k + 0.5) / 16) * Math.PI * 2 - Math.PI / 2 + Math.PI * 0.75);
    const tone = facing > 0.3 ? '#fbfcff' : facing > -0.3 ? '#cfd5df' : '#8c95a4';
    parts.push(`<path d="M${cx} ${cy} L${n(x0)} ${n(y0)} L${n(x1)} ${n(y1)} Z" fill="${tone}" stroke="#5a616c" stroke-width=".3"/>`);
  }
  // (the sapphires past the long points)
  for (let k = 0; k < 4; k++) {
    const [x, y] = at(cx, cy, 24, (k / 4) * Math.PI * 2 - Math.PI / 2);
    parts.push(`<circle cx="${n(x)}" cy="${n(y)}" r="3.2" fill="${url('gold')}" stroke="#6b4512" stroke-width=".5"/>`,
      `<circle cx="${n(x)}" cy="${n(y)}" r="2.3" fill="${url('sapphire')}"/>`,
      `<circle cx="${n(x - 0.7)}" cy="${n(y - 0.8)}" r=".6" fill="#ffffff" opacity=".8"/>`);
  }
  // (the ruby at its heart in a gold collet, gold beads round it)
  for (let k = 0; k < 14; k++) {
    const [x, y] = at(cx, cy, 8.6, (k / 14) * Math.PI * 2);
    parts.push(`<circle cx="${n(x)}" cy="${n(y)}" r=".9" fill="#fff0c0" stroke="#8a5f22" stroke-width=".3"/>`);
  }
  parts.push(`<circle cx="${cx}" cy="${cy}" r="6.8" fill="${url('gold')}" stroke="#6b4512" stroke-width=".6"/>`,
    `<circle cx="${cx}" cy="${cy}" r="5.2" fill="${url('ruby')}"/>`,
    `<path d="M${cx - 5.2} ${cy} L${cx} ${cy - 5.2} L${cx + 5.2} ${cy} L${cx} ${cy + 5.2} Z" fill="none" stroke="#ff8a94" stroke-width=".4" opacity=".6"/>`,
    `<ellipse cx="${cx - 1.8}" cy="${cy - 2}" rx="1.6" ry="1.2" fill="#ffe6e8" opacity=".8"/>`);
  return `<svg class="${cls}" viewBox="0 0 200 120" aria-hidden="true"><defs>${defs.join('')}</defs>${parts.join('')}</svg>`;
}
