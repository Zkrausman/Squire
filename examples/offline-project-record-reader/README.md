# Offline fictional artifact record reader

Open [index.html](index.html) locally in a browser and use its native file
chooser to select the adjacent [sample-records.json](sample-records.json).
Use a local browser with JavaScript enabled to display the selected example.
No records are displayed while JavaScript is disabled. No server, account or
network is needed. Keep these files together.
Use only the bundled fictional example or deliberately fictional copies of
the same format. Do not select real project records.

The sample is the same fictional JSON from the earlier
[record-design example](../offline-project-record-design/README.md).
The reader is a deliberately narrow local exercise, separate from the
earlier static overview and design proof. The human selects exactly one
small JSON example. The page reads that selected file, displays its
supplied project/artifact titles and source labels, availability and review
states, and displays the two fixed sample reference strings only as text.
It does not locate, open, verify or link an artifact specified by a record,
and does not discover records, directories, services or processes.

## What this example accepts

- UTF-8 JSON, nonempty and at most 16 KiB. The closed example identifier
  and all specified fields must be present exactly; duplicate decoded keys,
  additional fields, unsupported data types or malformed input are rejected.
- The selected example contains zero to 32 rows. Each display label is
  nonempty, at most 120 UTF-16 code units, well-formed Unicode, with no
  control characters or explicit bidirectional formatting controls.
- Availability is exactly available, unavailable or unknown; review is
  exactly accepted, revision_requested, rejected, pending or unknown.
  Pending is never inferred. An available row must supply one of the two
  fixed example reference strings; an unavailable or unknown row must
  supply null. A reference is not proof of physical availability.
- The reported saved-copy summary counts available, unavailable and unknown
  records both for the full selection and the currently visible filtered rows.
  Counts include explicit zeroes and repeated entries. They describe only
  supplied labels, not verified physical copies. Reset restores full counts;
  invalid or pending selections clear the summary until a valid example loads.
- On invalid, unsupported or unreadable input, the display is cleared and
  a fixed status message is shown. A changed selection clears the former
  display; a late read from a prior selection cannot restore it.

All displayed record data is text. There are no dynamic links, record
actions, file writes, external calls, persistence, native commands, model or
agent interactions, or background activity. Closing the page ends the
display. This is not a general-purpose untrusted-data viewer, source or
review authenticator, real artifact access route, or installed Squire
feature.

## Synthetic developer checks

From the repository root with Node 24, run the example-specific test:

```sh
node --test examples/offline-project-record-reader/reader.test.mjs
```

The test reads only the bundled fictional JSON and exact local HTML script,
using an inert DOM double for synthetic selection, rendering, rejection and
selection-replacement checks. It does not launch a browser, open artifacts,
read user files or contact any service. Passing results are not proof of
browser file-picker behavior, visual readability or human acceptance.

## Human inspection

Try the bundled fictional file and confirm the three rows: an available
copy with acceptance, an available copy with unknown review, and an unknown
copy with revision requested but no reference. Observe the status message
after selecting an invalid example. Check the chooser with a keyboard
and read the labels on desktop and a narrow screen. These are suggested
checks for actual human review; no participant result or browser acceptance
is implied by source checks.

Any expansion to real human records, artifact openings or a project surface
requires a separately scoped and authorized format/sample and review.
The existing review contracts and operational holds stay unchanged.
