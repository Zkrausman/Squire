// Standalone saved-facts reader; no hosted API, Git operations or task dispatch.
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {parseReceiptJson} from '../src/offline-run-summary.mjs';
import {readReceiptBytes} from './squire-report.mjs';

const schema = 'SQUIRE_PR_DELIVERY_FACTS_V1';
const maxBytes = 16 * 1024;
const usage = 'Usage: node bin/squire-pr-delivery-evidence.mjs [--input-sha256] <saved-facts.json>\n';
const rejected = 'PR_DELIVERY_FACTS_REJECTED\n';
const independentOutcomes = ['APPROVED', 'CHANGES_REQUESTED', 'UNKNOWN'];
const formalOutcomes = ['APPROVED', 'CHANGES_REQUESTED', 'COMMENTED', 'DISMISSED', 'PENDING', 'UNKNOWN'];
const checkOutcomes = ['SUCCESS', 'FAILURE', 'CANCELLED', 'TIMED_OUT', 'SKIPPED', 'NEUTRAL',
  'ACTION_REQUIRED', 'STALE', 'STARTUP_FAILURE', 'PENDING', 'UNKNOWN'];

function reject() { throw new Error('PR_DELIVERY_FACTS_REJECTED'); }

function closed(value, keys) {
  if (value === null || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value, key))) reject();
}

function sha(value) {
  if (value !== null && (typeof value !== 'string' || value.length !== 40 || !/^[0-9a-f]{40}$/.test(value))) reject();
  return value;
}

function observation(value, outcomes, optionalRunFields = false) {
  if (value === null) return null;
  const keys = ['commit_sha', 'outcome'];
  if (optionalRunFields && typeof value === 'object') {
    for (const key of ['run_id', 'run_attempt']) {
      if (!Object.hasOwn(value, key)) continue;
      keys.push(key);
      if (value[key] !== null && (!Number.isSafeInteger(value[key]) || value[key] < 1)) reject();
    }
  }
  closed(value, keys);
  sha(value.commit_sha);
  if (!outcomes.includes(value.outcome)) reject();
  return value;
}

function relation(expected, observed) {
  if (expected === null || observed === null) return 'UNKNOWN_COMMIT_RELATION';
  return expected === observed ? 'MATCHED_SUPPLIED_COMMIT' : 'MISMATCHED_SUPPLIED_COMMIT';
}

function displayObservation(label, value, expected) {
  if (value === null) return `${label}: MISSING (not supplied)`;
  return `${label}: ${value.outcome}; commit=${value.commit_sha ?? 'UNKNOWN'}; ${relation(expected, value.commit_sha)}`;
}

function displayCheckObservation(label, value, expected) {
  const line = displayObservation(label, value, expected);
  if (value === null || (!Object.hasOwn(value, 'run_id') && !Object.hasOwn(value, 'run_attempt'))) return line;
  const supplied = key => Object.hasOwn(value, key) ? value[key] ?? 'UNKNOWN' : 'NOT_SUPPLIED';
  return `${line}; supplied_run_id=${supplied('run_id')}; supplied_run_attempt=${supplied('run_attempt')}`;
}

function summarizeChecks(checks, phase, expected) {
  const counts = {matched_success: 0, matched_failure: 0, matched_other_terminal: 0,
    matched_pending: 0, matched_unknown: 0, mismatched_commit: 0, unknown_commit: 0, missing: 0};
  for (const check of checks) {
    const value = check[phase];
    if (value === null) counts.missing++;
    else if (expected === null || value.commit_sha === null) counts.unknown_commit++;
    else if (value.commit_sha !== expected) counts.mismatched_commit++;
    else if (value.outcome === 'SUCCESS') counts.matched_success++;
    else if (value.outcome === 'FAILURE') counts.matched_failure++;
    else if (value.outcome === 'PENDING') counts.matched_pending++;
    else if (value.outcome === 'UNKNOWN') counts.matched_unknown++;
    else counts.matched_other_terminal++;
  }
  return Object.entries(counts).map(([label, count]) => `${label}=${count}`).join('; ');
}

