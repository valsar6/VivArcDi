const MAX_ROUNDS = 20;

type Mutation = { type: 'childList' } | { type: 'attributes'; attributeName: string };

interface Watch {
  target: FakeNode;
  options: MutationObserverInit;
}

export class FakeNode {
  public name: string;
  public parent: FakeNode | null = null;
  public children: FakeNode[] = [];
  public clientHeight = 0;
  public reads = 0;
  public properties = new Map<string, string>();
  public style = {
    getPropertyValue: (name: string): string => this.properties.get(name) ?? '',
    setProperty: (name: string, value: string): void => {
      this.properties.set(name, value);
      this.#browser.mutate(this, { type: 'attributes', attributeName: 'style' });
    },
    removeProperty: (name: string): void => {
      this.properties.delete(name);
      this.#browser.mutate(this, { type: 'attributes', attributeName: 'style' });
    },
  };

  #browser: FakeBrowser;
  #scrollHeight = 0;

  constructor(name: string, browser: FakeBrowser) {
    this.name = name;
    this.#browser = browser;
  }

  public get scrollHeight(): number {
    this.reads += 1;
    return this.#scrollHeight;
  }

  public set scrollHeight(value: number) {
    this.#scrollHeight = value;
  }

  public contains(other: FakeNode | null): boolean {
    return other === this || (other !== null && this.contains(other.parent));
  }

  public querySelector(selector: string): FakeNode | null {
    for (const child of this.children) {
      const found = child.name === selector ? child : child.querySelector(selector);
      if (found !== null) {
        return found;
      }
    }
    return null;
  }

  public append(child: FakeNode): void {
    child.parent = this;
    this.children.push(child);
    this.#browser.mutate(this, { type: 'childList' });
  }

  public replaceWith(node: FakeNode): void {
    const parent = this.parent;
    if (parent !== null) {
      node.parent = parent;
      parent.children[parent.children.indexOf(this)] = node;
      this.parent = null;
      this.#browser.mutate(parent, { type: 'childList' });
    }
  }

  public remove(): void {
    const parent = this.parent;
    if (parent !== null) {
      parent.children = parent.children.filter((child) => child !== this);
      this.parent = null;
      this.#browser.mutate(parent, { type: 'childList' });
    }
  }

  public setAttribute(name: string): void {
    this.#browser.mutate(this, { type: 'attributes', attributeName: name });
  }
}

export class FakeBrowser {
  public document: FakeNode;
  #watches = new Map<object, { callback: () => void; list: Watch[] }>();
  #sizes = new Map<object, { callback: () => void; targets: FakeNode[] }>();
  #queued = new Set<() => void>();
  #frames = new Map<number, () => void>();
  #nextFrame = 0;

  constructor() {
    this.document = new FakeNode('document', this);
  }

  public node(name: string, parent: FakeNode): FakeNode {
    const node = new FakeNode(name, this);
    node.parent = parent;
    parent.children.push(node);
    return node;
  }

  public globals(): Record<string, unknown> {
    const watches = this.#watches;
    const sizes = this.#sizes;
    return {
      MutationObserver: class {
        constructor(callback: () => void) {
          watches.set(this, { callback, list: [] });
        }

        public observe(target: FakeNode, options: MutationObserverInit): void {
          watches.get(this)?.list.push({ target, options });
        }

        public disconnect(): void {
          watches.delete(this);
        }
      },
      ResizeObserver: class {
        constructor(callback: () => void) {
          sizes.set(this, { callback, targets: [] });
        }

        public observe(target: FakeNode): void {
          sizes.get(this)?.targets.push(target);
        }

        public unobserve(target: FakeNode): void {
          const entry = sizes.get(this);
          if (entry) {
            entry.targets = entry.targets.filter((candidate) => candidate !== target);
          }
        }

        public disconnect(): void {
          sizes.delete(this);
        }
      },
      requestAnimationFrame: (run: () => void): number => {
        this.#nextFrame += 1;
        this.#frames.set(this.#nextFrame, run);
        return this.#nextFrame;
      },
      cancelAnimationFrame: (handle: number): void => void this.#frames.delete(handle),
    };
  }

  public mutate(target: FakeNode, mutation: Mutation): void {
    this.#watches.forEach(({ callback, list }) => {
      if (list.some((watch) => FakeBrowser.#sees(watch, target, mutation))) {
        this.#queued.add(callback);
      }
    });
  }

  public resize(target: FakeNode, clientHeight: number): void {
    target.clientHeight = clientHeight;
    this.#sizes.forEach(({ callback, targets }) => {
      if (targets.includes(target)) {
        this.#queued.add(callback);
      }
    });
  }

  public settle(): void {
    for (let round = 0; this.#queued.size > 0 || this.#frames.size > 0; round += 1) {
      if (round === MAX_ROUNDS) {
        throw new Error(`the page did not settle within ${MAX_ROUNDS} frames`);
      }
      const queued = [...this.#queued];
      this.#queued.clear();
      queued.forEach((callback) => callback());
      const frames = [...this.#frames.values()];
      this.#frames.clear();
      frames.forEach((run) => run());
    }
  }

  static #sees({ target, options }: Watch, node: FakeNode, mutation: Mutation): boolean {
    const inside = target === node || (options.subtree === true && target.contains(node));
    if (!inside) {
      return false;
    }
    if (mutation.type === 'childList') {
      return options.childList === true;
    }
    const filter = options.attributeFilter;
    return (options.attributes === true || filter !== undefined) && (filter === undefined || filter.includes(mutation.attributeName));
  }
}
