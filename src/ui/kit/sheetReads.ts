// What a sheet reads of its tree's own element and of the page's attributes, so a write that no rule reads follows
// nothing again (`sheet.ts`, `sheetDirty.ts`):
// - A switch: a class of the tree's own element a rule reads by `under`, not in its selector. A class in a selector
//   is part of the key every element under it is matched by, so toggling it follows them all again, whichever few a
//   rule under it matches: `#menu.stowed .panel` had the lobby's 92 nodes followed as the bag opened and shut, for
//   three panels' fade. Under a switch, the tree keeps which nodes a rule under it matched and follows those alone.
// - The attributes its selectors name: a write to an attribute that says something to a screen reader or the
//   browser alone (`aria-*`, `title`) and that no selector of the sheet names changes nothing drawn.
import type { Node } from './sheetNode';
import type { Rule, Sheet } from './sheetRules';

/** Accessibility, browser tips and CSS-only flags. Only selectors explicitly naming them need updates. */
const UNDRAWN = /^(aria-|title$|data-kit-(modal|screen|charging|resizing)$)/;
/** an attribute named in a selector (`[aria-pressed="true"]`) */
const NAMED = /\[\s*([\w-]+)/g;

/** The attributes `sheet`'s selectors name. */
export function attributesNamed(sheet: Sheet): Set<string> {
  const named = new Set<string>();
  for (const rule of sheet) for (const match of rule.at.matchAll(NAMED)) named.add(match[1]);
  return named;
}

/** Whether a write to `attribute` can change nothing a sheet naming `named` draws. */
export function undrawn(attribute: string, named: ReadonlySet<string>): boolean {
  return UNDRAWN.test(attribute) && !named.has(attribute);
}

/** The classes of an element, as a set. */
const classesOf = (element: Element): Set<string> => new Set(element.classList);

/** A tree's switches: the classes of its own element its rules read by `under`, and the nodes under each. */
export class Switches {
  /** the nodes a rule under each switch matched */
  private readonly nodes = new Map<string, Set<Node>>();
  /** the rules made for a rule under a switch, so one handed back (`SheetTree.plant`) isn't made again */
  private readonly made = new WeakSet<Rule>();
  /** the switches each list of matched rules reads (the lists are shared by the elements of one key) */
  private readonly readBy = new WeakMap<Rule[], string[]>();
  /** the element's classes as last read */
  private classes: Set<string>;
  /** the tree's own element (a field of its own, not a parameter property: Node's tests read this file as it is) */
  private readonly element: Element;

  constructor(element: Element) {
    this.element = element;
    this.classes = classesOf(element);
  }

  /** `sheet` with each rule under a switch applying only while the element has its class. */
  compiled(sheet: Sheet): Sheet {
    return sheet.map((rule) => {
      const under = rule.under;
      if (!under || this.made.has(rule)) return rule;
      if (!this.nodes.has(under)) this.nodes.set(under, new Set());
      const when = rule.when;
      const made: Rule = { ...rule, when: () => this.element.classList.contains(under) && (!when || when()) };
      this.made.add(made);
      return made;
    });
  }

  /** `node` matched `rules`: kept under each switch one of them reads. */
  matched(node: Node, rules: Rule[]): void {
    if (!this.nodes.size) return;
    let read = this.readBy.get(rules);
    if (!read) {
      read = rules.flatMap((rule) => (rule.under ? [rule.under] : []));
      this.readBy.set(rules, read);
    }
    for (const under of read) this.nodes.get(under)!.add(node);
  }

  /**
   * The element's classes read again: the nodes under the switches toggled since they were last read, or null where
   * a class that isn't a switch changed too (a selector may read it: the tree follows whole). A node no longer
   * `inTree` is forgotten.
   */
  toggled(inTree: (node: Node) => boolean): Node[] | null {
    const before = this.classes;
    const now = classesOf(this.element);
    this.classes = now;
    const changed = [...now].filter((name) => !before.has(name));
    changed.push(...[...before].filter((name) => !now.has(name)));
    if (changed.some((name) => !this.nodes.has(name))) return null;
    const under: Node[] = [];
    for (const name of changed) {
      const nodes = this.nodes.get(name)!;
      for (const node of nodes) {
        if (inTree(node)) under.push(node);
        else nodes.delete(node);
      }
    }
    return under;
  }
}
