export interface PopupFacts {
  present: boolean;
  width: number;
  height: number;
  hiddenBy: string | null;
  centre: { x: number; y: number };
  window: { width: number; height: number };
  hit: string | null;
  hitInside: boolean;
}

/**
 * @param css Selector of the popup.
 * @returns An expression that reads, in the page, what {@link classifyHidden} needs to tell why a popup cannot be seen.
 */
export function popupFactsSource(css: string): string {
  return `(() => {
    const popup = document.querySelector(${JSON.stringify(css)});
    const view = { width: innerWidth, height: innerHeight };
    if (!popup) return { present: false, width: 0, height: 0, hiddenBy: null, centre: { x: 0, y: 0 }, window: view, hit: null, hitInside: false };
    const box = popup.getBoundingClientRect();
    let hiddenBy = null;
    for (let node = popup; node && node !== document.body && !hiddenBy; node = node.parentElement) {
      const style = getComputedStyle(node);
      const own = node === popup;
      if ((own && style.visibility === 'hidden') || Number(style.opacity) === 0 || style.display === 'none') {
        hiddenBy = (node.className || node.tagName) + ' (visibility ' + style.visibility + ', opacity ' + style.opacity + ')';
      }
    }
    const centre = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const hit = document.elementFromPoint(centre.x, centre.y);
    const named = hit ? hit.tagName.toLowerCase() + (hit.id ? '#' + hit.id : '') + [...hit.classList].map((name) => '.' + name).join('') : null;
    return { present: true, width: box.width, height: box.height, hiddenBy, centre, window: view, hit: named, hitInside: Boolean(hit && popup.contains(hit)) };
  })()`;
}

function outsideWindow(facts: PopupFacts): boolean {
  const { x, y } = facts.centre;
  return x < 0 || y < 0 || x >= facts.window.width || y >= facts.window.height;
}

function where(facts: PopupFacts): string {
  const { x, y } = facts.centre;
  return `(${Math.round(x)},${Math.round(y)})`;
}

function windowSize(facts: PopupFacts): string {
  return `${Math.round(facts.window.width)}x${Math.round(facts.window.height)}`;
}

function notSeen(facts: PopupFacts): string | null {
  if (outsideWindow(facts)) {
    return `the centre of the popup ${where(facts)} is outside the window (${windowSize(facts)})`;
  }
  if (facts.hit === null) {
    return `nothing is at the centre of the popup ${where(facts)} inside the window (${windowSize(facts)})`;
  }
  return facts.hitInside ? null : `the centre of the popup ${where(facts)} is covered by ${facts.hit}, so a clip or another element hides it`;
}

/**
 * Tells the first reason a popup cannot be seen: absent, without size, hidden by an ancestor, centred outside
 * the window, nothing at its centre, or its centre covered by another element.
 *
 * @param facts What the page says about the popup.
 * @returns Why it cannot be seen, or null when it can.
 */
export function classifyHidden(facts: PopupFacts): string | null {
  if (!facts.present) {
    return 'the popup is not in the DOM';
  }
  if (facts.width < 1 || facts.height < 1) {
    return `the popup has no size: ${Math.round(facts.width)}x${Math.round(facts.height)}`;
  }
  return facts.hiddenBy ? `the popup is hidden by ${facts.hiddenBy}` : notSeen(facts);
}
