Squire runtime is **Codex only**. See [the Codex limited adapter](docs/CODEX-limited-adapter.md). One separately admitted `ndjson-log-summarizer v5` operation completed with one generation, a successful syntax check and all 17 frozen fixtures passing. This establishes that task's conformance under the documented direct-child limits; each new native operation still requires its own admission and fresh readiness evidence. Earlier AGY trials and provider profiles below remain historical wrong-integration evidence.

The [trusted geometric fixture source](docs/fixobs-source-fixture.md) adds a
non-game GTK4 window factory, pure pixel predicates and an explicit-time source
model. It has no launcher, capture backend or native qualification; synthetic
buffer matches do not prove app observation, process custody or benchmark PASS.

The [source-only asynchronous FIXOBS lifecycle harness](docs/fixobs-port.md)
adds injected ports, deadlines and settlement simulation without native
adapters or runtime qualification.

# Squire replacement — core, execution candidate and artifact verifier

Use the [offline run summary](docs/offline-run-summary.md) to read an existing
supported receipt with `node bin/squire-report.mjs <receipt-path>`. The
[synthetic examples](examples/offline-report/) cover a Single-JS dry run, a
canceled project, and a schema rejection. For legacy Q218 receipts, the report
separates generation, syntax and fixture conformance without launching a task
or reading its artifact.

To view a sample report without running a task, use this command from the
repository root:

```sh
node bin/squire-report.mjs examples/offline-report/single-js-dry-run.json
```

This synthetic receipt displays `NOT_RUN` and `NOT_EVALUATED`. Exit 1 is
expected for this valid typed report; it does not launch a task, inspect a
generated artifact or establish functional acceptance.

To create an editable request from a public UTF-8 instruction file, select
`single-js`, `node` or `desktop`, supply a task ID, and name a fresh output.
From the repository root, this example creates its own harmless sample instruction
and request in a fresh temporary directory:

```sh
example_dir=$(mktemp -d) &&
printf '%s\n' 'Create a program that prints Hello, world!' > "$example_dir/instruction.txt" &&
node bin/squire-request-create.mjs node example-task "$example_dir/instruction.txt" "$example_dir/request.json" &&
node bin/squire-request-check.mjs node "$example_dir/request.json"
```

The request creator preserves the instruction text, checks the serialized request
and prompt budgets, and writes the local JSON file. Run the checker again after
editing the request. Neither command submits a task or executes generated code.

[Single-JavaScript task preparation](docs/single-js-tasks.md) accepts an explicit
public-text request without editing the Q218 recipe. Generation and syntax-only
readiness remain separate from functional correctness and native admission.

The [local human-review package](docs/human-review-package.md) copies an explicit
declared artifact into a fresh no-overwrite folder with safe review files. It
does not apply or execute the code, and verification does not prove original
operation acknowledgement, provenance authenticity or crash durability.

The additive [multifile staging/export library](docs/multifile-staging-export.md)
plans bounded local project files and separately partitioned evidence, with
fresh no-overwrite directories and content-integrity receipts. It adds no
project execution, GUI observation, grading, publication or runtime admission.
The [profile-aware stage transfer guide](docs/stage-transfer.md) covers local export
and digest-bound verification of a selected stage or export copy.

The [synthetic envelope author](docs/synthetic-project-envelope.md) and
[synthetic stage materializer](docs/synthetic-stage-fixture.md) prepare local
test fixtures from selected bytes, not generation or candidate receipts.

The additive [Codex project candidate path](docs/project-candidates.md) validates
one bounded file envelope, persists its exact bytes and then obtains a separate
PR176 stage acknowledgement. Candidate staging is never functional acceptance;
imports/default entrypoints are inert and actual calls require separate admission.

The [local multifile review-candidate bridge](docs/project-review-candidate.md)
turns an explicitly supplied completed large-project stage, or a standard native
project stage through its separate API, into a base-bound Git candidate in a
fresh local repository. It does not execute generated code,
modify the base checkout or publish the candidate. Human review and functional
acceptance remain separate.
The [pinned-base preimage draft](docs/project-base-preimage-draft.md) prepares
selected original-file facts from a synthetic base, not approval for import.

The [portable review snapshot](docs/project-portable-candidate-snapshot.md)
packages one original PR210 candidate's two selected trees and required blobs
for private local inspection, with an offline verifier. It does not package
history, execute candidate bytes, authenticate the producer, or publish source.

