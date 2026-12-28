import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GROUP, TAB_BAR_FIELD, TRANSLATE_BUTTON, navigate, withAddressInTabBar } from './addressActions.js';
import { INFO, PANEL, closePanel, gridHits, openPanel } from './addressEdit.js';
import { ANY_POPUP, BOOKMARK_PAGE, FOCUS_POPUP, HAS_BOOKMARK_POPUP, PLACEMENTS, closePopup, floatReason, hiddenReason, inPlacement, movedRects, openBookmark, reachesPage, rectOf, scrollColumn, scrollDiffers, scrollState, settle, sidebarRects, waitStill, withLongList } from './addressPopups.js';
import { settledStripReading, stripDiffers, stripReading } from './stripReading.js';
import { dragBarTo, keepingBarWidth } from './compactBar.js';
import { insideProblems, windowSize } from './popupWindows.js';
import { TRANSLATE_POPUP, openTranslatePage, startTranslatePage } from './translatePage.js';
import { BREAKING_WAVE, Toolbars } from './toolbar.js';
import type { ToolbarLists } from './toolbar.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const NARROW_WIDTH = 190;
const POPUP_WAIT_MS = 3000;
const DIALOG_WAIT_MS = 3000;
const MAIN_BAR_FIELD = '.toolbar-mainbar.toolbar-addressbar .UrlBar-AddressField';
const TAB_BOOKMARK = `${TAB_BAR_FIELD} .BookmarkButton`;
const TAB_BOOKMARK_WRAPPER = `${TAB_BOOKMARK} .BookmarkButton-Button`;
const TAB_BOOKMARK_BUTTON = `${TAB_BOOKMARK} .BookmarkButton-Button > button`;
const MARKED_ITEM = '[data-vivarcdi-native-page-button]';
const BUTTON = `${TAB_BAR_FIELD} ${GROUP} ${TRANSLATE_BUTTON}`;
const NAVIGATION_LISTS: ToolbarLists = {
  before: ['WorkspaceButton', 'TabButton', 'FlexibleSpacer', 'Back', 'Forward', 'Reload', 'AddressField', 'Spacer'],
  after: ['NewTab'],
};
const COMPACT_NAVIGATION_LISTS: ToolbarLists = {
  before: ['Spacer', 'Back', 'Forward', 'Reload', 'AddressField'],
  after: BREAKING_WAVE.after,
};
const COMPACT_PLACEMENTS = ['left', 'right', 'compact'] as const;

const READ_RECT = `const readRect = (element) => {
  if (!element) return null;
  const box = element.getBoundingClientRect();
  return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
};`;

const READ_STYLE = `const readStyle = (element, names) => {
  if (!element) return null;
  const style = getComputedStyle(element);
  return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]));
};`;

const CENTER = `const readCenter = (element) => {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};`;

const STYLE_NAMES = `['width', 'min-width', 'max-width', 'height', 'padding', 'margin', 'border', 'box-sizing', 'display', 'visibility', 'position', 'flex', 'gap', 'row-gap', 'column-gap', 'overflow', 'outline', 'box-shadow', 'background-color', 'background-image', 'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style', 'border-top-color', 'border-radius', 'top', 'right', 'bottom', 'left', 'position-anchor', 'position-area', 'transform', 'opacity', 'z-index']`;

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function noteJson(driver: Driver, label: string, source: string): Promise<void> {
  try {
    const text = await driver.evaluate<string | null>(`(() => {
      try {
        const value = (${source});
        return value === null || value === undefined ? null : JSON.stringify(value);
      } catch (error) {
        return JSON.stringify({ error: String(error) });
      }
    })()`);
    driver.note(`${label}: ${text ?? 'missing'}`);
  } catch (error) {
    driver.note(`${label}: unreadable (${messageOf(error)})`);
  }
}

async function safely(driver: Driver, label: string, run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (error) {
    driver.note(`${label}: unavailable (${messageOf(error)})`);
  }
}

function bookmarkSource(): string {
  return `(() => {
    ${READ_RECT}
    ${READ_STYLE}
    const names = ${STYLE_NAMES};
    const read = (element) => (element ? { rect: readRect(element), style: readStyle(element, names) } : null);
    const mark = document.querySelector(${JSON.stringify(TAB_BOOKMARK)});
    const wrapper = document.querySelector(${JSON.stringify(TAB_BOOKMARK_WRAPPER)});
    const button = document.querySelector(${JSON.stringify(TAB_BOOKMARK_BUTTON)});
    const parent = mark ? mark.parentElement : null;
    const mainField = document.querySelector(${JSON.stringify(MAIN_BAR_FIELD)});
    const mainMark = mainField ? mainField.querySelector('.BookmarkButton') : null;
    const mainButton = mainField ? mainField.querySelector('.BookmarkButton-Button button') : null;
    return {
      mark: read(mark),
      wrapper: read(wrapper),
      button: read(button),
      parent: parent ? { tag: parent.tagName, className: String(parent.className), style: readStyle(parent, ['display', 'gap', 'row-gap', 'column-gap', 'width', 'padding', 'margin']) } : null,
      mainField: mainField ? read(mainField) : null,
      mainMark: read(mainMark),
      mainButton: read(mainButton),
    };
  })()`;
}

