import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, writeFile, readFile, symlink, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {formatPrDeliveryEvidence, runPrDeliveryEvidence} from '../bin/squire-pr-delivery-evidence.mjs';

const head = 'a'.repeat(40), merge = 'b'.repeat(40), older = 'c'.repeat(40);
const observation = (commit_sha, outcome) => ({commit_sha, outcome});
const sample = () => ({schema: 'SQUIRE_PR_DELIVERY_FACTS_V1', repository: 'owner/repo', pr_number: 42,
  head_sha: head, merge_sha: merge, independent_review: observation(head, 'APPROVED'), formal_review: null,
  checks: [
    {name: 'desktop', pre_merge: observation(head, 'SUCCESS'), post_merge: observation(merge, 'SUCCESS')},
    {name: 'controller', pre_merge: observation(head, 'SUCCESS'), post_merge: observation(merge, 'SUCCESS')},
  ]});
const bytes = value => Buffer.from(JSON.stringify(value));

test('deterministic exact output separates observations, named checks and commit IDs', () => {
  const expected = [
    'Squire PR delivery evidence: SUPPLIED_FACTS_ONLY',
    'Not independently verified. Commit matches compare supplied IDs only.',
    'Pull request: owner/repo #42', `PR head: ${head}`, `Merge commit: ${merge}`,
    `Independent review observation: APPROVED; commit=${head}; MATCHED_SUPPLIED_COMMIT`,
    'Formal GitHub review observation: MISSING (not supplied)',
    'Named check observations (caller-declared list, completeness unknown):',
    '  controller', `  Pre-merge: SUCCESS; commit=${head}; MATCHED_SUPPLIED_COMMIT`,
    `  Post-merge: SUCCESS; commit=${merge}; MATCHED_SUPPLIED_COMMIT`,
    '  desktop', `  Pre-merge: SUCCESS; commit=${head}; MATCHED_SUPPLIED_COMMIT`,
    `  Post-merge: SUCCESS; commit=${merge}; MATCHED_SUPPLIED_COMMIT`,
    'No reviewer authenticity, hosted approval, merge lineage, check completeness, or delivery authority established.',
  ].join('\n') + '\n';
  const data = sample();
  assert.equal(formatPrDeliveryEvidence(bytes(data)), expected);
  data.checks.reverse();
  assert.equal(formatPrDeliveryEvidence(bytes(data)), expected);
});

test('stale independent approval, formal approval and check observations stay separate', () => {
  const data = sample();
  data.independent_review = observation(older, 'APPROVED');
  data.formal_review = observation(head, 'CHANGES_REQUESTED');
  data.checks[0].pre_merge = observation(older, 'SUCCESS');
  data.checks[0].post_merge = observation(head, 'FAILURE');
  const result = formatPrDeliveryEvidence(bytes(data));
  assert(result.includes(`Independent review observation: APPROVED; commit=${older}; MISMATCHED_SUPPLIED_COMMIT`));
  assert(result.includes(`Formal GitHub review observation: CHANGES_REQUESTED; commit=${head}; MATCHED_SUPPLIED_COMMIT`));
  assert(result.includes(`Pre-merge: SUCCESS; commit=${older}; MISMATCHED_SUPPLIED_COMMIT`));
  assert(result.includes(`Post-merge: FAILURE; commit=${head}; MISMATCHED_SUPPLIED_COMMIT`));
});

test('missing, unknown, and matched-but-pending are distinct, with no inferred check set', () => {
  const data = sample();
  data.head_sha = null;
  data.independent_review = observation(head, 'UNKNOWN');
  data.formal_review = observation(null, 'PENDING');
  data.checks[0].pre_merge = null;
  data.checks[0].post_merge = observation(merge, 'PENDING');
  data.checks[1].post_merge = observation(null, 'UNKNOWN');
  const result = formatPrDeliveryEvidence(bytes(data));
  assert(result.includes('PR head: UNKNOWN'));
  assert(result.includes(`Independent review observation: UNKNOWN; commit=${head}; UNKNOWN_COMMIT_RELATION`));
  assert(result.includes('Formal GitHub review observation: PENDING; commit=UNKNOWN; UNKNOWN_COMMIT_RELATION'));
  assert(result.includes('Pre-merge: MISSING (not supplied)'));
  assert(result.includes(`Post-merge: PENDING; commit=${merge}; MATCHED_SUPPLIED_COMMIT`));
  assert(result.includes('Post-merge: UNKNOWN; commit=UNKNOWN; UNKNOWN_COMMIT_RELATION'));
  data.merge_sha = null;
  assert(formatPrDeliveryEvidence(bytes(data)).includes(`Post-merge: PENDING; commit=${merge}; UNKNOWN_COMMIT_RELATION`));
  data.checks = [];
  assert(formatPrDeliveryEvidence(bytes(data)).includes('MISSING (no named checks supplied)'));
});

