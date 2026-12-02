# Fictional book catalog

A standalone, human-invoked Python 3 example. It reads a supplied local UTF-8 CSV, trims surrounding whitespace from header and data fields, and requires `title,author` headers in that order. At least one book record is required, and each record must contain two nonempty fields after trimming. By default, the command prints deterministic JSON with books in input order. File-reading or CSV-content errors produce exit status 1 and no partial summary.

From the repository root, change to the example directory before running the commands:

```sh
cd examples/fictional-book-catalog
python3 catalog.py fictional.csv
python3 catalog.py --by-author fictional.csv
python3 test_catalog.py
```

The optional `--by-author` flag instead prints a JSON object with a total
`count` and an `authors` array of author names and book-entry counts. It groups
by exact trimmed author text, preserves case and Unicode distinctions, counts
duplicate rows separately, and sorts author groups in Unicode code-point order.
The same full-input validation applies in both modes; the default output
is unchanged.

The original seven fixed test cases cover trimming, a quoted comma, an incorrect header, a missing field, empty input, an unterminated quoted field, and header-only input. Five additional fixed cases cover header whitespace, reversed headers, multiple records in input order, a valid record followed by an invalid record (no partial output), and non-ASCII UTF-8 text. Tests use temporary local files; the five additional cases also compare exact stdout and stderr bytes, including newlines. Ten author-summary regression cases check exact outputs, author counting and ordering, invalid input, and unchanged default mode.

Scope: small fictional catalogs, Python standard library. No integration with Squire, external services, runtime, agent, or benchmark systems. The CSV parser uses Python's strict CSV mode; the example does not claim comprehensive validation for every CSV dialect. The initial seven cases passed through the CLI using /dev/stdin in a read-only environment. The committed temporary-file test script was subsequently executed locally with Python 3.14.4 against the unchanged catalog implementation, and all seven cases passed. A subsequent local Python 3.14.4 run of the expanded suite passed all twelve cases. The author-summary extension subsequently passed all twenty-two fixed cases locally with Python 3.14.4.
