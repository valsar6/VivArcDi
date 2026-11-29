import { Logger } from "../core/support/Logger.js";
import { PageStarter } from "./PageStarter.js";
const nav = document.getElementById("settings-nav");
const main = document.getElementById("settings-main");
if (nav !== null && main !== null) {
  void new PageStarter(globalThis, nav, main, new Logger("VivArcDi:settings")).start();
}
