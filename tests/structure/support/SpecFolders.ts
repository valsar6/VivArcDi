import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SpecFolder } from './SpecFolder.js';

const SPEC_FOLDER = /^\d{3}-/;

export class SpecFolders {
  constructor(private readonly specsDirectory: string) {}

  /**
   * Reads every folder of the specs directory that holds a spec.md.
   */
  read(): SpecFolder[] {
    return readdirSync(this.specsDirectory, { withFileTypes: true })
      .filter((entry) => SPEC_FOLDER.test(entry.name) && entry.isDirectory() && existsSync(join(this.specsDirectory, entry.name, 'spec.md')))
      .map((entry) => this.readFolder(entry.name));
  }

  /**
   * Reads the text of the index file.
   */
  readIndex(): string {
    return readFileSync(join(this.specsDirectory, 'README.md'), 'utf8');
  }

  private readFolder(name: string): SpecFolder {
    const directory = join(this.specsDirectory, name);
    return {
      name,
      specText: readFileSync(join(directory, 'spec.md'), 'utf8'),
      hasDesign: existsSync(join(directory, 'design.md')),
      hasTasks: existsSync(join(directory, 'tasks.md')),
    };
  }
}