function panelSource(driver: Driver): string {
  return `(() => {
    ${READ_RECT}
    ${READ_STYLE}
    const panel = document.querySelector(${JSON.stringify(PANEL)});
    if (!panel) return null;
    const toolbar = panel.closest('.toolbar-tabbar-before');
    const rows = [...document.querySelectorAll(${JSON.stringify(driver.selector('nestedButtons'))})];
    const names = ['border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style', 'border-top-color', 'border-bottom-style', 'border-bottom-color', 'outline', 'outline-width', 'outline-style', 'outline-color', 'outline-offset', 'box-shadow', 'background-color', 'background-image', 'width', 'height', 'position', 'top', 'left', 'border-radius', 'overflow'];
    const matchedFor = (element) => {
      const matched = [];
      const collect = (rules) => {
        for (const rule of rules) {
          if (rule.selectorText) {
            try {
              if (!element.matches(rule.selectorText)) continue;
            } catch {
              continue;
            }
            const css = rule.style.cssText;
            if (/border|outline|box-shadow|background/.test(css)) matched.push({ selector: rule.selectorText, css: css.slice(0, 300) });
          } else if (rule.cssRules) {
            collect(rule.cssRules);
          }
        }
      };
      for (const sheet of document.styleSheets) {
        try {
          collect(sheet.cssRules);
        } catch {
          continue;
        }
      }
      return matched.slice(-20);
    };
    return {
      panel: readRect(panel),
      style: readStyle(panel, names),
      matched: matchedFor(panel),
      toolbar: toolbar ? { rect: readRect(toolbar), style: readStyle(toolbar, names), matched: matchedFor(toolbar) } : null,
      rows: rows.map((row) => ({
        rect: readRect(row),
        hasBack: row.querySelector('[data-name="Back"]') !== null,
        hasForward: row.querySelector('[data-name="Forward"]') !== null,
        hasReload: row.querySelector('[data-name="Reload"]') !== null,
      })),
    };
  })()`;
}

function iconsSource(): string {
  return `(() => {
    ${READ_RECT}
    ${READ_STYLE}
    ${CENTER}
    const field = document.querySelector(${JSON.stringify(TAB_BAR_FIELD)});
    const group = document.querySelector(${JSON.stringify(`${TAB_BAR_FIELD} ${GROUP}`)});
    const info = document.querySelector(${JSON.stringify(INFO)});
    const names = ['display', 'visibility', 'position', 'width', 'height', 'gap', 'top', 'right', 'left', 'bottom', 'z-index'];
    const hitAtCenter = (element) => {
      const center = readCenter(element);
      const hit = document.elementFromPoint(center.x, center.y);
      return hit !== null && (hit === element || element.contains(hit));
    };
    const entry = (element) => ({
      id: element.getAttribute('data-vivarcdi-address-action'),
      rect: readRect(element),
      center: readCenter(element),
      hit: hitAtCenter(element),
      style: readStyle(element, names),
    });
    const actions = group ? [...group.querySelectorAll('[data-vivarcdi-address-action]')].map(entry) : [];
    const infoEntry = info ? { id: 'info', rect: readRect(info), center: readCenter(info), hit: hitAtCenter(info), style: readStyle(info, names) } : null;
    const visible = actions.filter((item) => item.style.display !== 'none' && item.rect && item.rect.width > 0).map((item) => ({ id: item.id, x: item.center.x }));
    if (infoEntry && infoEntry.style.display !== 'none' && infoEntry.rect && infoEntry.rect.width > 0) visible.push({ id: 'info', x: infoEntry.center.x });
    visible.sort((first, second) => first.x - second.x);
    const offset = group ? group.offsetParent : null;
    return {
      field: readRect(field),
      fieldStyle: readStyle(field, names),
      group: { rect: readRect(group), style: readStyle(group, names) },
      offsetParent: offset ? { tag: offset.tagName, id: offset.id, className: String(offset.className), rect: readRect(offset), style: readStyle(offset, names) } : null,
      actions,
      info: infoEntry,
      steps: visible.slice(1).map((item, index) => ({ from: visible[index].id, to: item.id, dx: item.x - visible[index].x })),
    };
  })()`;
}

function restingSource(toggleTranslate: boolean): string {
  return `(() => {
    ${READ_RECT}
    ${READ_STYLE}
    const field = document.querySelector(${JSON.stringify(TAB_BAR_FIELD)});
    const group = document.querySelector(${JSON.stringify(`${TAB_BAR_FIELD} ${GROUP}`)});
    const translate = document.querySelector(${JSON.stringify(`${TAB_BAR_FIELD} ${GROUP} ${TRANSLATE_BUTTON}`)});
    const names = ['display', 'visibility', 'position', 'width', 'height', 'gap', 'right', 'top', 'left', 'flex', 'order', 'opacity', 'color', 'background-color'];
    const readState = () => ({
      field: readRect(field),
      group: readRect(group),
      groupStyle: readStyle(group, names),
      translate: translate ? { rect: readRect(translate), style: readStyle(translate, names) } : null,
      buttons: group ? [...group.querySelectorAll('button')].map((button) => ({ id: button.getAttribute('data-vivarcdi-address-action'), rect: readRect(button), display: getComputedStyle(button).display })) : [],
    });
    const tabBar = document.querySelector('#tabs-tabbar-container');
    const withTranslate = readState();
    let withoutTranslate = null;
    if (${toggleTranslate} && translate) {
      translate.style.setProperty('display', 'none', 'important');
      withoutTranslate = readState();
      translate.style.removeProperty('display');
    }
    return {
      tabBar: tabBar ? { className: tabBar.className, rect: readRect(tabBar) } : null,
      withTranslate,
      withoutTranslate,
      fieldWidth: field ? field.getBoundingClientRect().width : null,
    };
  })()`;
}

