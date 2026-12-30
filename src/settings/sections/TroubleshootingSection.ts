import type { CopyStrategy } from '../../shared/clipboard/TextCopier.js';
import { CommandRunner } from '../commands/CommandRunner.js';
import { CopyTextCommand } from '../commands/CopyTextCommand.js';
import type { SettingsSection } from '../SettingsSection.js';
import type { SettingsServices } from '../SettingsServices.js';

export const NO_REPORT_TEXT = 'No report yet: VivArcDi writes one each time a normal window starts.';

export const REPORT_URL = 'https://github.com/valsar6/VivArcDi/issues/new';

export class TroubleshootingSection implements SettingsSection {
  public readonly id = 'troubleshooting';
  public readonly title = 'Troubleshooting';
  public readonly description = 'The summary of the last start of VivArcDi. It holds versions and module names, no address or title.';
  public readonly tab = 'help';

  #copier: CopyStrategy;

  /**
   * The boot diagnostic in a box, a **Copy** button and a link to report a problem.
   *
   * @param copier Puts the text on the clipboard.
   */
  constructor(copier: CopyStrategy) {
    this.#copier = copier;
  }

  /**
   * @param host Empty element below the title and description.
   * @param services What the section may use.
   */
  public render(host: HTMLElement, services: SettingsServices): void {
    const box = this.#element(host, 'pre', NO_REPORT_TEXT);
    const copy = this.#element(host, 'button', 'Copy');
    copy.setAttribute('type', 'button');
    const link = this.#element(host, 'a', 'Report a problem');
    link.setAttribute('href', REPORT_URL);
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noopener');
    host.append(box, copy, link);
    let report: string | undefined;
    copy.addEventListener('click', () => void this.#copy(report, copy, services));
    services.diagnostic.read().then(
      (text) => {
        report = text;
        box.textContent = text ?? NO_REPORT_TEXT;
      },
      (error: unknown) => services.logger.warn('Cannot read the boot diagnostic', error),
    );
  }

  async #copy(report: string | undefined, button: HTMLElement, services: SettingsServices): Promise<void> {
    if (report === undefined) {
      return;
    }
    const view = { show: (message: string): void => void (button.textContent = message), restore: (): void => undefined };
    await new CommandRunner(services.logger).run(new CopyTextCommand(this.#copier, report, services.logger), view);
  }

  #element(host: HTMLElement, tag: string, text: string): HTMLElement {
    const element = host.ownerDocument.createElement(tag);
    element.textContent = text;
    return element;
  }
}
