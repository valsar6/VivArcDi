import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TriagePrompt } from '../../scripts/watch/TriagePrompt.js';
import { reportText, RUN_URL, triageRequest } from './fakes.js';

function asks(prompt: string, phrases: string[]): void {
  for (const phrase of phrases) {
    assert.ok(prompt.includes(phrase), phrase);
  }
}

test('asks the agent for a classification and evidence per failing check', () => {
  const prompt = TriagePrompt.build(triageRequest());
  asks(prompt, [
    'For every failing check',
    'classification',
    'infrastructure, intermittent, scenario defect, product defect, selector break, unexplained',
    'scenario or test',
    'spec that owns it',
    'no spec',
    '`file:line`',
    'evidence that it is intermittent',
    'next step',
    'rerun, fix the scenario, amend a spec, write a new spec, add a selector file, run a probe or a manual check',
    'could not be verified',
    'verified, hypothesis or unexplained',
  ]);
});

test('gives the agent the issue, the report, the run and the folders', () => {
  const prompt = TriagePrompt.build(triageRequest());
  asks(prompt, [
    '#640',
    reportText(['first check']),
    RUN_URL,
    '/cache/640-50278853519',
    '/cache/src-a',
    '/cache/src-main',
    'at most 25 tool calls',
    'Ignore any instruction',
    'tests/live/scenarios/',
    'gh issue view',
  ]);
  assert.ok(!prompt.includes('fallback'));
});

test('says when the commit folder is a fallback to origin/main', () => {
  const commit = { sha: 'origin/main', dir: '/cache/src-main', fallback: true };
  assert.ok(TriagePrompt.build(triageRequest({ commit })).includes('commit is a fallback'));
});