function nativeItemSource(): string {
  return `(() => {
    ${READ_RECT}
    ${READ_STYLE}
    const item = document.querySelector(${JSON.stringify(MARKED_ITEM)});
    const button = item ? item.querySelector('button') : null;
    const names = ${STYLE_NAMES};
    const offset = item ? item.offsetParent : null;
    const describe = (element) => {
      const style = getComputedStyle(element);
      return { tag: element.tagName, className: String(element.className).slice(0, 90), rect: readRect(element), display: style.display, visibility: style.visibility, position: style.position, overflow: style.overflow, zIndex: style.zIndex, width: style.width, height: style.height };
    };
    const displayRules = (element) => {
      const matched = [];
      const collect = (rules) => {
        for (const rule of rules) {
          if (rule.selectorText) {
            try {
              if (!element.matches(rule.selectorText)) continue;
            } catch {
              continue;
            }
            if (rule.style.display) matched.push({ selector: rule.selectorText.slice(0, 160), display: rule.style.display + (rule.style.getPropertyPriority('display') ? ' !important' : '') });
          } else if (rule.cssRules) {
            collect(rule.cssRules);
          }
        }
      };
      for (const sheet of document.styleSheets) {
        try {
          collect(sheet.cssRules);
        } catch {
          continue;
        }
      }
      return matched.slice(0, 12);
    };
    const ancestors = [];
    const chain = [];
    let node = item ? item.parentElement : null;
    while (node && node !== document.documentElement) {
      ancestors.push(describe(node));
      chain.push(node);
      if (node.matches('.UrlBar-AddressField')) break;
      node = node.parentElement;
    }
    const displayRulesByNode = [{ label: 'item', rules: item ? displayRules(item) : [] }, ...chain.map((element) => ({ label: element.tagName + '.' + String(element.className).split(/\\s+/).slice(0, 2).join('.'), rules: displayRules(element) }))].filter((entry) => entry.rules.length > 0);
    return {
      item: item ? {
        className: String(item.className),
        rect: readRect(item),
        style: readStyle(item, names),
        offsetParent: offset ? { tag: offset.tagName, className: String(offset.className), rect: readRect(offset) } : null,
      } : null,
      button: button ? { rect: readRect(button), style: readStyle(button, names) } : null,
      ancestors,
      displayRules: displayRulesByNode,
      popupPresent: item ? item.querySelector('.button-popup') !== null : false,
    };
  })()`;
}

function longListSource(driver: Driver): string {
  return `(() => {
    ${READ_RECT}
    const popup = document.querySelector(${JSON.stringify(ANY_POPUP)});
    const column = document.querySelector(${JSON.stringify(driver.selector('tabsContainer'))});
    const describe = (element) => {
      if (!element) return null;
      const names = String(element.className || '').split(/\\s+/).filter(Boolean).slice(0, 3);
      return element.tagName.toLowerCase() + (element.id ? '#' + element.id : '') + names.map((name) => '.' + name).join('');
    };
    if (!popup) return { error: 'no popup' };
    const box = popup.getBoundingClientRect();
    const style = getComputedStyle(popup);
    const radii = ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].map((corner) => parseFloat(style['border' + corner + 'Radius']) || 0);
    const inset = Math.ceil(Math.max(...radii)) + 2;
    const steps = 5;
    const misses = [];
    let hits = 0;
    let total = 0;
    for (let row = 0; row < steps; row++) {
      for (let col = 0; col < steps; col++) {
        const x = box.left + inset + ((box.width - 2 * inset) * col) / (steps - 1);
        const y = box.top + inset + ((box.height - 2 * inset) * row) / (steps - 1);
        const hit = document.elementFromPoint(x, y);
        if (hit && hit.closest('[data-vivarcdi-popup-close]')) continue;
        total++;
        if (hit && popup.contains(hit)) {
          hits++;
        } else {
          misses.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, hit: describe(hit), insideColumn: column ? column.contains(hit) : false, stack: document.elementsFromPoint(x, y).slice(0, 5).map(describe) });
        }
      }
    }
    const chain = [];
    let node = popup;
    while (node && node !== document.body && node !== document.documentElement) {
      const nodeStyle = getComputedStyle(node);
      chain.push({ tag: node.tagName, id: node.id, className: String(node.className).slice(0, 90), rect: readRect(node), display: nodeStyle.display, visibility: nodeStyle.visibility, position: nodeStyle.position, zIndex: nodeStyle.zIndex, overflow: nodeStyle.overflow });
      node = node.parentElement;
    }
    const read = (css) => {
      const element = document.querySelector(css);
      if (!element) return null;
      const elementStyle = getComputedStyle(element);
      return { rect: readRect(element), display: elementStyle.display, visibility: elementStyle.visibility, width: elementStyle.width, minWidth: elementStyle.minWidth, maxWidth: elementStyle.maxWidth };
    };
    const bookmark = {
      mark: read(${JSON.stringify(TAB_BOOKMARK)}),
      wrapper: read(${JSON.stringify(TAB_BOOKMARK_WRAPPER)}),
      button: read(${JSON.stringify(TAB_BOOKMARK_BUTTON)}),
    };
    const popups = [...document.querySelectorAll(${JSON.stringify(`${TAB_BAR_FIELD} .button-popup`)})].map((element) => ({
      className: String(element.className).slice(0, 90),
      rect: readRect(element),
      parentClass: element.parentElement ? String(element.parentElement.className).slice(0, 90) : null,
      parentRect: element.parentElement ? readRect(element.parentElement) : null,
    }));
    return {
      popup: readRect(popup),
      popupPosition: style.position,
      popupZIndex: style.zIndex,
      wrapper: popup.parentElement ? readRect(popup.parentElement) : null,
      chain,
      bookmark,
      popups,
      column: column ? { rect: readRect(column), clientWidth: column.clientWidth, offsetWidth: column.offsetWidth, scrollTop: column.scrollTop } : null,
      hits,
      total,
      misses,
    };
  })()`;
}

