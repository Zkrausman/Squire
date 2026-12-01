# Static software quality report — example and template

**Rubric version:** 1.0  
**Scope:** Simple deterministic, offline, non-agent software artifacts. This human-facing document is illustrative only; it is not an evaluation of Squire or any actual implementation. It excludes agent evaluation, runtime execution or operations, automation, security fixtures, and capability optimization.

## Reference rubric

| Criterion | Weight | Assessment |
|---|---:|---|
| Functional correctness | 60% | Observed outputs match predefined expectations. |
| Repeatability | 20% | Identical inputs produce identical outputs across repeated evaluations. |
| Documentation clarity | 10% | Inputs, outputs, and intended behavior are clearly described. |
| Limitations disclosure | 10% | Unsupported inputs, assumptions, and known restrictions are documented. |

Rating scale: 0 = unmet; 1 = partially met; 2 = fully met. Use **Unknown** when evidence is unavailable. Unknown ratings prevent calculation of a complete overall score. Cost and elapsed time are separate, unscored fields.

## Illustrative report

**Artifact reference:** Fictional offline utilities v1.0 (invented reference, not a real release).  
**Evidence:** Manual arithmetic expectations and explicitly fictional example results only. No software executed, and no implementation assessed.

| Artifact | Input | Expected result | Observed result | Status |
|---|---|---|---|---|
| Arithmetic addition | `2 + 3` | `5` | Not observed (manual arithmetic expectation only) | Not executed |
| Arithmetic addition | `-4 + 4` | `0` | Not observed (manual arithmetic expectation only) | Not executed |
| Text trimming | `"  Hello  "` | `"Hello"` | `"Hello"` (fictional example—not observed) | Illustrative only |
| CSV field-count validation | Header `name,age`; row `Ada,30` | Valid | Valid (fictional example—not observed) | Illustrative only |
| CSV field-count validation | Header `name,age`; row `Ada` | Invalid: missing field | Invalid (fictional example—not observed) | Illustrative only |

### Assessment

| Criterion | Rating | Notes |
|---|---|---|
| Functional correctness | Unknown | No actual implementation evaluated. |
| Repeatability | Unknown | No repeated evaluations performed. |
| Documentation clarity | Unknown | Implementation documentation unavailable. |
| Limitations disclosure | Unknown | Implementation limitations unverified. |
| Cost | Unknown | Not measured. |
| Elapsed time | Unknown | Not measured. |

**Overall score:** Not established.

**Illustrative limitations:** Arithmetic expectations concern integer addition only. Text trimming assumes leading/trailing spaces only. CSV examples concern matching field counts only, not quoting, encoding, or other CSV semantics. None establishes actual implementation behavior or performance.

## Reusable human-facing report template

- Artifact:
- Reference version:
- Rubric version: 1.0
- Evaluation date:
- Evidence type: Actual / Manual expectation / Illustrative

### Example table (blank)

| ID | Input | Expected | Observed | Status |
|---|---|---|---|---|
| | | | | |

### Assessment fields

- Functional correctness:
- Repeatability:
- Documentation clarity:
- Limitations disclosure:
- Cost: Unknown unless measured
- Elapsed time: Unknown unless measured
- Overall score: Not established unless fully supported

### Limitations fields

- Supported input scope:
- Untested cases:
- Assumptions:
- Evidence gaps:

### Conclusion

State only findings supported by the recorded evidence.

**Evidence provenance:** Preserve the artifact reference version, exact inputs, expectations, conditions, and evidence type. Never present fictional examples or manual expectations as verified implementation behavior.
