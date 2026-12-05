import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, writeFile, readFile, symlink, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {formatPrDeliveryEvidence, runPrDeliveryEvidence} from '../bin/squire-pr-delivery-evidence.mjs';
import {artifactCliChild} from './helpers/artifact-cli-child.mjs';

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
    'Check evidence counts by phase (supplied rows only; not a gate decision):',
    '  Pre-merge: matched_success=2; matched_failure=0; matched_other_terminal=0; matched_pending=0; matched_unknown=0; mismatched_commit=0; unknown_commit=0; missing=0',
    '  Post-merge: matched_success=2; matched_failure=0; matched_other_terminal=0; matched_pending=0; matched_unknown=0; mismatched_commit=0; unknown_commit=0; missing=0',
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

test('optional run provenance is check-specific and preserves legacy rows and counts', () => {
  const data = sample();
  const legacy = formatPrDeliveryEvidence(bytes(data));
  data.checks[0].pre_merge.run_id = 12345678901;
  data.checks[0].pre_merge.run_attempt = 2;
  data.checks[0].post_merge.run_id = null;
  data.checks[1].pre_merge.run_attempt = null;
  data.checks[1].post_merge.run_id = Number.MAX_SAFE_INTEGER;
  data.checks[1].post_merge.run_attempt = 1;
  const shown = formatPrDeliveryEvidence(bytes(data));
  assert(shown.includes(`Pre-merge: SUCCESS; commit=${head}; MATCHED_SUPPLIED_COMMIT; supplied_run_id=12345678901; supplied_run_attempt=2`));
  assert(shown.includes(`Post-merge: SUCCESS; commit=${merge}; MATCHED_SUPPLIED_COMMIT; supplied_run_id=UNKNOWN; supplied_run_attempt=NOT_SUPPLIED`));
  assert(shown.includes(`Pre-merge: SUCCESS; commit=${head}; MATCHED_SUPPLIED_COMMIT; supplied_run_id=NOT_SUPPLIED; supplied_run_attempt=UNKNOWN`));
  assert(shown.includes(`Post-merge: SUCCESS; commit=${merge}; MATCHED_SUPPLIED_COMMIT; supplied_run_id=${Number.MAX_SAFE_INTEGER}; supplied_run_attempt=1`));
  assert.equal(shown.replace(/; supplied_run_id=[^;\n]+; supplied_run_attempt=[^\n]+/g, ''), legacy);
  data.checks.reverse();
  assert.equal(formatPrDeliveryEvidence(bytes(data)), shown);
});

test('run provenance preserves stale, unknown and missing observations without inferred matches', () => {
  const data = sample();
  data.checks[0].pre_merge = {...observation(older, 'SUCCESS'), run_id: 10, run_attempt: 1};
  data.checks[0].post_merge = {...observation(null, 'UNKNOWN'), run_id: null, run_attempt: null};
  data.checks[1].pre_merge = null;
  const shown = formatPrDeliveryEvidence(bytes(data));
  assert(shown.includes(`Pre-merge: SUCCESS; commit=${older}; MISMATCHED_SUPPLIED_COMMIT; supplied_run_id=10; supplied_run_attempt=1`));
  assert(shown.includes('Post-merge: UNKNOWN; commit=UNKNOWN; UNKNOWN_COMMIT_RELATION; supplied_run_id=UNKNOWN; supplied_run_attempt=UNKNOWN'));
  assert(shown.includes('Pre-merge: MISSING (not supplied)\n'));
  assert(shown.includes(`Post-merge: SUCCESS; commit=${merge}; MATCHED_SUPPLIED_COMMIT\n`));
  assert(shown.includes('mismatched_commit=1; unknown_commit=0; missing=1'));
  assert(shown.includes('mismatched_commit=0; unknown_commit=1; missing=0'));
});

