import type { LabPlan } from '../../scripts/lab/LabPlan.js';
import type { PackageEntry } from '../../scripts/watch/AptIndex.js';

export const REF_COMMIT = 'a'.repeat(40);
export const MAIN_COMMIT = 'b'.repeat(40);

export const VIVALDI: PackageEntry = {
  package: 'vivaldi-stable',
  version: '7.8.3925.56-1',
  filename: 'pool/main/v/vivaldi-stable/vivaldi-stable_7.8.3925.56-1_amd64.deb',
  sha256: 'c'.repeat(64),
  depends: 'libgtk-3-0',
};

export function labPlan(overrides: Partial<LabPlan> = {}): LabPlan {
  return {
    trigger: 'dispatch',
    ref: 'fix/x',
    refCommit: REF_COMMIT,
    mainCommit: null,
    channel: 'stable',
    vivaldi: VIVALDI,
    vivaldiVersion: '7.8.3925.56',
    selection: [],
    repeat: 1,
    full: false,
    compare: false,
    pullRequest: null,
    jobs: [],
    ...overrides,
  };
}
