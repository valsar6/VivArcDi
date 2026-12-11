interface MarkupNode {
  readonly tag: string;
  readonly attributes: ReadonlyMap<string, string>;
  readonly children: MarkupNode[];
  readonly parent: MarkupNode | null;
}

type Test = (node: MarkupNode) => boolean;

const TAG = /<(\/?)([a-z][\w-]*)([^>]*)>/g;
const ATTRIBUTE = /([a-z][\w-]*)(?:="([^"]*)")?/g;
const SIMPLE = /^(?:([a-z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:(\^?=)"([^"]*)")?\]|:has\(>\s*)/;

/**
 * A tree of elements read from a small HTML string, with a querySelector that knows the part of CSS
 * the selector catalogs use for popups: tags, ids, classes, `[name]`, `[name="v"]`, `[name^="v"]`,
 * the child combinator `>` and `:has(> ...)`.
 */
export class Markup {
  private constructor(private readonly root: MarkupNode) {}

  /**
   * @param html Elements with quoted attributes and explicit closing tags.
   * @returns The tree under a document root.
   */
  public static parse(html: string): Markup {
    const root: MarkupNode = { tag: '#document', attributes: new Map(), children: [], parent: null };
    let current = root;
    for (const [, closing, tag = '', rest = ''] of html.matchAll(TAG)) {
      if (closing === '/') {
        current = current.parent ?? root;
        continue;
      }
      const attributes = new Map([...rest.matchAll(ATTRIBUTE)].map(([, name = '', value = '']) => [name, value]));
      const node: MarkupNode = { tag, attributes, children: [], parent: current };
      current.children.push(node);
      current = node;
    }
    return new Markup(root);
  }

  /**
   * @param selector Compound selectors joined by `>`.
   * @returns The tag and classes of every element the selector matches, in document order.
   */
  public matches(selector: string): string[] {
    const test = chain(selector.trim());
    return descendants(this.root).filter(test).map((node) => [node.tag, ...classes(node)].join('.'));
  }
}

function descendants(node: MarkupNode): MarkupNode[] {
  return node.children.flatMap((child) => [child, ...descendants(child)]);
}

function classes(node: MarkupNode): string[] {
  return (node.attributes.get('class') ?? '').split(/\s+/).filter(Boolean);
}

function chain(selector: string): Test {
  const parts = splitChildren(selector);
  return parts.reduce<Test | null>((parent, part) => {
    const own = compound(part);
    return parent === null ? own : (node): boolean => own(node) && node.parent !== null && parent(node.parent);
  }, null) ?? ((): boolean => false);
}

function splitChildren(selector: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  [...selector].forEach((char, index) => {
    depth += char === '(' ? 1 : char === ')' ? -1 : 0;
    if (char === '>' && depth === 0) {
      parts.push(selector.slice(start, index).trim());
      start = index + 1;
    }
  });
  return [...parts, selector.slice(start).trim()];
}

function compound(text: string): Test {
  const tests: Test[] = [];
  let rest = text;
  while (rest !== '') {
    const found = SIMPLE.exec(rest);
    if (found === null) {
      throw new Error(`Markup cannot read the selector part "${rest}"`);
    }
    const [whole, tag, id, className, name, operator, value = ''] = found;
    if (whole.startsWith(':has(')) {
      const inner = rest.slice(whole.length, rest.lastIndexOf(')'));
      const child = chain(inner);
      tests.push((node) => node.children.some(child));
      rest = rest.slice(rest.lastIndexOf(')') + 1);
      continue;
    }
    tests.push(simple(tag, id, className, name === undefined ? undefined : { name, operator, value }));
    rest = rest.slice(whole.length);
  }
  return (node) => tests.every((test) => test(node));
}

function simple(
  tag: string | undefined,
  id: string | undefined,
  className: string | undefined,
  attribute: { name: string; operator: string | undefined; value: string } | undefined,
): Test {
  if (tag !== undefined) {
    return (node) => node.tag === tag;
  }
  if (id !== undefined) {
    return (node) => node.attributes.get('id') === id;
  }
  if (className !== undefined) {
    return (node) => classes(node).includes(className);
  }
  return (node) => {
    const actual = attribute === undefined ? undefined : node.attributes.get(attribute.name);
    if (actual === undefined || attribute === undefined) {
      return false;
    }
    return attribute.operator === '^=' ? actual.startsWith(attribute.value) : attribute.operator !== '=' || actual === attribute.value;
  };
}
