// Markup written into an element that shows some already, in place: what's the same is left untouched, so the kit's
// panels for it are kept (`kit/sheet.ts` makes the panel of every new element afresh). The tooltip's cards (from item
// to item), and the controls' keyboard and mouse as the hero's skills change (`renderControlsHelp` in `menus.ts`).

/** what markup is read into, before it's laid over what shows */
let template: HTMLTemplateElement | null = null;
const SVG_NS = 'http://www.w3.org/2000/svg';

/** `html` written into `target`, only what differs from what it holds changed: some 55 panels of a tooltip were taken
 *  away and made again at every item hovered, and 299 of the closed pause menu's as a weapon came off. */
export function morphInto(target: ParentNode, html: string): void {
  template ??= document.createElement('template');
  template.innerHTML = html;
  morphChildren(target, template.content);
}

/** Morphs `target`'s attributes and children in place to match `desired`, keeping existing DOM elements (and their
 *  Bulwark `Panel`s, wrapped widths, and pooled atlas slots) alive across item-to-item hover switches. Identical
 *  subtrees (such as the "Currently equipped" card when comparing items of the same slot) are skipped untouched. */
function morphChildren(target: ParentNode, desired: ParentNode): void {
  const cur = target.childNodes;
  let i = 0;
  while (desired.firstChild) {
    const next = desired.firstChild;
    const prev = cur[i];
    if (!prev) {
      target.appendChild(next);
      i++;
      continue;
    }
    if (prev.nodeType === Node.TEXT_NODE && next.nodeType === Node.TEXT_NODE) {
      if (prev.nodeValue !== next.nodeValue) prev.nodeValue = next.nodeValue;
      next.remove();
      i++;
      continue;
    }
    if (prev.nodeType === Node.ELEMENT_NODE && next.nodeType === Node.ELEMENT_NODE) {
      const a = prev as Element, b = next as Element;
      if (a.tagName === b.tagName && a.namespaceURI === b.namespaceURI) {
        if (a.isEqualNode(b)) {
          b.remove();
          i++;
          continue;
        }
        // (SVGs are cached by element identity in `svgArt.ts`: replace when content differs rather than mutating)
        // Keep comparisons and keyed item cards separate. A text-only label also needs a
        // fresh panel when it replaces a container. Otherwise the kit
        // keeps drawing the old child panels (a trophy's lines above a curio's name).
        const sameLayout = a.classList.contains('tt-cards') === b.classList.contains('tt-cards')
          && !!a.firstElementChild === !!b.firstElementChild
          && a.hasAttribute('data-kit-keyed') === b.hasAttribute('data-kit-keyed');
        if (sameLayout && a.namespaceURI !== SVG_NS) {
          syncAttributes(a, b);
          morphChildren(a, b);
          b.remove();
          i++;
          continue;
        }
      }
    }
    target.replaceChild(next, prev);
    i++;
  }
  while (cur.length > i) cur[cur.length - 1].remove();
}

function syncAttributes(a: Element, b: Element): void {
  const aAttrs = a.attributes;
  for (let i = aAttrs.length - 1; i >= 0; i--) {
    const name = aAttrs[i].name;
    if (!b.hasAttribute(name)) a.removeAttribute(name);
  }
  const bAttrs = b.attributes;
  for (let i = 0; i < bAttrs.length; i++) {
    const { name, value } = bAttrs[i];
    if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  }
}