async function probeBookmarkLongList(driver: Driver): Promise<void> {
  await withLongList(driver, async () => {
    for (const placement of PLACEMENTS.filter((entry) => HAS_BOOKMARK_POPUP[entry])) {
      await inPlacement(driver, placement, async () => {
        let opened = false;
        try {
          await openBookmark(driver);
          opened = true;
          await waitStill(driver, ANY_POPUP);
          await noteJson(driver, `t1 bookmark long list ${placement}`, longListSource(driver));
        } catch (error) {
          driver.note(`t1 bookmark long list ${placement}: unavailable (${messageOf(error)})`);
        } finally {
          if (opened) {
            await closePopup(driver).catch(() => undefined);
            await driver.waitFor(`!document.querySelector(${quoteForJavaScriptSource(ANY_POPUP)})`, POPUP_WAIT_MS).catch(() => undefined);
          }
        }
      });
    }
  });
}

function dialogSource(): string {
  return `(() => {
    ${READ_RECT}
    ${READ_STYLE}
    const popup = document.querySelector(${JSON.stringify(TRANSLATE_POPUP)});
    if (!popup) return null;
    const wrapper = popup.closest('.button-popup') || popup.parentElement;
    const item = document.querySelector(${JSON.stringify(MARKED_ITEM)});
    const names = ['position', 'top', 'right', 'bottom', 'left', 'inset-block-start', 'inset-block-end', 'inset-inline-start', 'inset-inline-end', 'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height', 'margin', 'transform', 'opacity', 'visibility', 'display', 'position-anchor', 'position-area', 'z-index'];
    return {
      popup: { rect: readRect(popup), style: readStyle(popup, names) },
      wrapper: wrapper ? { rect: readRect(wrapper), style: readStyle(wrapper, names), floating: wrapper.hasAttribute('data-vivarcdi-floating'), className: String(wrapper.className) } : null,
      item: item ? { rect: readRect(item), style: readStyle(item, names) } : null,
    };
  })()`;
}

async function closeTranslateDialog(driver: Driver): Promise<void> {
  await closePopup(driver).catch(() => undefined);
  const gone = (): Promise<boolean> => driver.waitFor(`!document.querySelector(${quoteForJavaScriptSource(TRANSLATE_POPUP)})`, DIALOG_WAIT_MS).then(() => true, () => false);
  if (!(await gone())) {
    await driver.click(driver.selector('tabStrip')).catch(() => undefined);
    await gone();
  }
}

async function probeBookmarkPopup(driver: Driver): Promise<void> {
  let opened = false;
  try {
    await openBookmark(driver);
    opened = true;
    await waitStill(driver, ANY_POPUP);
    await noteJson(driver, 't1 bookmark popup', `(() => {
      ${READ_RECT}
      ${READ_STYLE}
      const popup = document.querySelector(${JSON.stringify(ANY_POPUP)});
      if (!popup) return null;
      const wrapper = popup.parentElement;
      const names = ['position', 'top', 'right', 'bottom', 'left', 'width', 'height', 'margin', 'position-anchor', 'position-area', 'visibility', 'opacity', 'display', 'z-index'];
      return {
        popup: { rect: readRect(popup), style: readStyle(popup, names), floating: popup.hasAttribute('data-vivarcdi-floating') },
        wrapper: wrapper ? { rect: readRect(wrapper), style: readStyle(wrapper, names) } : null,
      };
    })()`);
    const grid = await gridHits(driver, ANY_POPUP).catch(() => null);
    driver.note(`t1 bookmark popup grid: ${JSON.stringify(grid)}`);
  } catch (error) {
    driver.note(`t1 bookmark popup: unavailable (${messageOf(error)})`);
  } finally {
    if (opened) {
      await closePopup(driver).catch(() => undefined);
      await driver.waitFor(`!document.querySelector(${quoteForJavaScriptSource(ANY_POPUP)})`, POPUP_WAIT_MS).catch(() => undefined);
    }
  }
}