The [original-candidate review workflow](docs/project-candidate-review-package.md)
and [first-revision review workflow](docs/project-revision-review-package.md)
provide explicit offline package build/verification and supplied decision
recording/verification commands. The [review spec composer](docs/project-review-spec-composer.md)
prepares builder specs from explicitly saved results and supplied bindings. A
[private review worksheet](docs/project-review-worksheet.md) lists the exact
sides to inspect for a digest-bound package. The [prepare-only review workflow](docs/project-review-prepare.md)
composes the existing spec, build, digest-bound verification and blank worksheet
stages in one explicit command. The [human keyboard-response form](docs/project-review-response.md)
saves explicit responses in a separate completed worksheet; it does not record a
human decision. The [decision request preparer](docs/project-review-decision-request.md)
converts completed worksheets into editable requests, not recorded decisions.
The [synthetic offline review walkthrough](examples/offline-review/README.md)
illustrates original review and first-revision review using disposable fixtures.
Start with the [offline-review agent skill](.agents/skills/squire-offline-review/SKILL.md) to
choose the candidate family and operation. Verification establishes retained
integrity, not reviewer authenticity, functional acceptance, original
acknowledgement or execution/integration authority; artifacts remain private.

For a human-readable introduction, see the [fictional static project overview](examples/offline-project-overview/README.md),
[static record design](examples/offline-project-record-design/README.md), and
[local fictional record reader](examples/offline-project-record-reader/README.md).
The first two are static examples; the last displays a human-selected fictional
JSON record as text, not actual artifact access. These are local examples, not
installed features. Actual browser behavior and human acceptance remain
unverified. Do not supply real records.

For a separate, human-invoked example of local CSV parsing and deterministic
JSON output, see the [fictional book catalog](examples/fictional-book-catalog/README.md).
It is a standalone example, not a Squire integration.

The current limited path uses the Codex adapter and bounded coding entrypoint. The earlier [limited foreground MVP](docs/LIMITED-MVP.md) records the historical AGY implementation and its acceptance checkpoint; its native AGY entrypoint is now disabled. Neither path establishes the older manager design's full descendant or recovery guarantees.

The previous Squire implementation is retired from the current working tree. Its Git history remains intact, and the source custodian verified a private snapshot and restoration of both canonical history and the divergent dirty checkout before this replacement. The private historical `squire-benchmarks` repository is unchanged.

This replacement implements the pure SQ-01 library from the owner-approved Lore plan and independently reviewed internal contract: JobSpec validation, final-only JobRecord validation, immutable lifecycle values, permanent cancellation and guarded settlement/final emission. SQ-02 adds a metadata-only execution wrapper and Linux Node launcher candidate, exercised here only through injected operations. It requires supplied owned-group controls; no native descendant observer or signalling implementation is supplied. That older supervision candidate is not a usable task runner. SQ-04 adds a physical local artifact verifier with real temporary-file tests. The older core has no runnable entrypoint; the limited path has a separate explicit acceptance command. No automatic publication is included.

With Node24, install the locked project-local development dependency with `npm ci --ignore-scripts --include=dev --no-audit --no-fund` before running `npm test`. The exact test-only Acorn 8.19.0 dependency is recorded in `package.json` and `package-lock.json`; production runtime dependencies remain unchanged. `npm test` uses `--test-isolation=none` for its [selected test files](package.json); this disables per-file test isolation, not child-process creation. The suite combines injected process operations with real temporary-file fixtures and bounded local Node subprocesses. For example, the [candidate-review](test/candidate-review-cli.test.mjs) and [decision](test/candidate-decision-cli.test.mjs) tests use the [CLI child helper](test/helpers/artifact-cli-child.mjs) for closed-pipe and early/late output-error checks, and separate Node processes for inert-import checks. These helpers run repository CLI/test code against synthetic inputs, not providers, authentication flows, real apps, generated candidate programs or benchmarks. Tests can create, modify and remove temporary files and use real pipes/processes; the test command is not a no-side-effect guarantee or native-workload admission.

```js
import {createLifecycle, advanceLifecycle} from './src/lifecycle.mjs';

// Caller supplies identities, budgets and observations; no phase executes here.
const submitted = createLifecycle(spec);
const canceled = advanceLifecycle(submitted, 'EVENT_USER_ABORT');
// canceled.lifecycle_status === 'TERMINAL_SETTLEMENT'
// canceled.terminal_intent === 'CANCELED'; canceled.record === null
```

See [the pure core contract](docs/SQ-01.md) and [SQ-02 source and acceptance boundary](docs/SQ-02.md), plus [SQ-04 physical verification](docs/SQ-04.md) before using these APIs. The pure core treats supplied observations and digests as assertions; SQ-04 reads actual bytes within its documented staging-tree limits. Neither supplies trusted custody. The approved amendment represents unobserved post-spawn settlement as UNKNOWN in fail-closed final records; pre-spawn settlement remains null. This grants no cleanup assurance or retry. The host child-output incident remains unresolved; all runtime and diagnostic holds remain. Benchmarking is conditional on a completed, qualified MVP; hill climbing remains deferred.

