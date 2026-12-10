import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ReleaseSummary } from '../../scripts/release/AssetCheck.js';
import { ReleaseCommands } from '../../scripts/release/ReleaseCommands.js';
import type { ReleaseGateway } from '../../scripts/release/ReleaseGateway.js';
import { SemanticVersion } from '../../scripts/release/SemanticVersion.js';

const REPO = 'valsar6/VivArcDi';
const TAG = 'v0.93.0';
const COMMIT = 'abc123';
const DMG = 'VivArcDi-0.93.0.dmg';
const DEB = 'vivarcdi_0.93.0_all.deb';
const NOW = new Date('2026-12-10T12:00:00Z');

class FakeGateway implements ReleaseGateway {
  public commit: string | null = COMMIT;
  public assets: string[] = [];
  public latest: string | null = 'v0.92.0';
  public listed: ReleaseSummary[] = [];
  public text = '## What\'s Changed\n* item\n';
  public edits: string[] = [];
  public marked: string[] = [];

  public tagCommit(): string | null {
    return this.commit;
  }
  public attachedAssets(): string[] {
    return this.assets;
  }
  public latestTag(): string | null {
    return this.latest;
  }
  public asked: Array<string | null> = [];

  public releases(tag: string | null): ReleaseSummary[] {
    this.asked.push(tag);
    return this.listed;
  }
  public body(): string {
    return this.text;
  }
  public editBody(_tag: string, body: string): void {
    this.edits.push(body);
    this.text = body;
  }
  public markLatest(tag: string): void {
    this.marked.push(tag);
  }
}

function setUp(): { gateway: FakeGateway; commands: ReleaseCommands; lines: string[] } {
  const gateway = new FakeGateway();
  const lines: string[] = [];
  const commands = new ReleaseCommands(gateway, () => NOW, (line) => lines.push(line));
  return { gateway, commands, lines };
}

test('ReleaseCommands edits the notes only when they change', () => {
  const { gateway, commands, lines } = setUp();
  gateway.assets = [DEB];
  assert.equal(commands.refreshNotes(TAG, REPO), 0);
  assert.equal(gateway.edits.length, 1);
  assert.equal(commands.refreshNotes(TAG, REPO), 0);
  assert.equal(gateway.edits.length, 1);
  assert.deepEqual(lines, ['edited', 'unchanged']);
});

test('ReleaseCommands marks the latest only on a mark decision', () => {
  const { gateway, commands, lines } = setUp();
  gateway.assets = [DEB];
  commands.markLatest(TAG);
  assert.deepEqual(gateway.marked, []);
  gateway.assets = [DMG, DEB];
  commands.markLatest(TAG);
  assert.deepEqual(gateway.marked, [TAG]);
  assert.deepEqual(lines, ['keep', 'mark']);
});

test('ReleaseCommands state writes run, dmg and deb lines', () => {
  const { gateway, commands, lines } = setUp();
  gateway.assets = [DEB];
  assert.equal(commands.state(TAG, COMMIT), 0);
  assert.deepEqual(lines, ['run=true', 'dmg=false', 'deb=true']);
  lines.length = 0;
  gateway.latest = null;
  gateway.commit = 'other';
  commands.state(TAG, COMMIT);
  assert.deepEqual(lines, ['run=false', 'dmg=false', 'deb=true']);
});

test('ReleaseCommands cask-guard exits 0 on allow and on refuse', () => {
  const { commands, lines } = setUp();
  const cask = 'cask "vivarcdi" do\n  version "0.94.0"\nend\n';
  assert.equal(commands.caskGuard(SemanticVersion.parse('0.93.0'), cask), 0);
  assert.equal(commands.caskGuard(SemanticVersion.parse('0.95.0'), cask), 0);
  assert.equal(commands.caskGuard(SemanticVersion.parse('0.95.0'), null), 0);
  assert.deepEqual(lines, ['refuse', 'allow', 'allow']);
});

test('ReleaseCommands assets exits 1 on a missing package and 0 otherwise', () => {
  const { gateway, commands, lines } = setUp();
  const old = new Date(NOW.getTime() - 2 * 3_600_000);
  gateway.listed = [{ tag: 'v0.99.0', publishedAt: old, draft: false, assets: ['vivarcdi_0.99.0_all.deb'] }];
  assert.equal(commands.assets(null), 1);
  assert.match(lines.join('\n'), /v0\.99\.0 misses VivArcDi-0\.99\.0\.dmg/);
  gateway.listed = [];
  assert.equal(commands.assets(null), 0);
  assert.equal(commands.assets('v0.98.0'), 1);
  assert.deepEqual(gateway.asked, [null, null, 'v0.98.0']);
  assert.equal(lines.at(-1), 'v0.98.0 is not a release.');
});
