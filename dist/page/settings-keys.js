"use strict";
var VivArcDiSettingsKeys = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/page/settings-keys.ts
  var settings_keys_exports = {};
  __export(settings_keys_exports, {
    install: () => install,
    uninstall: () => uninstall
  });

  // src/modules/settingspage/SettingsKeyMessage.ts
  var SETTINGS_KEY_MESSAGE_TYPE = "vivarcdi-settings-key";
  var SETTINGS_KEY_CONSOLE_PREFIX = "vivarcdi-settings-key:";

  // src/modules/settingspage/ShortcutPattern.ts
  var PUNCTUATION = {
    ",": "Comma",
    ".": "Period",
    ";": "Semicolon",
    "/": "Slash",
    "[": "BracketLeft",
    "]": "BracketRight",
    "-": "Minus",
    "=": "Equal"
  };
  var MODIFIERS = ["mod", "alt", "shift"];
  var codeOf = (key) => {
    if (/^[a-z]$/i.test(key)) {
      return `Key${key.toUpperCase()}`;
    }
    if (/^\d$/.test(key)) {
      return `Digit${key}`;
    }
    return PUNCTUATION[key] ?? null;
  };
  var ShortcutPattern = class _ShortcutPattern {
    #code;
    #modifiers;
    constructor(code, modifiers) {
      this.#code = code;
      this.#modifiers = modifiers;
    }
    /**
     * Reads a combination such as `Mod+Alt+,`: any of `Mod` (Cmd or Ctrl), `Alt` and `Shift`, then
     * one key, a letter, a digit or one of `, . ; / [ ] - =`.
     *
     * @param text The combination as written in `config.json`.
     * @returns The pattern, or null when the text is not a combination.
     */
    static parse(text) {
      const parts = text.split("+").map((part) => part.trim());
      const key = parts.pop() ?? "";
      const modifiers = parts.map((part) => part.toLowerCase());
      const code = codeOf(key);
      if (code === null || !modifiers.every((modifier) => MODIFIERS.includes(modifier))) {
        return null;
      }
      return new _ShortcutPattern(code, new Set(modifiers));
    }
    /**
     * @returns Whether the combination has `Mod` or `Alt`, so that it cannot be plain typing.
     */
    get hasModOrAlt() {
      return this.#modifiers.has("mod") || this.#modifiers.has("alt");
    }
    /**
     * The key is matched by its physical code, because Option changes the character a key gives on macOS.
     *
     * @param event A key press, with its `code`.
     * @returns Whether the press is exactly this combination.
     */
    matches(event) {
      return event.code === this.#code && (event.metaKey || event.ctrlKey) === this.#modifiers.has("mod") && event.altKey === this.#modifiers.has("alt") && event.shiftKey === this.#modifiers.has("shift");
    }
  };

  // src/modules/peek/PeekMessage.ts
  var CONSOLE_PREFIX = "vivarcdi-peek:";

  // src/page/lib/PageChannel.ts
  function sendToInterface(message, consolePrefix = CONSOLE_PREFIX) {
    if (!sendThroughRuntime(message)) {
      console.debug(`${consolePrefix}${JSON.stringify(message)}`);
    }
  }
  function sendThroughRuntime(message) {
    const scope = globalThis;
    const runtime = scope.chrome?.runtime;
    if (runtime?.sendMessage === void 0) {
      return false;
    }
    try {
      runtime.sendMessage(message);
      return true;
    } catch {
      return false;
    }
  }

  // src/page/lib/PageInstall.ts
  var PageListener = class {
    #type;
    #listener;
    constructor(type, listener) {
      this.#type = type;
      this.#listener = listener;
    }
    attach() {
      globalThis.addEventListener(this.#type, this.#listener, true);
    }
    detach() {
      globalThis.removeEventListener(this.#type, this.#listener, true);
    }
  };
  var PageInstall = class {
    #key;
    constructor(key) {
      this.#key = Symbol.for(key);
    }
    /**
     * Detaches the previous hook, attaches the new one and keeps it.
     *
     * @param hook What to attach to the page.
     */
    replace(hook) {
      this.remove();
      hook.attach();
      this.#slot()[this.#key] = hook;
    }
    /**
     * Detaches the kept hook, if any, and forgets it.
     */
    remove() {
      const slot = this.#slot();
      const hook = slot[this.#key];
      if (typeof hook?.detach === "function") {
        hook.detach();
      }
      slot[this.#key] = void 0;
    }
    #slot() {
      return globalThis;
    }
  };

  // src/page/lib/ForwardKeys.ts
  function forwardKeys(messageFor, consolePrefix) {
    return new PageListener("keydown", (event) => {
      const message = event.defaultPrevented ? null : messageFor(event);
      if (message !== null) {
        event.preventDefault();
        event.stopImmediatePropagation();
        sendToInterface(message, consolePrefix);
      }
    });
  }

  // src/page/settings-keys.ts
  var INSTALL = new PageInstall("vivarcdi.settings.keys");
  function install({ token, shortcut }) {
    const pattern = ShortcutPattern.parse(shortcut);
    if (pattern === null) {
      INSTALL.remove();
      return;
    }
    INSTALL.replace(
      forwardKeys(
        (event) => event.isTrusted !== false && pattern.matches(event) ? { type: SETTINGS_KEY_MESSAGE_TYPE, token } : null,
        SETTINGS_KEY_CONSOLE_PREFIX
      )
    );
  }
  function uninstall() {
    INSTALL.remove();
  }
  return __toCommonJS(settings_keys_exports);
})();