export function formatPrDeliveryEvidence(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0 || bytes.byteLength > maxBytes) reject();
  const data = parseReceiptJson(bytes);
  closed(data, ['schema', 'repository', 'pr_number', 'head_sha', 'merge_sha', 'independent_review',
    'formal_review', 'checks']);
  if (data.schema !== schema || typeof data.repository !== 'string' ||
      !/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$(?![\s\S])/.test(data.repository) ||
      !Number.isSafeInteger(data.pr_number) || data.pr_number < 1) reject();
  const head = sha(data.head_sha), merge = sha(data.merge_sha);
  const independent = observation(data.independent_review, independentOutcomes);
  const formal = observation(data.formal_review, formalOutcomes);
  if (!Array.isArray(data.checks) || data.checks.length > 32) reject();
  const names = new Set();
  for (const check of data.checks) {
    closed(check, ['name', 'pre_merge', 'post_merge']);
    if (typeof check.name !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 ._/-]{0,99}$(?![\s\S])/.test(check.name) ||
        names.has(check.name)) reject();
    names.add(check.name);
    observation(check.pre_merge, checkOutcomes, true);
    observation(check.post_merge, checkOutcomes, true);
  }
  const lines = [
    'Squire PR delivery evidence: SUPPLIED_FACTS_ONLY',
    'Not independently verified. Commit matches compare supplied IDs only.',
    `Pull request: ${data.repository} #${data.pr_number}`,
    `PR head: ${head ?? 'UNKNOWN'}`,
    `Merge commit: ${merge ?? 'UNKNOWN'}`,
    displayObservation('Independent review observation', independent, head),
    displayObservation('Formal GitHub review observation', formal, head),
    'Named check observations (caller-declared list, completeness unknown):',
  ];
  if (data.checks.length === 0) lines.push('  MISSING (no named checks supplied)');
  for (const check of [...data.checks].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    lines.push(`  ${check.name}`,
      '  ' + displayCheckObservation('Pre-merge', check.pre_merge, head),
      '  ' + displayCheckObservation('Post-merge', check.post_merge, merge));
  }
  lines.push('Check evidence counts by phase (supplied rows only; not a gate decision):',
    `  Pre-merge: ${summarizeChecks(data.checks, 'pre_merge', head)}`,
    `  Post-merge: ${summarizeChecks(data.checks, 'post_merge', merge)}`);
  lines.push('No reviewer authenticity, hosted approval, merge lineage, check completeness, or delivery authority established.');
  return lines.join('\n') + '\n';
}

export async function runPrDeliveryEvidence(argv, {read = readReceiptBytes, stdout = process.stdout,
  stderr = process.stderr} = {}) {
  if (argv.length === 1 && argv[0] === '--help') { stdout.write(usage); return 0; }
  const fingerprint = argv.length === 2 && argv[0] === '--input-sha256';
  const path = fingerprint ? argv[1] : argv[0];
  if ((!fingerprint && argv.length !== 1) || typeof path !== 'string' || !path || path.startsWith('-')) {
    stderr.write(usage); return 2;
  }
  let report;
  try {
    const bytes = await read(path, maxBytes);
    report = formatPrDeliveryEvidence(bytes);
    if (fingerprint) report += `Saved input bytes SHA-256 (not authenticity verification): ${createHash('sha256').update(bytes).digest('hex')}\n`;
  }
  catch { stderr.write(rejected); return 2; }
  stdout.write(report);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let outputFailed = false;
  const fail = () => { outputFailed = true; process.exitCode = 2; };
  process.stdout.on('error', fail);
  process.stderr.on('error', fail);
  try {
    const code = await runPrDeliveryEvidence(process.argv.slice(2));
    process.exitCode = outputFailed ? 2 : code;
  } catch { fail(); }
}
