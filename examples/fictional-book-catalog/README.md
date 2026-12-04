# Fictional book catalog

A standalone, human-invoked Python 3 example. It reads a supplied local UTF-8 CSV with or without an initial UTF-8 byte-order mark (BOM), trims surrounding whitespace from header and data fields, and requires `title,author` headers in that order. At least one book record is required, and each record must contain two nonempty fields after trimming. By default, the command prints deterministic JSON with books in input order. File-reading or CSV-content errors produce exit status 1 and no partial summary.

From the repository root, change to the example directory before running the commands:

```sh
cd examples/fictional-book-catalog
python3 catalog.py fictional.csv
python3 catalog.py --by-author fictional.csv
python3 catalog.py --normalized-csv fictional.csv
python3 catalog.py --count-only fictional.csv
python3 catalog.py --sort title fictional.csv
python3 catalog.py --sort title --limit 2 fictional.csv
python3 catalog.py --sort title --offset 1 --limit 2 fictional.csv
python3 catalog.py --author-filter "reed" fictional.csv
python3 catalog.py --title-filter "moon" --author-filter "reed" fictional.csv
python3 test_catalog.py
```

The optional `--by-author` flag instead prints a JSON object with a total
`count` and an `authors` array of author names and book-entry counts. It groups
by exact trimmed author text, preserves case and Unicode distinctions, counts
duplicate rows separately, and sorts author groups in Unicode code-point order.

The optional `--normalized-csv` flag instead emits UTF-8 CSV without an added BOM, with the fixed
`title,author` header, trimmed fields, original row order by default and duplicate rows
preserved. Record separators are CRLF, including the final record; standard
CSV quoting preserves delimiters, quotations and embedded line breaks in
fields. Normalized content goes to stdout; the command creates no output file
and does not change the input.
The optional `--count-only` flag prints only the decimal number of selected
book entries followed by a newline. Duplicate rows count separately. No
matches print `0` successfully, but empty or header-only input remains invalid.

The three optional modes are mutually exclusive. All four modes use the same
full-input validation; the default JSON and author-count output are unchanged.

Use `--author-filter TEXT` with any output mode to keep book entries whose
trimmed author contains the supplied literal text, ignoring case using Unicode
case folding. The query is not trimmed or Unicode-normalized; an empty query
matches all authors. It is not a regular expression. Matching preserves the
original author spelling, row order and duplicates; author counts still group
and sort by exact author text. The entire input must be valid, even when a
record would not match. No match is successful: JSON reports count zero with
an empty array, normalized CSV prints only its header and CRLF, or count-only
prints zero.
The command never edits the input file.

Use `--title-filter TEXT` to match the trimmed title with the same literal,
case-folded substring rules, including empty queries and literal whitespace.
When both filters are supplied, a record must match both (AND). All four
output modes operate on the same selected records, retaining the existing
order, grouping, spelling, duplicates, no-match behavior and full-input
validation.

Use `--sort title` or `--sort author` to order selected book rows in JSON
or normalized CSV. Sorting is ascending by the Unicode case-folded field's
code-point order, not locale collation. Equal keys retain their supplied
order; original spelling and duplicates are preserved. Both filters apply
before sorting. Without this option, records retain supplied order.
Author-group ordering and count-only totals are unaffected.

Use `--limit N` to preview at most N selected book rows in default JSON or
normalized CSV, after both filters and optional sorting. N is a nonnegative
integer; zero produces an empty books array or header-only CSV, and a limit
larger than the number of matches returns all matches. The JSON count is the
number of rows actually returned. The full input must still be valid.
Combining the limit with `--count-only` or `--by-author` is rejected with
exit status 2 so preview counts cannot be mistaken for totals. Omitting the
limit preserves the prior output.

Use `--offset N` to skip N selected book rows in default JSON or normalized
CSV, after both filters and optional stable sorting but before `--limit`.
N is a nonnegative integer. Zero skips nothing; an offset at or beyond the
selected row count returns an empty books array or header-only CSV. JSON
`count` reports only the returned rows. Full-input validation still applies,
and combining an explicit offset with `--count-only` or `--by-author` is
rejected with exit status 2.

The original seven fixed test cases cover trimming, a quoted comma, an incorrect header, a missing field, empty input, an unterminated quoted field, and header-only input. Five additional fixed cases cover header whitespace, reversed headers, multiple records in input order, a valid record followed by an invalid record (no partial output), and non-ASCII UTF-8 text. Tests use temporary local files; the five additional cases also compare exact stdout and stderr bytes, including newlines. Ten author-summary regression cases check exact outputs, author counting and ordering, invalid input, and unchanged default mode. Fifteen normalized-CSV regression cases check exact content bytes, quoting, line endings, Unicode, existing mode compatibility and invalid input; the conflicting-options case checks exit status, empty stdout, and a diagnostic substring. Five UTF-8-signature regression cases check all three modes, rejection of incorrect headers, and preservation of an interior U+FEFF field character. Three extra-column cases check all output modes. Twelve author-filter cases check literal matching, Unicode case folding, punctuation, no matches, order, grouping, duplicates and full-input validation. Twelve title-filter cases cover all three output modes, combined filtering, Unicode, quoted fields, empty queries and invalid unselected records. Eleven count-only cases cover counts, filtering, invalid input, option conflicts and help. Eleven sorting cases cover stable ties, Unicode, combined filtering, output modes and invalid input. Fourteen preview-limit cases cover filtering, sorting, zero and oversized limits, validation and option conflicts.

Scope: small fictional catalogs, Python standard library. No integration with Squire, external services, runtime, agent, or benchmark systems. The CSV parser uses Python's strict CSV mode; the example does not claim comprehensive validation for every CSV dialect. The initial seven cases passed through the CLI using /dev/stdin in a read-only environment. The committed temporary-file test script was subsequently executed locally with Python 3.14.4 against the unchanged catalog implementation, and all seven cases passed. A subsequent local Python 3.14.4 run of the expanded suite passed all twelve cases. The author-summary extension subsequently passed all twenty-two fixed cases locally with Python 3.14.4. The normalized-CSV extension subsequently passed all thirty-seven fixed cases locally with Python 3.14.4. The UTF-8-signature repair subsequently passed all forty-two fixed cases locally with Python 3.14.4.
