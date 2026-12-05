# Local PR delivery evidence reader

This standalone, human-invoked report reads one explicitly selected local JSON
file: `node bin/squire-pr-delivery-evidence.mjs <saved-facts.json>`. It does not
query GitHub, authenticate reviewers, inspect Git objects, read artifacts,
perform a delivery gate, merge, or dispatch work. A successful exit means the
supplied facts were valid and formatted, not that delivery was verified.

## Saved fact shape

Supply exactly the following fields, using full lowercase 40-hex Git commit IDs
as reported by GitHub. The review values are separate, manually selected
observations, not an aggregate of all reviewers or a substitute for an approval
record. Named checks are caller-declared, not a discovered required-check set.

| Field | Value |
| --- | --- |
| `schema` | `SQUIRE_PR_DELIVERY_FACTS_V1` |
| `repository` | `owner/repo`, ASCII GitHub-style components, each at most 100 characters |
| `pr_number` | positive safe integer |
| `head_sha`, `merge_sha` | full lowercase 40-hex commit ID or null if unknown |
| `independent_review` | observation object or null if missing; outcome `APPROVED`, `CHANGES_REQUESTED`, `UNKNOWN` |
| `formal_review` | observation object or null if missing; outcome `APPROVED`, `CHANGES_REQUESTED`, `COMMENTED`, `DISMISSED`, `PENDING`, `UNKNOWN` |
| `checks` | array of up to 32 unique named rows, each with exactly `name`, `pre_merge`, `post_merge` |

Every non-null observation requires `commit_sha` (full lowercase ID or null)
and `outcome`. Review observations allow only these two fields. Check
observations additionally allow optional `run_id` and `run_attempt` fields;
each is a positive safe JSON integer (1 through 9007199254740991) or null.
When either is present, the corresponding check line displays both as
`supplied_run_id` and `supplied_run_attempt`: null displays `UNKNOWN`, a
missing field displays `NOT_SUPPLIED`. When neither is present, the original
line is unchanged, including for legacy receipts. These manually supplied
identifiers are not queried, verified, compared, or used in counts; an
attempt number does not imply which runs were required or occurred.

Each check name is 1–100 ASCII letters, digits, spaces, dots,
underscores, slashes or hyphens, starting with a letter or digit. Pre- and
post-merge check observations use one of `SUCCESS`, `FAILURE`, `CANCELLED`,
`TIMED_OUT`, `SKIPPED`, `NEUTRAL`, `ACTION_REQUIRED`, `STALE`, `STARTUP_FAILURE`,
`PENDING`, or `UNKNOWN`. Use null when a named check observation is missing;
an empty check list explicitly indicates that none were supplied.

The report orders named checks deterministically. Each review/pre-merge
observation is compared against the supplied PR head; each post-merge
observation against the supplied merge commit. Equality is
`MATCHED_SUPPLIED_COMMIT`, inequality (including stale head observations) is
`MISMATCHED_SUPPLIED_COMMIT`, and a null commit on either side yields
`UNKNOWN_COMMIT_RELATION`. Missing observations are separate from unknown
outcomes. These are comparisons of supplied identifiers only, not proof of
authenticity, merge lineage, required-check completeness or delivery.

The phase counts partition each supplied named check once: missing observation,
unknown commit relation, mismatched commit, or a matched outcome. Matched
outcomes are separated into success, failure, pending, unknown, and other
terminal outcomes (such as cancelled, timed out or skipped). A stale success
or failure is counted as a mismatch, not as a result for the expected commit;
a missing or unknown observation does not count as a failure. The existing
individual observations retain their original outcomes and commit relations.
All-zero counts for an empty list mean no named observations were supplied,
not that any required checks passed. This summary is not a gate decision.

## Verification and scope

The input is one regular file, at most 16 KiB; leaf symlinks, malformed UTF-8,
duplicate JSON fields, unknown fields and invalid values are rejected. The
existing bounded receipt reader is used without adding a report-dispatch route.
The command writes a plain-text report to stdout and never modifies its input.
To include a fingerprint of the exact accepted input bytes, opt in with
`node bin/squire-pr-delivery-evidence.mjs --input-sha256 <saved-facts.json>`.
The report gains one final `Saved input bytes SHA-256 (not authenticity
verification)` line containing 64 lowercase hexadecimal digits. This hashes
the bytes read for validation, not reformatted JSON; whitespace changes can
change the fingerprint without changing the report. The default report is
unchanged. This is not an authenticity, approval, or delivery verification.
Exit 0 means a valid report or help; exit 2 means invalid input, usage or an
observed output error. Invalid facts or read errors emit only the fixed
`PR_DELIVERY_FACTS_REJECTED` diagnostic.

Run the isolated regression suite with Node 24:

```sh
node --test test/pr-delivery-evidence.test.mjs
```

The suite uses neutral test facts and temporary local files only. It establishes
format and validation behavior, not independently verified hosted delivery.
