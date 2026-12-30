import { CommandRunner } from "../commands/CommandRunner.js";
import { CopyTextCommand } from "../commands/CopyTextCommand.js";
const NO_REPORT_TEXT = "No report yet: VivArcDi writes one each time a normal window starts.";
const REPORT_URL = "https://github.com/valsar6/VivArcDi/issues/new";
class TroubleshootingSection {
  id = "troubleshooting";
  title = "Troubleshooting";
  description = "The summary of the last start of VivArcDi. It holds versions and module names, no address or title.";
  tab = "help";
  #copier;
  /**
   * The boot diagnostic in a box, a **Copy** button and a link to report a problem.
   *
   * @param copier Puts the text on the clipboard.
   */
  constructor(copier) {
    this.#copier = copier;
  }
  /**
   * @param host Empty element below the title and description.
   * @param services What the section may use.
   */
  render(host, services) {
    const box = this.#element(host, "pre", NO_REPORT_TEXT);
    const copy = this.#element(host, "button", "Copy");
    copy.setAttribute("type", "button");
    const link = this.#element(host, "a", "Report a problem");
    link.setAttribute("href", REPORT_URL);
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener");
    host.append(box, copy, link);
    let report;
    copy.addEventListener("click", () => void this.#copy(report, copy, services));
    services.diagnostic.read().then(
      (text) => {
        report = text;
        box.textContent = text ?? NO_REPORT_TEXT;
      },
      (error) => services.logger.warn("Cannot read the boot diagnostic", error)
    );
  }
  async #copy(report, button, services) {
    if (report === void 0) {
      return;
    }
    const view = { show: (message) => void (button.textContent = message), restore: () => void 0 };
    await new CommandRunner(services.logger).run(new CopyTextCommand(this.#copier, report, services.logger), view);
  }
  #element(host, tag, text) {
    const element = host.ownerDocument.createElement(tag);
    element.textContent = text;
    return element;
  }
}
export {
  NO_REPORT_TEXT,
  REPORT_URL,
  TroubleshootingSection
};