test('closed shape, finite labels, full commit IDs, duplicate names and bounds reject', () => {
  for (const edit of [
    data => { delete data.formal_review; },
    data => { data.extra = true; },
    data => { data.schema = 'other'; },
    data => { data.repository = 'owner/repo\n'; },
    data => { data.pr_number = 0; },
    data => { data.head_sha = 'abc123'; },
    data => { data.merge_sha = merge.toUpperCase(); },
    data => { data.independent_review.outcome = 'SUCCESS'; },
    data => { data.formal_review = {commit_sha: head, outcome: 'APPROVED', reviewer: 'unlisted'}; },
    data => { data.checks[0].pre_merge.commit_sha = 'old'; },
    data => { data.checks[0].pre_merge.outcome = 'PASS'; },
    data => { data.checks.push(data.checks[0]); },
    data => { data.checks[0].name = 'controller\nforged'; },
    data => { data.checks = Array.from({length: 33}, (_, i) => ({name: `check${i}`, pre_merge: null, post_merge: null})); },
  ]) {
    const data = sample(); edit(data);
    assert.throws(() => formatPrDeliveryEvidence(bytes(data)));
  }
  for (const input of [Buffer.alloc(0), Buffer.alloc(16 * 1024 + 1), Buffer.from('{'),
    Buffer.from(JSON.stringify(sample()).replace('"pr_number":42', '"pr_number":42,"pr_number":43')),
    Buffer.from([0xff])]) assert.throws(() => formatPrDeliveryEvidence(input));
});

test('CLI reads exactly one selected local file, preserves it, and emits no partial output on rejection', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'squire-pr-evidence-'));
  try {
    const file = join(folder, 'facts.json'), link = join(folder, 'link.json');
    const input = bytes(sample());
    await writeFile(file, input);
    await symlink(file, link);
    let stdout = '', stderr = '';
    const ports = {stdout: {write: value => { stdout += value; }}, stderr: {write: value => { stderr += value; }}};
    assert.equal(await runPrDeliveryEvidence([file], ports), 0);
    assert.equal(stdout, formatPrDeliveryEvidence(input));
    assert.equal(stderr, '');
    assert.deepEqual(await readFile(file), input);
    stdout = '';
    assert.equal(await runPrDeliveryEvidence([link], ports), 2);
    assert.equal(stdout, '');
    assert.equal(stderr, 'PR_DELIVERY_FACTS_REJECTED\n');
    stderr = '';
    await writeFile(file, '{');
    assert.equal(await runPrDeliveryEvidence([file], ports), 2);
    assert.equal(stdout, '');
    assert.equal(stderr, 'PR_DELIVERY_FACTS_REJECTED\n');
    assert.equal(await readFile(file, 'utf8'), '{');
  } finally { await rm(folder, {recursive: true, force: true}); }
});

test('help and invalid argument shapes perform no read; read failures are fixed diagnostics', async () => {
  let reads = 0, stdout = '', stderr = '';
  const ports = {read: async () => { reads++; throw new Error('private detail'); },
    stdout: {write: value => { stdout += value; }}, stderr: {write: value => { stderr += value; }}};
  assert.equal(await runPrDeliveryEvidence(['--help'], ports), 0);
  assert.match(stdout, /^Usage:/);
  assert.equal(await runPrDeliveryEvidence([], ports), 2);
  assert.equal(await runPrDeliveryEvidence(['one', 'two'], ports), 2);
  assert.equal(reads, 0);
  stdout = ''; stderr = '';
  assert.equal(await runPrDeliveryEvidence(['selected.json'], ports), 2);
  assert.equal(reads, 1);
  assert.equal(stdout, '');
  assert.equal(stderr, 'PR_DELIVERY_FACTS_REJECTED\n');
});

test('standalone executable prints only the deterministic report for a selected file and rejects a missing file', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'squire-pr-evidence-'));
  try {
    const file = join(folder, 'facts.json');
    const input = bytes(sample());
    await writeFile(file, input);
    const cli = fileURLToPath(new URL('../bin/squire-pr-delivery-evidence.mjs', import.meta.url));
    const run = path => spawnSync(process.execPath, [cli, path], {encoding: 'utf8', timeout: 5000});
    const valid = run(file);
    assert.equal(valid.status, 0);
    assert.equal(valid.stdout, formatPrDeliveryEvidence(input));
    assert.equal(valid.stderr, '');
    const missing = run(join(folder, 'missing.json'));
    assert.equal(missing.status, 2);
    assert.equal(missing.stdout, '');
    assert.equal(missing.stderr, 'PR_DELIVERY_FACTS_REJECTED\n');
    assert.deepEqual(await readFile(file), input);
  } finally { await rm(folder, {recursive: true, force: true}); }
});
