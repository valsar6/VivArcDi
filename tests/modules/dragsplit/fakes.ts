type Listener = (event: Event) => void;

export class FakeNode {
  public children: FakeNode[] = [];
  public parent: FakeNode | null = null;
  public attributes = new Map<string, string>();
  public properties = new Map<string, string>();
  public listeners = new Map<string, Set<Listener>>();
  public attributeWrites = 0;
  public rectangle = { left: 0, top: 0, width: 0, height: 0 };
  public style = {
    setProperty: (name: string, value: string): Map<string, string> => this.properties.set(name, value),
  };

  public append(...nodes: FakeNode[]): void {
    nodes.forEach((node) => {
      node.parent = this;
      this.children.push(node);
    });
  }

  public remove(): void {
    if (this.parent) {
      this.parent.children = this.parent.children.filter((child) => child !== this);
      this.parent = null;
    }
  }

  public setAttribute(name: string, value: string): void {
    this.attributeWrites += 1;
    this.attributes.set(name, value);
  }

  public removeAttribute(name: string): void {
    this.attributeWrites += 1;
    this.attributes.delete(name);
  }

  public toggleAttribute(name: string, force: boolean): void {
    this.attributeWrites += 1;
    if (force) {
      this.attributes.set(name, '');
    } else {
      this.attributes.delete(name);
    }
  }

  public getBoundingClientRect(): FakeNode['rectangle'] {
    return { ...this.rectangle };
  }

  public addEventListener(type: string, listener: Listener): void {
    const set = this.listeners.get(type) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(type, set);
  }

  public removeEventListener(type: string, listener: Listener): void {
    this.listeners.get(type)?.delete(listener);
  }

  public listenerCount(): number {
    return [...this.listeners.values()].reduce((sum, set) => sum + set.size, 0);
  }

  public dispatch(type: string, init: Record<string, unknown> = {}): void {
    [...(this.listeners.get(type) ?? [])].forEach((listener) => listener(init as unknown as Event));
  }
}

export class FakeDocument extends FakeNode {
  public createElement(): FakeNode {
    return new FakeNode();
  }
}

export class ManualFrames {
  public queue: Array<() => void> = [];
  public timing = {
    schedule: (run: () => void): number => this.queue.push(run),
    cancel: (handle: unknown): void => {
      this.queue[(handle as number) - 1] = (): void => undefined;
    },
  };

  public flush(): void {
    const queue = this.queue;
    this.queue = [];
    queue.forEach((run) => run());
  }
}
