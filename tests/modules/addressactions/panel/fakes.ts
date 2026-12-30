import type {
  PanelHost,
  PanelSection,
  PanelSectionFactory,
} from '../../../../src/modules/addressactions/panel/SiteControlsPanel.js';
import { FakeDocument, PanelElement, PopupScene } from '../popups/fakes.js';

const ATTRIBUTE = /\[([\w-]+)(?:="([^"]*)")?\]/g;

function matchesCompound(node: PanelNode, compound: string): boolean {
  const tag = /^[a-z][a-z0-9-]*/.exec(compound)?.[0];
  return (
    (tag === undefined || node.tagName === tag) &&
    [...compound.matchAll(ATTRIBUTE)].every(([, name = '', value]) =>
      value === undefined ? node.hasAttribute(name) : node.getAttribute(name) === value,
    )
  );
}

function matches(node: PanelNode, selector: string): boolean {
  const compounds = selector.trim().split(/\s+/);
  const own = compounds.pop() ?? '';
  let ancestor = node.parent as PanelNode | null;
  const found = compounds.reverse().every((compound) => {
    while (ancestor !== null && !matchesCompound(ancestor, compound)) {
      ancestor = ancestor.parent as PanelNode | null;
    }
    const hit = ancestor !== null;
    ancestor = (ancestor?.parent ?? null) as PanelNode | null;
    return hit;
  });
  return matchesCompound(node, own) && found;
}

export interface FiredEvent {
  prevented: boolean;
  stopped: boolean;
}

/** An element of the panel: it takes the focus, bubbles events and answers tag and attribute selectors. */
export class PanelNode extends PanelElement {
  public innerHTML = '';
  public scrollTop = 0;
  public clientTop = 0;
  public clientLeft = 0;
  public clientHeight = 0;
  public clientWidth = 0;
  public focusOptions: FocusOptions | undefined;

  constructor(
    tagName = 'div',
    private readonly owner: PanelDocument | null = null,
  ) {
    super(tagName);
  }

  public get ownerDocument(): PanelDocument | null {
    return this.owner;
  }

  public override focus(options?: FocusOptions): void {
    this.focusOptions = options;
    if (this.owner !== null) this.owner.activeElement = this;
  }

  public blur(): void {
    if (this.owner?.activeElement === this) this.owner.activeElement = null;
  }

  public click(): void {
    this.fire('click');
  }

  public fire(type: string, init: Record<string, unknown> = {}): FiredEvent {
    const fired: FiredEvent = { prevented: false, stopped: false };
    const event = {
      type,
      target: this,
      preventDefault: (): void => void (fired.prevented = true),
      stopPropagation: (): void => void (fired.stopped = true),
      ...init,
    } as unknown as Event;
    this.#bubble(type, event, fired);
    return fired;
  }

  public override querySelectorAll(selector: string): PanelNode[] {
    const nodes = this.descendants() as PanelNode[];
    return nodes.filter((node) => selector.split(',').some((part) => matches(node, part)));
  }

  public override querySelector(selector: string): PanelNode | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  #bubble(type: string, event: Event, fired: FiredEvent): void {
    this.listeners.get(type)?.forEach((listener) => listener(event));
    const parent = this.parent;
    if (!fired.stopped && parent instanceof PanelNode) parent.#bubble(type, event, fired);
  }
}

export class PanelDocument extends FakeDocument {
  public activeElement: PanelNode | null = null;
  public documentElement = { clientWidth: 1000, clientHeight: 800 };

  public override createElement(tagName: string): PanelNode {
    return new PanelNode(tagName, this);
  }

  public key(key: string): FiredEvent {
    const fired: FiredEvent = { prevented: false, stopped: false };
    const event = {
      key,
      isTrusted: true,
      preventDefault: (): void => void (fired.prevented = true),
      stopPropagation: (): void => void (fired.stopped = true),
    } as unknown as Event;
    [...(this.listeners.get('keydown') ?? [])].forEach((listener) => listener(event));
    return fired;
  }

  public handle(): Document {
    return this as unknown as Document;
  }
}

/** The popup scene with a document that tracks the focus and an anchor that is in the page. */
export class PanelScene extends PopupScene {
  public override document = new PanelDocument();
  public override root = new PanelNode('div', this.document);
  public override anchor = new PanelNode('button', this.document);

  constructor() {
    super();
    this.root.append(this.anchor);
  }
}

export function handle(node: PanelNode): HTMLElement {
  return node as unknown as HTMLElement;
}

export function asNode(element: Element | null): PanelNode {
  return element as unknown as PanelNode;
}

export interface SectionControl {
  tag?: string;
  attributes: Record<string, string>;
}

export class FakeSection implements PanelSection {
  public host: PanelHost | null = null;
  public slot: PanelNode | null = null;
  public stops = 0;
  public activated: string[] = [];

  constructor(private readonly draw: (host: PanelHost, slot: PanelNode, section: FakeSection) => void = () => {}) {}

  public readonly factory: PanelSectionFactory = (host) => {
    this.host = host;
    return this;
  };

  public start(slot: HTMLElement): void {
    this.slot = asNode(slot);
    if (this.host !== null) this.draw(this.host, this.slot, this);
  }

  public stop(): void {
    this.stops += 1;
  }
}
