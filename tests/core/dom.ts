export const BROWSER_SELECTOR = '#browser';

type Listener = (event: Event) => void;

export class DomNode {
  public tagName: string;
  public className = '';
  public textContent = '';
  public parentElement: DomNode | null = null;
  public children: DomNode[] = [];
  public attributes = new Map<string, string>();
  public properties = new Map<string, string>();
  public listeners = new Map<string, Listener[]>();
  public style = {
    setProperty: (name: string, value: string): Map<string, string> => this.properties.set(name, value),
    removeProperty: (name: string): boolean => this.properties.delete(name),
  };
  public ownerDocument: DomDocument;
  public offsetHeight = 0;
  public focused = false;
  public focusOptions: FocusOptions | undefined;
  public value = '';
  public rect = { left: 0, right: 0, top: 0, bottom: 0 };
  public selected = false;
  public scrolled: unknown[] = [];
  public caret: number | null = null;

  constructor(tagName: string, ownerDocument: DomDocument) {
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = ownerDocument;
  }

  public classList = { contains: (name: string): boolean => this.className.split(' ').includes(name) };

  public get nextElementSibling(): DomNode | null {
    const siblings = this.parentElement?.children ?? [];
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }

  public get previousElementSibling(): DomNode | null {
    const siblings = this.parentElement?.children ?? [];
    return siblings[siblings.indexOf(this) - 1] ?? null;
  }

  public get isConnected(): boolean {
    return this.parentElement !== null;
  }

  public append(...nodes: DomNode[]): void {
    nodes.forEach((node) => {
      node.remove();
      node.parentElement = this;
      this.children.push(node);
    });
  }

  public replaceChildren(...nodes: DomNode[]): void {
    this.children.forEach((child) => (child.parentElement = null));
    this.children = [];
    this.append(...nodes);
  }

  public before(node: DomNode): void {
    node.remove();
    const parent = this.parentElement;
    if (parent !== null) {
      node.parentElement = parent;
      parent.children.splice(parent.children.indexOf(this), 0, node);
    }
  }

  public replaceWith(node: DomNode): void {
    this.before(node);
    this.remove();
  }

  public remove(): void {
    if (this.parentElement !== null) {
      this.parentElement.children = this.parentElement.children.filter((child) => child !== this);
      this.parentElement = null;
    }
  }

  public setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  public removeAttribute(name: string): void {
    this.attributes.delete(name);
  }

  public getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  public hasAttribute(name: string): boolean {
    return this.attributes.has(name);
  }

  public toggleAttribute(name: string, force: boolean): boolean {
    if (force) {
      this.attributes.set(name, '');
    } else {
      this.attributes.delete(name);
    }
    return force;
  }

  public closest(selector: string): DomNode | null {
    const names = selector.split(',').map((part) => part.trim().slice(1, -1));
    if (names.some((name) => this.hasAttribute(name))) {
      return this;
    }
    return this.parentElement?.closest(selector) ?? null;
  }

  public addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  public removeEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter((candidate) => candidate !== listener));
  }

  public click(): void {
    this.bubble({ type: 'click', target: this, detail: 1 } as unknown as Event);
  }

  public focus(options?: FocusOptions): void {
    this.focused = true;
    this.focusOptions = options;
  }

  public getBoundingClientRect(): { left: number; right: number; top: number; bottom: number; height: number } {
    return { ...this.rect, height: this.rect.bottom - this.rect.top };
  }

  public scrollIntoView(options?: unknown): void {
    this.scrolled.push(options);
  }

  public select(): void {
    this.selected = true;
  }

  public setSelectionRange(start: number): void {
    this.caret = start;
  }

  public querySelector(): DomNode | null {
    return null;
  }

  public bubble(event: Event): void {
    this.listeners.get(event.type)?.forEach((listener) => listener(event));
    this.parentElement?.bubble(event);
  }

  public descendants(): DomNode[] {
    return this.children.flatMap((child) => [child, ...child.descendants()]);
  }
}

export class DomDocument {
  public list = new DomNode('div', this);
  public parent = new DomNode('div', this);
  public defaultView: {
    localStorage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
    innerWidth?: number;
    innerHeight?: number;
    navigator?: { language: string };
    getComputedStyle?: (element: DomNode) => { getPropertyValue: (name: string) => string };
  } | null = null;
  public listeners = new Map<string, Array<(event: Event) => void>>();

  constructor() {
    this.parent.append(this.list);
  }

  public addEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  public dispatchEvent(event: Event): boolean {
    this.emit(event.type, event as unknown as Record<string, unknown>);
    return true;
  }

  public removeEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter((candidate) => candidate !== listener));
  }

  public emit(type: string, event: Record<string, unknown>): void {
    const full = { type, buttons: 0, ...event } as unknown as Event;
    this.listeners.get(type)?.forEach((listener) => listener(full));
  }

  public created: DomNode[] = [];

  public createElement(tagName: string): DomNode {
    const node = new DomNode(tagName, this);
    this.created.push(node);
    return node;
  }

  public createdPanel(): DomNode | undefined {
    return this.created.findLast((node) => node.hasAttribute('data-vivarcdi-preview') && node.parentElement !== null);
  }

  public browserElement: DomNode | null = this.verticalBar();

  private verticalBar(): DomNode {
    const bar = new DomNode('div', this);
    bar.className = 'tabs-left';
    return bar;
  }

  public querySelector(selector?: string): DomNode | null {
    if (selector === BROWSER_SELECTOR) {
      return this.browserElement;
    }
    return this.list.parentElement === null ? null : this.list;
  }
}

export const asDocument = (document: DomDocument): Document => document as unknown as Document;
export const asElement = (node: DomNode): HTMLElement => node as unknown as HTMLElement;
