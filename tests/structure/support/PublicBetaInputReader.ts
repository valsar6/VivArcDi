import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SpecFolders } from './SpecFolders.js';
import type { PublicBetaInput } from './PublicBetaInput.js';

const SELECTORS = 'src/selectors/index.json';

export class PublicBetaInputReader {
  constructor(private readonly root: string) {}

  /**
   * Reads every file the public beta checks read, from the repository at the given root.
   */
  read(): PublicBetaInput {
    return {
      readme: this.text('README.md'),
      compatibility: this.text('docs/compatibility.md'),
      missingFeatures: this.text('docs/not-yet.md'),
      changelog: this.text('CHANGELOG.md'),
      packageVersion: this.packageVersion(),
      selectorVersions: this.selectorVersions(),
      specIndex: this.text('specs/README.md'),
      specFolders: new SpecFolders(join(this.root, 'specs')).read(),
      bugReport: this.text('.github/ISSUE_TEMPLATE/bug-report.yml'),
      security: this.optional('SECURITY.md'),
      conduct: this.optional('CODE_OF_CONDUCT.md'),
    };
  }

  private text(path: string): string {
    return readFileSync(join(this.root, path), 'utf8');
  }

  private optional(path: string): string | undefined {
    return existsSync(join(this.root, path)) ? this.text(path) : undefined;
  }

  private packageVersion(): string {
    return (JSON.parse(this.text('package.json')) as { version: string }).version;
  }

  private selectorVersions(): string[] {
    return (JSON.parse(this.text(SELECTORS)) as { versions: string[] }).versions;
  }
}