The owner-approved conditional [systemd manager custody source contract](docs/SQ-02-manager-custody.md) adds injected service interfaces and synthetic tests. It has no real manager transport or host qualification and is separate from the legacy process-group candidate.

The [asynchronous observation bridge](docs/SQ-02-observation-bridge.md) consumes one injected event at a time after custody acknowledgement. It supplies no bus transport, service creation or runtime qualification.

The injected [deadline driver](docs/SQ-02-deadline-driver.md) drives the original custody budget while observation reads are idle. This is fake-tested scheduling source, not host qualification or a runnable native task coordinator.

The [asynchronous StopUnit acknowledgement branch](docs/SQ-02-async-stop-acknowledgement.md) is source/fake-tested after known custody. Async start-deadline policy and all real transport/native qualification remain incomplete.

The [pure StopUnit message codec](docs/SQ-02-stop-unit-codec.md) validates supplied message correlation after known custody. It supplies no bus connection or independent InvocationID attestation.

The [conservative startup-operation model](docs/SQ-02-startup-operation.md) separates a retained unresolved operation from a bounded passive caller wait. It has no dispatch port, emits no JobRecord and does not enable unsafe/native startup.

The [known-custody coordinator and readiness map](docs/SQ-02-known-custody-coordinator.md) join the existing observation and deadline pieces after acknowledgement under injected operations. The full task path remains incomplete.

The [source-only startup adoption path](docs/SQ-02-startup-adoption.md) connects an acknowledged operation to the existing session/coordinator through one private lexical core. It preserves original deadline/identity and coordinates local reservations without a second start RPC.

SQ-03 now includes [pure provider metadata decoders](docs/SQ-03-provider-metadata.md) for bounded AGY JSON and Codex JSONL bytes. These seams preserve reported counter provenance and wrapper observations without invoking a provider or determining task outcome. AGY one-shot JSON is the first selected source-only profile; invocation encoding and all runtime qualification remain separate.

The first [AGY source profile](docs/SQ-03-agy-profile.md) prepares fixed-cap, version-matched argument data with original deadlines and `runtime_admitted=false`. It includes no launcher or output collector; native startup stays disabled.

An [injected output collector](docs/SQ-03-output-collector.md) now models bounded AGY chunks, EOF and raw exit with original-deadline and callback-reentrancy guards. It contains no native producer, async pump or custody action.

The [fake task integration path](docs/SQ-06-injected-task-path.md) exercises accepted AGY, ownership, output, artifact and lifecycle interfaces together with explicit synthetic observations. It adds no production runner or runtime qualification.

The [injected source task coordinator](docs/SQ-06-injected-task-coordinator.md) now composes the accepted provider, custody, output, artifact and lifecycle interfaces under one original deadline. It requires explicit admission and quiescence evidence, withholds unrepresentable records and adds no real dispatch or runtime admission.

The additive [Q218 public coding preparation](docs/Q218-source-only-coding.md) supplies source-format collection, injected staging/execution seams and 17 frozen public fixture scenarios. Its initial source-only checkpoint preceded the separately admitted Codex operation described above; that operation does not grant standing authority for another run.

[Q218A bounded source/config preparation](docs/Q218A-source-preparation.md) adds a disabled-by-default explicit native adapter and frozen one-case operation recipe. Provider, syntax and generated-program operations still require the exact scoped operator admission; source/fake tests do not grant it.

[Finite safe decode diagnostics](docs/limited-safe-diagnostics.md) retain bounded rejection codes and validated metadata without raw transport/error retention or weaker validation. This cannot recover the original stopped attempt's cause or reopen it.

[Local rejected-response diagnostics](docs/local-rejected-retention.md) add bounded private capture and exact response lengths, with closed public metadata, original-deadline handling and no raw model-tool access. Historical attempts remain frozen; fresh execution requires the existing scoped gates.

The [Blackjack phase controller](docs/blackjack-controller.md) adds source-only
interpretation ACK, original-deadline accounting and candidate/export separation.
Its injected simulations and inert entrypoint grant no benchmark or desktop
execution admission.

The additive [desktop GJS/GTK4 profile](docs/desktop-profile.md) supplies a
separate source-generation target and prompt. Prospective executable, typelib
and library identities remain private and NOT_QUALIFIED; no desktop launcher
or benchmark admission is enabled.

[Offline software quality roadmap](docs/offline-quality-roadmap.md)
