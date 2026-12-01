# Fictional book catalog

A standalone human-invoked Python 3 example. It reads only the supplied local UTF-8 CSV, requires headers `title,author` in that order, trims each field, and prints deterministic JSON in input order. The command exits 1 with an error on invalid input; it prints no partial summary.

```sh
python3 catalog.py fictional.csv
python3 test_catalog.py
```

The seven fixed test cases cover trimming, a quoted comma, a missing header, a missing field, empty input, an unterminated quoted field, and header-only input. Tests use temporary local files.

Scope: small fictional catalogs, Python standard library. No integration with Squire, external services, runtime, agent, or benchmark systems. The CSV parser uses Python's strict CSV mode; the example does not claim comprehensive validation for every CSV dialect. The initial seven cases passed through the CLI using /dev/stdin in a read-only environment. The committed temporary-file test script has not yet been executed in a writable environment.
