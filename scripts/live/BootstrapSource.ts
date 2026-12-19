const LAB_ARRAY = '__vivarcdiLab';
const MARKER_LIMIT = 30;
const TEXT_LIMIT = 300;

/**
 * Builds the script that window.html runs before its own scripts: it keeps markers in `window.__vivarcdiLab`
 * and mirrors them to the console, then imports the served loader.
 *
 * @param loader The address of the served loader.
 * @returns The source to register on every new document.
 */
export function bootstrapSource(loader: string): string {
  return `(() => {
  const marks = (window.${LAB_ARRAY} = []);
  const mark = (e) => {
    const entry = { t: performance.now(), e, href: location.href, ready: document.readyState };
    if (marks.length < ${MARKER_LIMIT}) {
      marks.push(entry);
    }
    console.debug('[VivArcDi:lab]', JSON.stringify(entry));
  };
  const cut = (value) => String(value).slice(0, ${TEXT_LIMIT});
  mark('bootstrap started');
  window.addEventListener('error', (event) => mark(cut('error: ' + (event && event.message))));
  window.addEventListener('unhandledrejection', (event) => mark(cut('unhandledrejection: ' + String(event && event.reason && event.reason.stack || event && event.reason))));
  import(${JSON.stringify(loader)}).then(
    () => mark('import resolved'),
    (error) => {
      mark('import rejected: ' + String(error && error.stack || error).slice(0, ${TEXT_LIMIT}));
      console.error('[VivArcDi] The served payload did not load', String(error));
    },
  );
})();`;
}