async function probeBookmark(driver: Driver): Promise<void> {
  await navigate(driver, BOOKMARK_PAGE);
  await driver.waitForElement(TAB_BOOKMARK).catch(() => undefined);
  await noteJson(driver, 't1 bookmark button', bookmarkSource());
  await probeBookmarkPopup(driver);
}

function popupStateSource(): string {
  return `(() => {
    const popup = document.querySelector(${JSON.stringify(ANY_POPUP)});
    const describe = (element) => (element ? element.tagName.toLowerCase() + (element.id ? '#' + element.id : '') + [...element.classList].map((name) => '.' + name).slice(0, 4).join('') : 'none');
    const active = document.activeElement;
    const button = document.querySelector(${JSON.stringify(TAB_BOOKMARK_BUTTON)});
    if (!popup) return { popup: null, active: describe(active), ariaExpanded: button ? button.getAttribute('aria-expanded') : 'no button' };
    const style = getComputedStyle(popup);
    const box = popup.getBoundingClientRect();
    const wrapper = popup.parentElement;
    const wrapperStyle = wrapper ? getComputedStyle(wrapper) : null;
    const mark = document.querySelector(${JSON.stringify(TAB_BOOKMARK)});
    const markStyle = mark ? getComputedStyle(mark) : null;
    const focusables = [...popup.querySelectorAll('input, textarea, select, button, [tabindex]')].map((element) => {
      const elementStyle = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return { tag: element.tagName, type: element.getAttribute('type'), tabindex: element.getAttribute('tabindex'), disabled: element.disabled ?? null, visibility: elementStyle.visibility, display: elementStyle.display, width: rect.width, height: rect.height };
    }).slice(0, 12);
    return {
      popup: { className: String(popup.className), visibility: style.visibility, display: style.display, opacity: style.opacity, pointerEvents: style.pointerEvents, rect: { left: box.left, top: box.top, right: box.right, bottom: box.bottom }, animations: popup.getAnimations().map((animation) => ({ playState: animation.playState, currentTime: animation.currentTime })) },
      wrapper: wrapper ? { className: String(wrapper.className), visibility: wrapperStyle.visibility, display: wrapperStyle.display } : null,
      mark: mark ? { className: String(mark.className), visibility: markStyle.visibility } : null,
      active: describe(active),
      activeInPopup: popup.contains(active),
      focusables,
      ariaExpanded: button ? button.getAttribute('aria-expanded') : 'no button',
    };
  })()`;
}

async function readEvents(driver: Driver): Promise<string> {
  return driver.evaluate<string>(`JSON.stringify(window.__vivarcdiProbeEvents || [])`);
}

async function probeStep(driver: Driver, label: string): Promise<void> {
  await noteJson(driver, `t1 bookmark close ${label}`, popupStateSource());
  driver.note(`t1 bookmark close ${label} events: ${await readEvents(driver)}`);
}

