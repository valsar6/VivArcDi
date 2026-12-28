import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, FOCUS_POPUP, closePopup, inPlacement, openBookmark, scrollColumn, settle, withLongList } from './addressPopups.js';

const OFFSET = 30;

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function installSource(): string {
  return `(() => {
    window.__probe = { events: [] };
    const className = (element) => {
      const value = element && element.className;
      return typeof value === 'string' ? value : (value && value.baseVal) || '';
    };
    const short = (element) => {
      if (!element) return null;
      const names = className(element);
      return element.tagName + (element.id ? '#' + element.id : '') + (names ? '.' + names.trim().split(/\\s+/).join('.') : '');
    };
    const active = () => short(document.activeElement);
    const popup = () => {
      const element = document.querySelector(${JSON.stringify(ANY_POPUP)});
      if (!element) return null;
      const style = getComputedStyle(element);
      return { className: className(element), opacity: style.opacity, visibility: style.visibility, transform: style.transform };
    };
    for (const type of ['keydown', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
      document.addEventListener(type, (event) => {
        if (type === 'keydown' && event.key !== 'Escape') return;
        const target = event.target;
        if (type !== 'keydown' && !(target && target.closest && target.closest('.BookmarkButton'))) return;
        window.__probe.events.push({ type, t: Math.round(performance.now()), target: short(target), trusted: event.isTrusted, key: event.key || null, active: active(), popup: popup() });
      }, true);
    }
    return { installed: true, active: active(), popup: popup() };
  })()`;
}

function snapshotSource(): string {
  return `(() => {
    const className = (element) => {
      const value = element && element.className;
      return typeof value === 'string' ? value : (value && value.baseVal) || '';
    };
    const short = (element) => {
      if (!element) return null;
      const names = className(element);
      return element.tagName + (element.id ? '#' + element.id : '') + (names ? '.' + names.trim().split(/\\s+/).join('.') : '');
    };
    const element = document.querySelector(${JSON.stringify(ANY_POPUP)});
    const style = element ? getComputedStyle(element) : null;
    return {
      t: Math.round(performance.now()),
      active: short(document.activeElement),
      popup: element ? { className: className(element), opacity: style.opacity, visibility: style.visibility, transform: style.transform, left: style.left, top: style.top } : null,
      events: window.__probe ? window.__probe.events.slice() : null,
    };
  })()`;
}

async function state(driver: Driver): Promise<unknown> {
  return driver.evaluate(snapshotSource());
}

async function pressAndWatch(driver: Driver, label: string): Promise<void> {
  await driver.press('Escape');
  const timeline = await driver.evaluate<string>(`new Promise((resolve) => {
    const className = (element) => {
      const value = element && element.className;
      return typeof value === 'string' ? value : (value && value.baseVal) || '';
    };
    const short = (element) => {
      if (!element) return null;
      const names = className(element);
      return element.tagName + (element.id ? '#' + element.id : '') + (names ? '.' + names.trim().split(/\\s+/).join('.') : '');
    };
    const snap = () => {
      const element = document.querySelector(${JSON.stringify(ANY_POPUP)});
      const style = element ? getComputedStyle(element) : null;
      const animations = element && typeof element.getAnimations === 'function' ? element.getAnimations().map((animation) => ({ playState: animation.playState, currentTime: animation.currentTime, startTime: animation.startTime })) : null;
      return {
        t: Math.round(performance.now()),
        active: short(document.activeElement),
        popup: element ? { className: className(element), opacity: style.opacity, transform: style.transform, animations } : null,
      };
    };
    const snaps = [snap()];
    const start = performance.now();
    const tick = () => {
      snaps.push(snap());
      if (performance.now() - start < 2000) {
        setTimeout(tick, 100);
      } else {
        resolve(JSON.stringify(snaps));
      }
    };
    tick();
  })`);
  driver.note(`${label} timeline: ${timeline}`);
}

const scenario: Scenario = {
  name: 'probe the bookmark popup close for spec 119',
  spec: '119',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        await inPlacement(driver, 'left', async () => {
          try {
            await scrollColumn(driver, OFFSET);
            await settle(driver);
            await openBookmark(driver);
            await settle(driver);
            const installed = await driver.evaluate(installSource());
            driver.note(`installed: ${JSON.stringify(installed)}`);
            await driver.evaluate(FOCUS_POPUP);
            driver.note(`before press: ${JSON.stringify(await state(driver))}`);
            await pressAndWatch(driver, 'first');
            driver.note(`after first: ${JSON.stringify(await state(driver))}`);
            const still = await driver.evaluate<boolean>(`Boolean(document.querySelector(${JSON.stringify(ANY_POPUP)}))`);
            if (still) {
              await driver.evaluate(FOCUS_POPUP);
              driver.note(`before second press: ${JSON.stringify(await state(driver))}`);
              await pressAndWatch(driver, 'second');
              driver.note(`after second: ${JSON.stringify(await state(driver))}`);
            }
          } catch (error) {
            driver.note(`probe failed: ${messageOf(error)}`);
          } finally {
            for (let attempt = 0; attempt < 3; attempt++) {
              const open = await driver.evaluate<boolean>(`Boolean(document.querySelector(${JSON.stringify(ANY_POPUP)}))`).catch(() => false);
              if (!open) break;
              await closePopup(driver).catch(() => undefined);
            }
          }
        });
      });
    });
  },
};

export default scenario;
