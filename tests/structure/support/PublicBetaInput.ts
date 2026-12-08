import type { SpecFolder } from './SpecFolder.js';

export interface PublicBetaInput {
  readonly readme: string;
  readonly compatibility: string;
  readonly missingFeatures: string;
  readonly changelog: string;
  readonly packageVersion: string;
  readonly selectorVersions: readonly string[];
  readonly specIndex: string;
  readonly specFolders: readonly SpecFolder[];
  readonly bugReport: string;
  readonly security: string | undefined;
  readonly conduct: string | undefined;
}
