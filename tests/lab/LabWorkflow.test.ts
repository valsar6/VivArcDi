import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WorkflowFile } from '../release/support/WorkflowFile.js';

const lab = new WorkflowFile('live-lab.yml');
const labJob = new WorkflowFile('live-lab-job.yml');
const CALLING_JOBS = ['lab-ref', 'lab-main-direct', 'lab-main-gated'];
const READING_JOBS = ['setup', ...CALLING_JOBS, 'gate', 'summary'];
const WRITE = /: write\b|write-all/;
const RUNS = Array.from({ length: 10 }, (_, index) => index + 1);

function ifOf(job: string): string {
  const text = lab.job(job);
  const start = text.indexOf('\n    if: ');
  assert.notEqual(start, -1, `${job} has no if`);
  const lines = text.slice(start + 1).split('\n');
  const continued = lines.slice(1).findIndex((line) => !/^ {6,}\S/.test(line));
  return lines.slice(0, continued + 1).join('\n');
}

function runScripts(text: string): string[] {
  const scripts: string[] = [];
  const lines = text.split('\n');
  lines.forEach((line, index) => {
    const match = /^(\s*)(?:- )?run: (.*)$/.exec(line);
    if (match === null) {
      return;
    }
    const indent = (match[1] ?? '').length;
    const block = lines.slice(index + 1);
    const end = block.findIndex((next) => next.trim() !== '' && next.length - next.trimStart().length <= indent + 2);
    scripts.push([match[2] ?? '', ...block.slice(0, end === -1 ? undefined : end)].join('\n'));
  });
  return scripts;
}

test('the lab label starts a run when added and on each push', () => {
  assert.match(lab.text(), /^on:\n {2}workflow_dispatch:\n[\s\S]*\n {2}pull_request:\n {4}types: \[labeled, synchronize\]\n/m);
  const setup = ifOf('setup');
  assert.match(setup, /github\.event\.action == 'labeled' && github\.event\.label\.name == 'lab'/);
  assert.match(setup, /github\.event\.action == 'synchronize'\s+&& contains\(github\.event\.pull_request\.labels\.\*\.name, 'lab'\)/);
  assert.match(setup, /github\.event_name == 'workflow_dispatch'/);
});

test('the label run only starts for branches of this repository', () => {
  assert.ok(!lab.text().includes('pull_request_target'));
  assert.ok(!labJob.text().includes('pull_request_target'));
  assert.match(ifOf('setup'), /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
  for (const job of [...CALLING_JOBS, 'gate', 'summary', 'comment']) {
    assert.match(lab.job(job), /^ {4}needs: (setup|\[setup, [^\]]*\])$/m, `${job} does not need setup`);
  }
});

test('only the comment job may write to the pull request', () => {
  assert.match(lab.text(), /^permissions: \{\}$/m);
  assert.match(labJob.text(), /^permissions: \{\}$/m);
  for (const job of READING_JOBS) {
    assert.match(lab.job(job), /^ {4}permissions: \{ contents: read \}$/m, `${job} does not read only`);
    assert.ok(!WRITE.test(lab.job(job)), `${job} may write`);
  }
  assert.match(labJob.job('run'), /^ {4}permissions: \{ contents: read \}$/m);
  assert.ok(!WRITE.test(labJob.text()));
  assert.match(lab.job('comment'), /^ {4}permissions: \{ contents: read, pull-requests: write \}$/m);
  assert.equal(lab.text().match(/: write/g)?.length, 1);
});

test('the lab workflow never writes to an issue', () => {
  for (const text of [lab.text(), labJob.text()]) {
    assert.ok(!/\bissues:/.test(text));
    assert.ok(!text.includes('gh issue'));
    assert.ok(!text.includes('watch -- run'));
    assert.ok(!text.includes('/issues'));
  }
});

test('every lab run uploads its report as an artifact', () => {
  const run = labJob.job('run');
  const uploads = run.split('\n      - ').filter((step) => step.includes('uses: actions/upload-artifact@v7'));
  assert.equal(uploads.length, RUNS.length);
  RUNS.forEach((position, index) => {
    const step = uploads[index] ?? '';
    assert.match(step, new RegExp(`if: always\\(\\) && steps\\.lab\\.outputs\\.name${position} != ''`));
    assert.match(step, new RegExp(`name: \\$\\{\\{ steps\\.lab\\.outputs\\.name${position} \\}\\}`));
    assert.match(step, new RegExp(`path: runs/${position}/\\n`));
    assert.match(step, /if-no-files-found: warn/);
  });
  assert.match(run, /id: lab\n/);
  assert.match(run, /npm run -s lab -- run --job "\$\{JOB\}" --subject subject --out runs/);
  for (const job of CALLING_JOBS) {
    assert.match(lab.job(job), /^ {4}uses: \.\/\.github\/workflows\/live-lab-job\.yml$/m);
  }
});

