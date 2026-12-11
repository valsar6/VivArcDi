import { FrameTask } from "../support/FrameTask.js";
import { AnchorHost } from "./AnchorHost.js";
import { TabBarPosition } from "./TabBarPosition.js";
import { ANCHOR_ATTRIBUTE } from "./AnchorHost.js";
const TOP_PLACE = "top";
const LIST_PLACE = "list";
const watchTree = (target, onChange) => {
  const observer = new MutationObserver(onChange);
  observer.observe(target, { childList: true, subtree: true });
  return () => observer.disconnect();
};
const watchClass = (target, onChange) => {
  const observer = new MutationObserver(onChange);
  observer.observe(target, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
};
class TabBarAnchor {
  static #instances = /* @__PURE__ */ new WeakMap();
  #document;
  #selector;
  #position;
  #watch;
  #watchBar;
  #task;
  #entries = [];
  #hosts;
  #unwatch = null;
  #unwatchBar = null;
  /**
   * The place above Vivaldi's tab list where VivArcDi draws its own sections. It is a sibling of
   * the tab list, never inside it, because Vivaldi rebuilds the list and would move anything
   * drawn there. Use `of`, so that the modules share one host.
   *
   * @param document The browser window document.
   * @param selector Selector of the tab list's container, the element the host is put before.
   * @param browserSelector Selector of the browser element, whose classes tell where the tab bar is.
   *   The host exists only while the bar is on the left or on the right.
   * @param options Replaceable in tests. `watch` reports added and removed nodes anywhere in the
   *   document, because a change of layout makes Vivaldi build a new container for the tab list and a
   *   watcher on the old one would never fire again. `watchBar` reports a change of the class of the
   *   browser element, which is how a move of the bar shows. `timing` schedules the repairs.
   */
  constructor(document, selector, browserSelector, options = {}) {
    this.#document = document;
    this.#selector = selector;
    this.#position = new TabBarPosition(document, browserSelector);
    this.#watch = options.watch ?? watchTree;
    this.#watchBar = options.watchBar ?? watchClass;
    this.#task = new FrameTask(() => this.#sync(), options.timing);
    this.#hosts = { top: new AnchorHost(document, TOP_PLACE), list: new AnchorHost(document, "") };
  }
  /**
   * @param document The browser window document.
   * @param selector Selector of the tab list's container.
   * @param browserSelector Selector of the browser element.
   * @returns The anchor shared by every module of that document.
   */
  static of(document, selector, browserSelector) {
    const existing = TabBarAnchor.#instances.get(document);
    if (existing !== void 0) {
      return existing;
    }
    const anchor = new TabBarAnchor(document, selector, browserSelector);
    TabBarAnchor.#instances.set(document, anchor);
    return anchor;
  }
  /**
   * Puts an element in a host, after those with a smaller order. The `list` host sits right above the
   * tab list; the `top` host sits right above the `list` host and holds what stays at the top of the
   * sidebar.
   *
   * @param element The element to show.
   * @param order Its place among the sections: the Favorites grid is 10, the space header 15, the folders 20.
   * @param place The host that takes it: `list` by default, `TOP_PLACE` for the Favorites.
   * @returns A function that removes the element again.
   * @throws {Error} When the tab list is not found.
   */
  add(element, order, place = LIST_PLACE) {
    const entry = { element, order, place };
    this.#entries = [...this.#entries, entry].sort((a, b) => a.order - b.order);
    try {
      this.#sync(true);
    } catch (error) {
      this.#entries = this.#entries.filter((candidate) => candidate !== entry);
      throw error;
    }
    return () => {
      element.remove();
      this.#entries = this.#entries.filter((candidate) => candidate !== entry);
      if (this.#entries.length === 0) {
        this.#dispose();
      } else if (this.#elementsAt(place).length === 0) {
        this.#hosts[place].remove();
      }
    };
  }
  #sync(strict = false) {
    if (this.#entries.length === 0) {
      return;
    }
    if (!this.#position.vertical) {
      this.#watchDocument();
      this.#withdraw();
      return;
    }
    const list = this.#document.querySelector(this.#selector);
    if (list?.parentElement == null) {
      if (strict) {
        throw new Error(`Element not found: ${this.#selector}`);
      }
      return;
    }
    this.#show(TOP_PLACE, this.#show(LIST_PLACE, list));
    this.#watchDocument();
  }
  #show(place, next) {
    const elements = this.#elementsAt(place);
    if (elements.length === 0) {
      this.#hosts[place].remove();
      return next;
    }
    return this.#hosts[place].show(elements, next);
  }
  #elementsAt(place) {
    return this.#entries.filter((entry) => entry.place === place).map(({ element }) => element);
  }
  #withdraw() {
    this.#removeHosts();
    this.#entries.forEach(({ element }) => element.remove());
  }
  #removeHosts() {
    this.#hosts.top.remove();
    this.#hosts.list.remove();
  }
  #watchDocument() {
    this.#unwatch ??= this.#watch(this.#document, () => this.#task.request());
    const browser = this.#position.browser;
    if (this.#unwatchBar === null && browser !== null) {
      this.#unwatchBar = this.#watchBar(browser, () => this.#task.request());
    }
  }
  #dispose() {
    this.#task.cancel();
    this.#unwatch?.();
    this.#unwatch = null;
    this.#unwatchBar?.();
    this.#unwatchBar = null;
    this.#removeHosts();
  }
}
export {
  ANCHOR_ATTRIBUTE,
  TOP_PLACE,
  TabBarAnchor
};
