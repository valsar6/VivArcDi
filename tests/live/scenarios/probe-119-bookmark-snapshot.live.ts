import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, BOOKMARK_BUTTON, HAS_BOOKMARK_POPUP, PLACEMENTS, closePopup, hiddenReason, inPlacement, openBookmark, popupGrid, scrollColumn, settle, withLongList } from './addressPopups.js';

const OFFSET = 30;

function geometrySource(driver: Driver): string {
  const column = driver.selector('tabsContainer');
  const bar = driver.selector('tabBar');
  const strip = driver.selector('tabStrip');
  return `(() => {
    const readRect = (element) => {
      if (!element) return null;
      const box = element.getBoundingClientRect();
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
    };
    const className = (element) => {
      const value = element.className;
      return typeof value === 'string' ? value : (value && value.baseVal) || '';
    };
    const describe = (element) => {
      if (!element) return null;
      const style = getComputedStyle(element);
      return {
        tag: element.tagName,
        id: element.id,
        className: className(element),
        rect: readRect(element),
        display: style.display,
        position: style.position,
        width: style.width,
        minWidth: style.minWidth,
        maxWidth: style.maxWidth,
        paddingRight: style.paddingRight,
        paddingLeft: style.paddingLeft,
        margin: style.margin,
        boxSizing: style.boxSizing,
        overflow: style.overflow,
        visibility: style.visibility,
        zIndex: style.zIndex,
        top: style.top,
        left: style.left,
        right: style.right,
        bottom: style.bottom,
      };
    };
    const short = (element) => {
      if (!element) return null;
      const value = element.className;
      const names = typeof value === 'string' ? value : (value && value.baseVal) || '';
      return element.tagName + (element.id ? '#' + element.id : '') + (names ? '.' + names.trim().split(/\\s+/).join('.') : '');
    };
    const column = document.querySelector(${JSON.stringify(column)});
    const tabBar = document.querySelector(${JSON.stringify(bar)});
    const tabStrip = document.querySelector(${JSON.stringify(strip)});
    const field = document.querySelector(${JSON.stringify(TAB_BAR_FIELD)});
    const mark = document.querySelector(${JSON.stringify(TAB_BAR_FIELD + ' .BookmarkButton')});
    const wrapper = document.querySelector(${JSON.stringify(TAB_BAR_FIELD + ' .BookmarkButton .BookmarkButton-Button')});
    const button = document.querySelector(${JSON.stringify(BOOKMARK_BUTTON)});
    const popup = document.querySelector(${JSON.stringify(ANY_POPUP)});
    const columnStyle = column ? getComputedStyle(column) : null;
    const grid = (() => {
      if (!popup) return null;
      const box = popup.getBoundingClientRect();
      const style = getComputedStyle(popup);
      const radii = ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].map((corner) => parseFloat(style['border' + corner + 'Radius']) || 0);
      const inset = Math.ceil(Math.max(...radii)) + 2;
      const points = [];
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 5; col++) {
          const x = box.left + inset + ((box.width - 2 * inset) * col) / 4;
          const y = box.top + inset + ((box.height - 2 * inset) * row) / 4;
          const hit = document.elementFromPoint(x, y);
          points.push({
            row,
            col,
            x: Number(x.toFixed(2)),
            y: Number(y.toFixed(2)),
            hit: short(hit),
            inside: hit ? popup.contains(hit) : false,
          });
        }
      }
      return { inset, radii, points };
    })();
    const popupStyle = popup ? getComputedStyle(popup) : null;
    const anchors = field ? Array.from(field.querySelectorAll('*')).flatMap((element) => {
      const style = getComputedStyle(element);
      return style.anchorName && style.anchorName !== 'none' ? [{ anchorName: style.anchorName, tag: element.tagName, id: element.id, className: className(element), rect: readRect(element) }] : [];
    }) : [];
    return {
      window: { innerWidth: window.innerWidth, innerHeight: window.innerHeight },
      column: describe(column),
      columnScroll: column ? { offsetWidth: column.offsetWidth, clientWidth: column.clientWidth, offsetHeight: column.offsetHeight, clientHeight: column.clientHeight, scrollTop: column.scrollTop, overflowY: columnStyle.overflowY } : null,
      bar: describe(tabBar),
      barClass: tabBar ? className(tabBar) : null,
      strip: describe(tabStrip),
      field: describe(field),
      mark: describe(mark),
      markParent: mark ? describe(mark.parentElement) : null,
      wrapper: describe(wrapper),
      wrapperParent: wrapper ? describe(wrapper.parentElement) : null,
      button: describe(button),
      popup: popup ? describe(popup) : null,
      popupParent: popup ? describe(popup.parentElement) : null,
      popupStyle: popupStyle ? { position: popupStyle.position, left: popupStyle.left, top: popupStyle.top, right: popupStyle.right, bottom: popupStyle.bottom, width: popupStyle.width, height: popupStyle.height, margin: popupStyle.margin, transform: popupStyle.transform, anchorName: popupStyle.anchorName, positionAnchor: popupStyle.positionAnchor, positionArea: popupStyle.positionArea } : null,
      anchors,
      grid,
    };
  })()`;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function noteJson(driver: Driver, label: string, source: string): Promise<void> {
  try {
    const value = await driver.evaluate<unknown>(source);
    driver.note(`${label}: ${value === null || value === undefined ? 'null' : JSON.stringify(value)}`);
  } catch (error) {
    driver.note(`${label}: unreadable (${messageOf(error)})`);
  }
}

const scenario: Scenario = {
  name: 'probe the bookmark popup geometry for spec 119',
  spec: '119',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        for (const placement of PLACEMENTS.filter((entry) => HAS_BOOKMARK_POPUP[entry])) {
          await inPlacement(driver, placement, async () => {
            try {
              await scrollColumn(driver, OFFSET);
              await settle(driver);
              await openBookmark(driver);
              await settle(driver);
              driver.note(`[${placement}] hidden ${await hiddenReason(driver, ANY_POPUP)}`);
              const grid = await popupGrid(driver);
              driver.note(`[${placement}] grid ${grid.hits}/${grid.total}`);
              await noteJson(driver, `[${placement}] geometry`, geometrySource(driver));
            } catch (error) {
              driver.note(`[${placement}] failed ${messageOf(error)}`);
            } finally {
              for (let attempt = 0; attempt < 3; attempt++) {
                const open = await driver.evaluate<boolean>(`Boolean(document.querySelector(${JSON.stringify(ANY_POPUP)}))`).catch(() => false);
                if (!open) break;
                await closePopup(driver).catch(() => undefined);
                await new Promise((resolve) => setTimeout(resolve, 300));
              }
              const left = await driver.evaluate<boolean>(`Boolean(document.querySelector(${JSON.stringify(ANY_POPUP)}))`).catch(() => true);
              if (left) driver.note(`[${placement}] popup still open after three closes`);
            }
          });
        }
      });
    });
  },
};

export default scenario;
