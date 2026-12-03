# Manually supplied artifact records — design proof

This is a **proposal for the record format**, not an operational reader.
The [approved static overview](../offline-project-overview/index.html)
demonstrates artifact cards and separated saved-copy and review states.
This companion exercises the next design question: what explicitly
supplied human record supports each displayed field?

Read the [fictional sample record](sample-records.json) and its
[static, manually transcribed presentation](index.html). There is no
loader, parser, generated display, file discovery, or connection between
the JSON and HTML. The record and displayed text are an illustrative
pair only. Do not substitute actual records or point this page at a
user's filesystem.

## Offline transcription consistency

From the repository root, run:

```sh
python3 examples/offline-project-record-design/test_record_design.py
```

The standard-library checks compare the manually transcribed source to the
bundled fictional JSON: project title, record count/order, exact source labels,
reported availability and review states, and local reference treatment. They
also reconcile the counts derived from displayed status labels (not a numerical
widget). Three deliberately changed in-memory copies verify that mismatched
source, review-count or reference evidence is detected. This is source
consistency, not a browser, accessibility, participant or actual-record test.

## Proposed minimum shape

The demonstration document contains exactly three top-level fields:
`schema` (the proposed identifier
`squire-static-artifact-record-example-v1`), `project_title`
(a human-supplied nonempty display label), and `records` (a list of
explicitly supplied records). Each record carries these five fields:

| Field | Proposed value and meaning |
| --- | --- |
| `title` | Nonempty human-supplied artifact label. Not an identifier for a process, job or service. |
| `source_title` | Nonempty human-supplied source record label, shown alongside the artifact. It is an attribution label only, not authenticated provenance. |
| `availability` | `available` when the supplied record identifies an associated copy, `unavailable` when it explicitly reports no available copy, or `unknown` when copy availability is not established. |
| `review_state` | `accepted`, `revision_requested`, `rejected`, `pending`, or `unknown`. Pending is an explicitly supplied non-decision state, not inferred from a missing choice. Accepted/revision requested/rejected are displayed only as the supplied review record, not as independently verified approval or quality. |
| `artifact_ref` | A fixed relative reference to the explicitly associated local example artifact if availability is `available`; otherwise JSON null. This is not a general file path, an instruction to load a file, or permission to discover other files. |

The two status fields are independent. An available copy can have an
unknown review outcome; a recorded review outcome can remain present
when current copy availability is unknown. Neither implies the other.

The fictional sample demonstrates both combinations in addition to an
available copy with a stated acceptance. Its two sample text files are
neutral examples and have no external dependencies. The static display
uses only links to those exact bundled examples and the sample JSON;
a row without a copy reference has no artifact link.

## Acceptance criteria for a broader, separately approved reader

**Later source milestone — 30 November 2026:** a separate
[fictional record reader](../offline-project-record-reader/README.md) now
reads one explicitly selected fictional JSON example and shows supplied
fields and fixed reference strings as text ([PR 332](https://github.com/Zkrausman/Squire/pull/332)
and [PR 333](https://github.com/Zkrausman/Squire/pull/333)). That reader
neither opens nor links the referenced artifacts. Its synthetic checks do
not establish actual browser or human acceptance. The criteria below still
apply to any broader artifact-opening or real-record proposal.

A later implementation remains dependent on Zack approving a precise
record format and a concrete authorized sample. This proposal is not
that approval.

- Display only the records and artifact copies explicitly selected and
  supplied by a human for the bounded read-only view. No discovery,
  arbitrary file loading, live status, automated tasks, or integrations.
- Keep source label, saved-copy availability, review choice/state, and
  artifact reference distinct; no values inferred from filenames,
  availability or missing evidence. Display an explicit unknown as
  unknown; reject an unsupported or malformed record visibly rather
  than treating it as valid or supplying a default review value.
- Show a link only for an associated copy explicitly provided in the
  agreed sample. Unknown or unavailable copies have no link. Report
  an unavailable associated copy without inventing or substituting
  an artifact. No record or artifact is modified.
- Treat labels as plain text. Review states are descriptive text, not
  buttons or actions. The view does not record, approve or change a
  human decision.
- A human must be able to identify the source label, distinguish
  availability from review, and locate the explicitly selected
  example copy. Check the two example links, no-link row, unknown
  labels, keyboard navigation, and narrow-screen readability with
  an agreed sample. No actual human or visual acceptance is claimed
  by this design proof.

The original [review package source contract](../../docs/human-review-package.md)
and [recorded-result distinctions](../../docs/roadmap/README.md#delivered-offline-review-handoffs-pr248251)
remain unchanged. No inference, automation, execution, new agent/task
capability, access changes, runtime integration, live records, or
deployment is authorized here.