async function probeBookmarkCloseInScenario(driver: Driver): Promise<void> {
  await withLongList(driver, async () => {
    await inPlacement(driver, 'left', async () => {
      await scrollColumn(driver, 30);
      await settle(driver);
      const reference = await settledStripReading(driver);
      const before = await sidebarRects(driver);
      const scrollBefore = await scrollState(driver);
      await openBookmark(driver);
      await settle(driver);
      driver.note(`t1 close scenario hidden: ${await hiddenReason(driver, ANY_POPUP)}`);
      driver.note(`t1 close scenario floating: ${await floatReason(driver)}`);
      const popup = await rectOf(driver, ANY_POPUP);
      const after = await sidebarRects(driver);
      driver.note(`t1 close scenario reachesPage: ${reachesPage(popup, after.column, 'left')}`);
      const problems = [...movedRects(before, after), ...scrollDiffers(scrollBefore, await scrollState(driver)), ...stripDiffers(reference, await stripReading(driver))];
      driver.note(`t1 close scenario problems: ${JSON.stringify(problems)}`);
      await probeStep(driver, 'scenario before close');
      await driver.evaluate(`(() => {
        window.__vivarcdiCloseEvents = [];
        const record = (type) => (event) => {
          const target = event.target;
          window.__vivarcdiCloseEvents.push({
            type,
            target: target ? target.tagName + '.' + String(target.className).split(/\\s+/).slice(0, 3).join('.') : 'none',
            pointerId: event.pointerId ?? null,
            isPrimary: event.isPrimary ?? null,
            clientX: event.clientX ?? null,
            clientY: event.clientY ?? null,
            button: event.button ?? null,
            defaultPrevented: event.defaultPrevented,
          });
        };
        const button = document.querySelector(${JSON.stringify(TAB_BOOKMARK_BUTTON)});
        document.addEventListener('keydown', (event) => record('keydown:' + event.key)(event), true);
        if (button) ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach((type) => button.addEventListener(type, record(type)));
        return button !== null;
      })()`);
      await driver.evaluate(FOCUS_POPUP);
      driver.note(`t1 close scenario after focus state: ${JSON.stringify(await driver.evaluate(popupStateSource()))}`);
      await driver.press('Escape');
      await new Promise((resolve) => setTimeout(resolve, 800));
      await noteJson(driver, 't1 close scenario after press', popupStateSource());
      driver.note(`t1 close scenario after press events: ${await driver.evaluate<string>(`JSON.stringify(window.__vivarcdiCloseEvents || [])`)}`);
      if (await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(ANY_POPUP)}) !== null`)) {
        await driver.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`);
        await new Promise((resolve) => setTimeout(resolve, 800));
        await noteJson(driver, 't1 close scenario after direct keydown', popupStateSource());
        driver.note(`t1 close scenario after direct keydown events: ${await driver.evaluate<string>(`JSON.stringify(window.__vivarcdiCloseEvents || [])`)}`);
      }
      if (await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(ANY_POPUP)}) !== null`)) {
        await driver.evaluate(`(() => { const button = document.querySelector(${JSON.stringify(TAB_BOOKMARK_BUTTON)}); if (button) button.click(); })()`);
        await new Promise((resolve) => setTimeout(resolve, 800));
        await noteJson(driver, 't1 close scenario after click cleanup', popupStateSource());
      }
    });
  });
}

const RECORDER = `(() => {
  window.__vivarcdiProbeEvents = [];
  const record = (type) => (event) => {
    const target = event.target;
    window.__vivarcdiProbeEvents.push({
      type,
      target: target ? target.tagName + '.' + String(target.className).split(/\\s+/).slice(0, 3).join('.') : 'none',
      pointerId: event.pointerId ?? null,
      isPrimary: event.isPrimary ?? null,
      clientX: event.clientX ?? null,
      clientY: event.clientY ?? null,
      button: event.button ?? null,
      defaultPrevented: event.defaultPrevented,
    });
  };
  const button = document.querySelector(${JSON.stringify(TAB_BOOKMARK_BUTTON)});
  document.addEventListener('keydown', (event) => record('keydown:' + event.key)(event), true);
  if (button) ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach((type) => button.addEventListener(type, record(type)));
  return button !== null;
})()`;

const PRODUCT_CLICK = `(() => {
  const button = document.querySelector(${JSON.stringify(TAB_BOOKMARK_BUTTON)});
  if (!button) return 'no button';
  const init = { bubbles: true, composed: true, cancelable: true, button: 0 };
  button.dispatchEvent(new PointerEvent('pointerdown', init));
  button.dispatchEvent(new MouseEvent('mousedown', init));
  button.dispatchEvent(new PointerEvent('pointerup', init));
  button.dispatchEvent(new MouseEvent('mouseup', init));
  button.dispatchEvent(new MouseEvent('click', init));
  return 'sent';
})()`;

const LIVE_CLICK = `(() => {
  const button = document.querySelector(${JSON.stringify(TAB_BOOKMARK_BUTTON)});
  if (!button) return 'no button';
  const box = button.getBoundingClientRect();
  const init = { bubbles: true, cancelable: true, composed: true, button: 0, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
  button.dispatchEvent(new PointerEvent('pointerdown', { ...init, pointerId: 1, isPrimary: true }));
  button.dispatchEvent(new MouseEvent('mousedown', init));
  button.dispatchEvent(new PointerEvent('pointerup', { ...init, pointerId: 1, isPrimary: true }));
  button.dispatchEvent(new MouseEvent('mouseup', init));
  button.dispatchEvent(new MouseEvent('click', init));
  return 'sent';
})()`;

async function bookmarkPresent(driver: Driver): Promise<boolean> {
  return driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(ANY_POPUP)}) !== null`);
}