test('the workflow inputs reach the scripts through the environment only', () => {
  const scripts = [...runScripts(lab.text()), ...runScripts(labJob.text())];
  assert.ok(scripts.length > 0);
  for (const script of scripts) {
    assert.ok(!script.includes('${{'), `a run line holds an expression: ${script}`);
  }
  const setup = lab.job('setup');
  for (const [name, value] of [
    ['LAB_EVENT', 'github.event_name'], ['LAB_REF', 'inputs.ref'], ['LAB_CHANNEL', 'inputs.channel'], ['LAB_VERSION', 'inputs.version'], ['LAB_ONLY', 'inputs.only'],
    ['LAB_REPEAT', 'inputs.repeat'], ['LAB_FULL', 'inputs.full'], ['LAB_COMPARE', 'inputs.compare'],
    ['LAB_PR', 'github.event.pull_request.number'], ['LAB_HEAD', 'github.event.pull_request.head.sha'],
    ['LAB_HEAD_REF', 'github.event.pull_request.head.ref'],
  ]) {
    assert.ok(setup.includes(`${name}: \${{ ${value} }}`), `setup does not pass ${name}`);
  }
  assert.match(setup, /fetch-depth: 0/);
  assert.match(setup, /npm run -s lab -- plan/);
  assert.match(lab.text(), /version: \{ description: [^}]*type: string, default: '' \}/);
  assert.match(lab.text(), /repeat: \{ description: [^}]*type: string, default: '1' \}/);
});

test('the full runs of main and ref are separate jobs', () => {
  assert.match(lab.job('lab-ref'), /matrix: \$\{\{ fromJSON\(needs\.setup\.outputs\.matrix_ref\) \}\}/);
  for (const job of ['lab-main-direct', 'lab-main-gated']) {
    assert.match(lab.job(job), /matrix: \$\{\{ fromJSON\(needs\.setup\.outputs\.matrix_main\) \}\}/);
  }
  for (const job of CALLING_JOBS) {
    const text = lab.job(job);
    assert.match(text, /fail-fast: false/);
    assert.match(text, /job: \$\{\{ matrix\.id \}\}\n\s+commit: \$\{\{ matrix\.commit \}\}/);
  }
  assert.match(labJob.job('run'), /timeout-minutes: 30\n/);
});

test('the main runs wait for the gate', () => {
  const gated = lab.job('lab-main-gated');
  assert.match(gated, /^ {4}needs: \[setup, gate\]$/m);
  assert.match(ifOf('lab-main-gated'), /github\.event_name == 'pull_request' && needs\.gate\.outputs\.main-needed == 'true'/);
  assert.match(lab.job('gate'), /^ {4}needs: \[setup, lab-ref\]$/m);
  assert.match(lab.job('gate'), /timeout-minutes: 5\n/);
  assert.match(ifOf('gate'), /github\.event_name == 'pull_request'/);
  assert.match(lab.job('gate'), /npm run -s lab -- gate --runs runs/);
  const direct = lab.job('lab-main-direct');
  assert.match(direct, /^ {4}needs: setup$/m);
  assert.match(ifOf('lab-main-direct'), /github\.event_name == 'workflow_dispatch' && needs\.setup\.outputs\.compare == 'true'/);
  assert.ok(!lab.text().includes('fromJSON(needs.setup.outputs.plan)'));
  assert.match(lab.job('summary'), /^ {4}needs: \[setup, lab-ref, gate, lab-main-direct, lab-main-gated\]$/m);
  assert.match(lab.job('summary'), /LAB_MAIN_NEEDED: \$\{\{ needs\.gate\.outputs\.main-needed \}\}/);
});

test('the repeated upload steps and the concurrency group carry a comment', () => {
  const comments = (text: string): string[] => text.split('\n').filter((line) => line.trimStart().startsWith('#'));
  assert.match(lab.text(), /^concurrency:\n {2}# [^\n]+\n {2}# [^\n]+\n {2}group: /m);
  assert.equal(comments(lab.text()).length, 2);
  assert.match(labJob.text(), /\n {6}# [^\n]+\n {6}# [^\n]+\n {6}- name: [^\n]+\n {8}uses: actions\/upload-artifact@v7/);
  assert.equal(comments(labJob.text()).length, 5);
});

test('the lab job that checks out the tested commit shares no cache', () => {
  assert.doesNotMatch(labJob.text(), /^\s*cache:/m);
  assert.doesNotMatch(labJob.text(), /actions\/cache@/);
});

test('the tested commit is checked out after the tooling install and installed without scripts', () => {
  const text = labJob.text();
  const toolingInstall = text.indexOf('- run: npm ci\n');
  const subjectCheckout = text.indexOf('path: subject');
  assert.ok(toolingInstall !== -1 && subjectCheckout !== -1 && toolingInstall < subjectCheckout);
  assert.match(text, /- run: npm ci --ignore-scripts\n\s+working-directory: subject/);
  assert.match(text, /( {6}# [^\n]+\n){3} {6}- uses: actions\/checkout@v7\n {8}with:\n {10}ref: \$\{\{ inputs\.commit \}\}/);
});
