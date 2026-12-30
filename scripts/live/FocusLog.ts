/** Probe only: logs the focus of window.html from the reset of a scenario on. */
export const FOCUS_LOG = `(() => {
      const say = (element) => element === null ? 'null' : element.localName + '#' + element.id + '.' + String(element.className).slice(0, 30) + (element.tab_id ? '@' + element.tab_id : '');
      const start = performance.now();
      globalThis.focusLog = [];
      globalThis.focusMark = (text) => focusLog.push(Math.round(performance.now() - start) + ' ' + text + ' active=' + say(document.activeElement));
      globalThis.focusStop?.abort();
      globalThis.focusStop = new AbortController();
      for (const type of ['focusin', 'focusout']) {
        document.addEventListener(type, (event) => focusMark(type + ' ' + say(event.target)), { capture: true, signal: focusStop.signal });
      }
      for (const type of ['keydown', 'keyup']) {
        window.addEventListener(type, (event) => focusMark(type + ' ' + event.key + ' ' + say(event.target)), { capture: true, signal: focusStop.signal });
      }
      focusMark('reset');
    })()`;