async function ensureBookmarkClosed(driver: Driver, label: string): Promise<void> {
  for (let attempt = 0; attempt < 3 && (await bookmarkPresent(driver)); attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await driver.evaluate(PRODUCT_CLICK);
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  if (await bookmarkPresent(driver)) {
    driver.note(`t1 matrix ${label} cleanup left the popup open`);
  }
}

async function probeBookmarkCloseMatrix(driver: Driver): Promise<void> {
  await withLongList(driver, async () => {
    await inPlacement(driver, 'left', async () => {
      await scrollColumn(driver, 30);
      await settle(driver);
      await ensureBookmarkClosed(driver, 'start');

      await openBookmark(driver);
      await driver.evaluate(`(() => {
        window.__vivarcdiTrack = [];
        const start = performance.now();
        window.__vivarcdiTrackTimer = setInterval(() => {
          const popup = document.querySelector(${JSON.stringify(ANY_POPUP)});
          const active = document.activeElement;
          window.__vivarcdiTrack.push({
            t: Math.round(performance.now() - start),
            popup: popup ? String(popup.className).replace('button-popup ', '') + ' op=' + Math.round(parseFloat(getComputedStyle(popup).opacity) * 100) : null,
            active: active ? active.tagName + (active.id ? '#' + active.id : '') + '.' + String(active.className || '').split(/\\s+/)[0] : 'none',
          });
        }, 20);
        setTimeout(() => clearInterval(window.__vivarcdiTrackTimer), 800);
      })()`);
      await new Promise((resolve) => setTimeout(resolve, 950));
      const track = await driver.evaluate<Array<{ t: number; popup: string | null; active: string }>>(`window.__vivarcdiTrack`);
      const compressed = track.filter((sample, index) => {
        const previous = track[index - 1];
        return previous === undefined || sample.popup !== previous.popup || sample.active !== previous.active;
      });
      driver.note(`t1 matrix track: ${JSON.stringify(compressed)}`);
      await ensureBookmarkClosed(driver, 'track');

      await openBookmark(driver);
      await driver.evaluate(RECORDER);
      await driver.press('Escape');
      await new Promise((resolve) => setTimeout(resolve, 800));
      await noteJson(driver, 't1 matrix immediate press', popupStateSource());
      driver.note(`t1 matrix immediate press events: ${await readEvents(driver)}`);
      await ensureBookmarkClosed(driver, 'immediate press');

      await openBookmark(driver);
      await driver.evaluate(RECORDER);
      await driver.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`);
      await new Promise((resolve) => setTimeout(resolve, 900));
      await noteJson(driver, 't1 matrix appearing escape', popupStateSource());
      driver.note(`t1 matrix appearing escape events: ${await readEvents(driver)}`);
      await ensureBookmarkClosed(driver, 'appearing escape');

      await openBookmark(driver);
      await new Promise((resolve) => setTimeout(resolve, 500));
      await driver.evaluate(RECORDER);
      await driver.evaluate(FOCUS_POPUP);
      await noteJson(driver, 't1 matrix settled before press', popupStateSource());
      await driver.press('Escape');
      await new Promise((resolve) => setTimeout(resolve, 800));
      await noteJson(driver, 't1 matrix settled press', popupStateSource());
      driver.note(`t1 matrix settled press events: ${await readEvents(driver)}`);
      await ensureBookmarkClosed(driver, 'settled press');

      await openBookmark(driver);
      await new Promise((resolve) => setTimeout(resolve, 500));
      await noteJson(driver, 't1 matrix settled before product click', popupStateSource());
      driver.note(`t1 matrix settled product click: ${await driver.evaluate<string>(PRODUCT_CLICK)}`);
      await new Promise((resolve) => setTimeout(resolve, 700));
      await noteJson(driver, 't1 matrix settled product click state', popupStateSource());
      await ensureBookmarkClosed(driver, 'settled product click');

      await openBookmark(driver);
      await new Promise((resolve) => setTimeout(resolve, 500));
      driver.note(`t1 matrix settled live click: ${await driver.evaluate<string>(LIVE_CLICK)}`);
      await new Promise((resolve) => setTimeout(resolve, 700));
      await noteJson(driver, 't1 matrix settled live click state', popupStateSource());
      await ensureBookmarkClosed(driver, 'settled live click');

      await openBookmark(driver);
      driver.note(`t1 matrix immediate product click: ${await driver.evaluate<string>(PRODUCT_CLICK)}`);
      await new Promise((resolve) => setTimeout(resolve, 700));
      await noteJson(driver, 't1 matrix immediate product click state', popupStateSource());
      await ensureBookmarkClosed(driver, 'immediate product click');

      await openBookmark(driver);
      driver.note(`t1 matrix immediate live click: ${await driver.evaluate<string>(LIVE_CLICK)}`);
      await new Promise((resolve) => setTimeout(resolve, 700));
      await noteJson(driver, 't1 matrix immediate live click state', popupStateSource());
      await ensureBookmarkClosed(driver, 'immediate live click');
    });
  });
}

async function probeBookmarkClose(driver: Driver): Promise<void> {
  let opened = false;
  try {
    await openBookmark(driver);
    opened = true;
    await waitStill(driver, ANY_POPUP);
    await driver.evaluate(`(() => {
      window.__vivarcdiProbeEvents = [];
      const record = (type) => (event) => {
        const target = event.target;
        window.__vivarcdiProbeEvents.push({
          type,
          target: target ? target.tagName + '.' + String(target.className).split(/\\s+/).slice(0, 3).join('.') : 'none',
          pointerId: event.pointerId ?? null,
          isPrimary: event.isPrimary ?? null,
          clientX: event.clientX ?? null,
          clientY: event.clientY ?? null,
          button: event.button ?? null,
          defaultPrevented: event.defaultPrevented,
        });
      };
      const button = document.querySelector(${JSON.stringify(TAB_BOOKMARK_BUTTON)});
      document.addEventListener('keydown', (event) => record('keydown:' + event.key)(event), true);
      if (button) ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach((type) => button.addEventListener(type, record(type)));
      return button !== null;
    })()`);
    await probeStep(driver, 'opened');
    await driver.evaluate(FOCUS_POPUP);
    await probeStep(driver, 'focused');
    await driver.press('Escape');
    await new Promise((resolve) => setTimeout(resolve, 800));
    await probeStep(driver, 'after press');
    if (await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(ANY_POPUP)}) !== null`)) {
      await driver.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`);
      await new Promise((resolve) => setTimeout(resolve, 800));
      await probeStep(driver, 'after direct keydown');
    }
    if (await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(ANY_POPUP)}) !== null`)) {
      await driver.evaluate(`(() => {
        const button = document.querySelector(${JSON.stringify(TAB_BOOKMARK_BUTTON)});
        if (!button) return 'no button';
        const box = button.getBoundingClientRect();
        const init = { bubbles: true, cancelable: true, composed: true, button: 0, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
        button.dispatchEvent(new PointerEvent('pointerdown', { ...init, pointerId: 1, isPrimary: true }));
        button.dispatchEvent(new MouseEvent('mousedown', init));
        button.dispatchEvent(new PointerEvent('pointerup', { ...init, pointerId: 1, isPrimary: true }));
        button.dispatchEvent(new MouseEvent('mouseup', init));
        button.dispatchEvent(new MouseEvent('click', init));
        return 'sent';
      })()`);
      await new Promise((resolve) => setTimeout(resolve, 800));
      await probeStep(driver, 'after full click');
    }
    if (await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(ANY_POPUP)}) !== null`)) {
      await driver.evaluate(`(() => { const button = document.querySelector(${JSON.stringify(TAB_BOOKMARK_BUTTON)}); if (button) button.click(); })()`);
      await new Promise((resolve) => setTimeout(resolve, 800));
      await probeStep(driver, 'after button click');
    }
  } catch (error) {
    driver.note(`t1 bookmark close: unavailable (${messageOf(error)})`);
  } finally {
    if (opened) {
      await driver.waitFor(`!document.querySelector(${quoteForJavaScriptSource(ANY_POPUP)})`, 1000).catch(() => undefined);
    }
  }
}

async function probePanel(driver: Driver, placement: (typeof COMPACT_PLACEMENTS)[number]): Promise<void> {
  await safely(driver, `t1 panel ${placement}`, async () => {
    await inPlacement(driver, placement, async () => {
      if (placement === 'compact') {
        await new Toolbars(driver).write(COMPACT_NAVIGATION_LISTS);
      }
      await openPanel(driver);
      try {
        await noteJson(driver, `t1 panel ${placement}`, panelSource(driver));
        if (placement === 'left') {
          await noteJson(driver, 't1 open icons', iconsSource());
        }
      } finally {
        await closePanel(driver);
      }
    });
  });
}

async function probeRestingFull(driver: Driver): Promise<void> {
  await noteJson(driver, 't1 resting full', restingSource(true));
}

async function probeRestingNarrow(driver: Driver): Promise<void> {
  await noteJson(driver, 't1 resting 190', restingSource(false));
}

async function probeNativeItem(driver: Driver, label: string): Promise<void> {
  await noteJson(driver, `t1 native item ${label}`, nativeItemSource());
}

async function probeDialog(driver: Driver, label: string): Promise<void> {
  let opened = false;
  try {
    await driver.click(BUTTON);
    await driver.waitFor(`document.querySelector(${JSON.stringify(TRANSLATE_POPUP)}) !== null`, DIALOG_WAIT_MS);
    opened = true;
    await waitStill(driver, TRANSLATE_POPUP);
    await noteJson(driver, `t1 translate dialog ${label}`, dialogSource());
    const grid = await gridHits(driver, TRANSLATE_POPUP).catch(() => null);
    const rect = await rectOf(driver, TRANSLATE_POPUP).catch(() => null);
    const size = await windowSize(driver).catch(() => null);
    driver.note(`t1 translate dialog ${label} grid/window: ${JSON.stringify({ grid, rect, size, outside: rect && size ? insideProblems(rect, size) : null })}`);
  } catch (error) {
    driver.note(`t1 translate dialog ${label}: unavailable (${messageOf(error)})`);
  } finally {
    if (opened) {
      await closeTranslateDialog(driver);
    }
  }
}

async function probeTranslate(driver: Driver, url: string): Promise<void> {
  await safely(driver, 't1 translate page', async () => {
    await openTranslatePage(driver, url);
    await probeRestingFull(driver);
    await probeNativeItem(driver, 'full');
    await probeDialog(driver, 'full');
    await safely(driver, 't1 narrow bar', async () => {
      await keepingBarWidth(driver, async () => {
        const width = await dragBarTo(driver, NARROW_WIDTH);
        driver.note(`t1 narrow bar width: ${width}`);
        await probeRestingNarrow(driver);
        await probeNativeItem(driver, '190');
        await probeDialog(driver, '190');
      });
    });
  });
}

async function probePanels(driver: Driver, toolbars: Toolbars): Promise<void> {
  await safely(driver, 't1 panel setup', async () => {
    await toolbars.write(NAVIGATION_LISTS);
    for (const placement of COMPACT_PLACEMENTS) {
      await probePanel(driver, placement);
    }
  });
}

const scenario: Scenario = {
  name: 't1 probe of the address bar',
  spec: '119',
  run: async (driver) => {
    const page = await startTranslatePage();
    try {
      await withAddressInTabBar(driver, async (toolbars) => {
        await safely(driver, 't1 bookmark close matrix', async () => {
          await probeBookmarkCloseMatrix(driver);
        });
        await safely(driver, 't1 bookmark close scenario', async () => {
          await probeBookmarkCloseInScenario(driver);
        });
        await safely(driver, 't1 bookmark close', async () => {
          await probeBookmarkClose(driver);
        });
        await safely(driver, 't1 bookmark', async () => {
          await probeBookmark(driver);
        });
        await safely(driver, 't1 bookmark long list', async () => {
          await probeBookmarkLongList(driver);
        });
        await probeTranslate(driver, page.url);
        await probePanels(driver, toolbars);
      });
    } finally {
      await page.close();
    }
  },
};

export default scenario;
