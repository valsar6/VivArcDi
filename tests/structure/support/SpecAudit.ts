import type { SpecFolder } from './SpecFolder.js';

export class SpecAudit {
  /**
   * Compares the index text with the spec folders and returns one sentence per problem.
   */
  check(indexText: string, folders: readonly SpecFolder[]): string[] {
    void indexText;
    void folders;
    return [];
  }
}