test('run provenance rejects invalid integers, unknown keys and fields on reviews', () => {
  for (const key of ['run_id', 'run_attempt']) {
    for (const value of [0, -1, 1.25, Number.MAX_SAFE_INTEGER + 1, '12', true, {}, []]) {
      const data = sample();
      data.checks[0].pre_merge[key] = value;
      assert.throws(() => formatPrDeliveryEvidence(bytes(data)));
    }
    for (const review of ['independent_review', 'formal_review']) {
      const data = sample();
      data[review] = {...observation(head, 'APPROVED'), [key]: 1};
      assert.throws(() => formatPrDeliveryEvidence(bytes(data)));
    }
  }
  const data = sample();
  data.checks[0].pre_merge.run_id = 1;
  assert.throws(() => formatPrDeliveryEvidence(Buffer.from(JSON.stringify(data).replace('"run_id":1', '"run_id":1,"run_id":2'))));
  data.checks[0].pre_merge.run_url = 'https://example.invalid';
  assert.throws(() => formatPrDeliveryEvidence(bytes(data)));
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

test('mixed evidence counts partition each phase without treating incomplete or stale observations as failures', () => {
  const data = sample();
  data.checks = [
    {name: 'a', pre_merge: observation(head, 'SUCCESS'), post_merge: null},
    {name: 'b', pre_merge: observation(head, 'FAILURE'), post_merge: observation(merge, 'UNKNOWN')},
    {name: 'c', pre_merge: observation(head, 'CANCELLED'), post_merge: observation(merge, 'PENDING')},
    {name: 'd', pre_merge: observation(head, 'PENDING'), post_merge: observation(merge, 'TIMED_OUT')},
    {name: 'e', pre_merge: observation(head, 'UNKNOWN'), post_merge: observation(merge, 'FAILURE')},
    {name: 'f', pre_merge: observation(older, 'SUCCESS'), post_merge: observation(head, 'FAILURE')},
    {name: 'g', pre_merge: observation(null, 'FAILURE'), post_merge: observation(null, 'SUCCESS')},
    {name: 'h', pre_merge: null, post_merge: observation(merge, 'SUCCESS')},
  ];
  const result = formatPrDeliveryEvidence(bytes(data));
  for (const phase of ['Pre-merge', 'Post-merge']) {
    assert(result.includes(`  ${phase}: matched_success=1; matched_failure=1; matched_other_terminal=1; matched_pending=1; matched_unknown=1; mismatched_commit=1; unknown_commit=1; missing=1`));
  }
  assert(result.includes(`Pre-merge: SUCCESS; commit=${older}; MISMATCHED_SUPPLIED_COMMIT`));
  assert(result.includes(`Post-merge: FAILURE; commit=${head}; MISMATCHED_SUPPLIED_COMMIT`));
  assert(result.includes('Post-merge: MISSING (not supplied)'));
  assert(result.includes('Check evidence counts by phase (supplied rows only; not a gate decision):'));
});

test('unknown expected SHA never classifies a supplied result as matched, and zero rows do not imply success', () => {
  const data = sample();
  data.head_sha = null;
  data.merge_sha = null;
  data.checks[0].pre_merge = null;
  const result = formatPrDeliveryEvidence(bytes(data));
  assert(result.includes('  Pre-merge: matched_success=0; matched_failure=0; matched_other_terminal=0; matched_pending=0; matched_unknown=0; mismatched_commit=0; unknown_commit=1; missing=1'));
  assert(result.includes('  Post-merge: matched_success=0; matched_failure=0; matched_other_terminal=0; matched_pending=0; matched_unknown=0; mismatched_commit=0; unknown_commit=2; missing=0'));
  data.checks = [];
  const empty = formatPrDeliveryEvidence(bytes(data));
  for (const phase of ['Pre-merge', 'Post-merge']) {
    assert(empty.includes(`  ${phase}: matched_success=0; matched_failure=0; matched_other_terminal=0; matched_pending=0; matched_unknown=0; mismatched_commit=0; unknown_commit=0; missing=0`));
  }
  assert(empty.includes('MISSING (no named checks supplied)'));
});

test('every other terminal conclusion is kept as a row and counted separately from exact failure', () => {
  const data = sample();
  const other = ['CANCELLED', 'TIMED_OUT', 'SKIPPED', 'NEUTRAL', 'ACTION_REQUIRED', 'STALE', 'STARTUP_FAILURE'];
  data.checks = other.map((outcome, i) => ({name: `check${i}`, pre_merge: observation(head, outcome), post_merge: observation(merge, outcome)}));
  const result = formatPrDeliveryEvidence(bytes(data));
  for (const outcome of other) assert(result.includes(`Pre-merge: ${outcome}; commit=${head}; MATCHED_SUPPLIED_COMMIT`));
  for (const phase of ['Pre-merge', 'Post-merge']) {
    assert(result.includes(`  ${phase}: matched_success=0; matched_failure=0; matched_other_terminal=7; matched_pending=0; matched_unknown=0; mismatched_commit=0; unknown_commit=0; missing=0`));
  }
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
  for (const args of [['--input-sha256'], ['--input-sha256', '--help'], ['one', '--input-sha256'], ['--input-sha256', 'one', 'two']]) {
    assert.equal(await runPrDeliveryEvidence(args, ports), 2);
  }
  assert.equal(reads, 0);
  stdout = ''; stderr = '';
  assert.equal(await runPrDeliveryEvidence(['selected.json'], ports), 2);
  assert.equal(reads, 1);
  assert.equal(stdout, '');
  assert.equal(stderr, 'PR_DELIVERY_FACTS_REJECTED\n');
});

test('opt-in fingerprint hashes exact accepted bytes once and leaves default report unchanged', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'squire-pr-fingerprint-'));
  try {
    const file = join(folder, 'facts.json'), link = join(folder, 'link.json');
    const cli = fileURLToPath(new URL('../bin/squire-pr-delivery-evidence.mjs', import.meta.url));
    const run = (...args) => spawnSync(process.execPath, [cli, ...args], {encoding: 'utf8', timeout: 5000});
    const report = formatPrDeliveryEvidence(bytes(sample()));
    const digest = input => createHash('sha256').update(input).digest('hex');
    const fingerprint = input => `Saved input bytes SHA-256 (not authenticity verification): ${digest(input)}\n`;
    const inputs = [bytes(sample()), Buffer.from(JSON.stringify(sample(), null, 2) + '\n')];
    assert.notEqual(digest(inputs[0]), digest(inputs[1]));
    for (const input of inputs) {
      await writeFile(file, input);
      const legacy = run(file);
      assert.equal(legacy.status, 0);
      assert.equal(legacy.stdout, report);
      const enriched = run('--input-sha256', file);
      assert.equal(enriched.status, 0);
      assert.equal(enriched.stderr, '');
      assert.equal(enriched.stdout, report + fingerprint(input));
      assert.equal(run('--input-sha256', file).stdout, enriched.stdout);
      assert.deepEqual(await readFile(file), input);
    }
    let reads = 0, stdout = '';
    assert.equal(await runPrDeliveryEvidence(['--input-sha256', file], {
      read: async (path, limit) => { assert.equal(path, file); assert.equal(limit, 16 * 1024); reads++; return inputs[0]; },
      stdout: {write: text => { stdout += text; }},
    }), 0);
    assert.equal(reads, 1);
    assert.equal(stdout, report + fingerprint(inputs[0]));
    await symlink(file, link);
    const reject = path => {
      const result = run('--input-sha256', path);
      assert.equal(result.status, 2);
      assert.equal(result.stdout, '');
      assert.equal(result.stderr, 'PR_DELIVERY_FACTS_REJECTED\n');
    };
    reject(link);
    reject(join(folder, 'missing.json'));
    for (const invalid of [Buffer.from('{'), Buffer.from([0xff]), Buffer.alloc(16 * 1024 + 1)]) {
      await writeFile(file, invalid);
      reject(file);
      assert.deepEqual(await readFile(file), invalid);
    }
  } finally { await rm(folder, {recursive: true, force: true}); }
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

test('standalone delivery reader exits 2 on closed or failing output streams', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'squire-pr-evidence-output-'));
  try {
    const file = join(folder, 'facts.json');
    const input = bytes(sample());
    await writeFile(file, input);
    const cli = new URL('../bin/squire-pr-delivery-evidence.mjs', import.meta.url);
    const usage = 'Usage: node bin/squire-pr-delivery-evidence.mjs [--input-sha256] <saved-facts.json>\n';
    const cases = [
      {args: ['--help'], stream: 'stdout', output: usage},
      {args: [file], stream: 'stdout', output: formatPrDeliveryEvidence(input)},
      {args: ['--input-sha256', file], stream: 'stdout', output: formatPrDeliveryEvidence(input) +
        `Saved input bytes SHA-256 (not authenticity verification): ${createHash('sha256').update(input).digest('hex')}\n`},
      {args: [], stream: 'stderr', output: usage},
      {args: [join(folder, 'missing.json')], stream: 'stderr', output: 'PR_DELIVERY_FACTS_REJECTED\n'},
    ];
    for (const {args, stream, output} of cases) {
      const closed = await artifactCliChild(cli, args, {closed: stream});
      assert.equal(closed.code, 2);
      assert.equal(closed.signal, null);
      assert.equal(closed.stdout, '');
      assert.equal(closed.stderr, '');
      for (const timing of ['throw', 'early', 'late']) {
        const before = timing === 'throw'
          ? `process.${stream}.write=()=>{throw Error('PRIVATE_STREAM_ERROR');};`
          : `const stream=process.${stream},write=stream.write.bind(stream);stream.write=(...args)=>{
            const result=write(...args);${timing === 'early'
              ? "stream.emit('error',Error('PRIVATE_STREAM_ERROR'));"
              : "setImmediate(()=>stream.emit('error',Error('PRIVATE_STREAM_ERROR')));"}return result;};`;
        const result = await artifactCliChild(cli, args, {before});
        assert.equal(result.code, 2);
        assert.equal(result.signal, null);
        const written = timing === 'throw' ? '' : output;
        assert.equal(result.stdout, stream === 'stdout' ? written : '');
        assert.equal(result.stderr, stream === 'stderr' ? written : '');
      }
    }
    assert.deepEqual(await readFile(file), input);
  } finally { await rm(folder, {recursive: true, force: true}); }
});
