# Offline project overview — static prototype

Start with [index.html](index.html). It is a human-facing layout example,
not an installed or integrated Squire feature. No live project, task,
process, account, service, review decision, benchmark or execution is
represented by its fictional sample. The only artifacts are the three
small, local example files linked from the page.

The layout keeps saved-copy availability, explicit review choice and
missing evidence separate. It borrows the distinction between inspectable
copies and actual review acceptance from the existing
[offline review handoffs](../../docs/roadmap/README.md#delivered-offline-review-handoffs-pr248251)
and [human-review package guide](../../docs/human-review-package.md).
It does not modify the existing review package, report, worksheet,
decision contract or its receipts.

## Offline source acceptance

From the repository root, run the standard-library source checks:

```sh
python3 examples/offline-project-overview/test_overview.py
```

The checks inspect this exact fictional HTML and bundled local file targets:
unique IDs, resolving anchors/assets, labeled sections and cards, explicit
status meanings, and no open link on the unavailable Seasonal notes card.
Five deliberately modified in-memory fixtures verify that the checkers reject
missing or inconsistent source evidence. They do not modify the page or
launch a browser. Passing is source consistency only, not browser, visual,
keyboard, screen-reader or participant acceptance.

## Three bounded milestones

| Milestone | Deliverable | Acceptance and dependency |
| --- | --- | --- |
| 1. Static example (this prototype) | A local HTML overview with readable artifact cards, local text/image previews, and explicitly fictional review states. | Source-only check: local targets present, all states readable as text, no scripts/external dependencies or live access, and responsive/focus styles present. No actual browser or user acceptance is claimed here. |
| 2. Broader local read-only viewer (proposal only) | A separate presentation surface for explicitly supplied human-owned records and local artifact copies, displaying only record-backed availability and review choices. | Requires separate scope approval and a concrete authorized record format/sample. Missing, malformed or unsupported facts remain not reported; no guessing, mutation, live discovery or automated actions. Validate access and display boundaries before any approved implementation. |
| 3. Mobile/readability check (proposal only) | Human inspection on supported desktop and narrow-screen sizes using fictional examples: identify and open the available artifacts, distinguish review from delivery, and read the missing-evidence explanation. | Requires approval and a willing participant or supported visual check. Record the actual observed sizes and findings, including unavailable environments. Verify keyboard navigation, text contrast, zoom/reflow and meaningful labels; make only evidence-backed presentation fixes. No native or agent evaluation. |

**Later source milestone — 30 November 2026:** the separate
[fictional record reader](../offline-project-record-reader/README.md) is now
available as a narrow offline example ([PR 332](https://github.com/Zkrausman/Squire/pull/332)
and [PR 333](https://github.com/Zkrausman/Squire/pull/333)). It reads the
explicitly selected fictional JSON only and displays its supplied fields and
reference strings as text. It does not open or link the referenced artifacts.
The broader milestone 2 above, real-record use and milestone 3's human/visual
acceptance remain separate proposals; the reader's synthetic checks are not
a browser or participant result.

Do not substitute live data into this example. No new operational
capability, artifact generation, process monitoring, security setting,
integration or deployment is authorized by this static prototype.
