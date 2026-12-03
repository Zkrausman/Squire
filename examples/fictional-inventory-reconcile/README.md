# Fictional inventory reconciliation

Compare two explicitly supplied local UTF-8 CSV lists of fictional inventory.
This standalone human-invoked Go example uses only the standard library.
From this directory, with Go installed:

```sh
go build -o /tmp/fictional-inventory-reconcile main.go
/tmp/fictional-inventory-reconcile before.csv after.csv
go test main.go main_test.go
```

Each input must have exactly the header `id,name,quantity` (surrounding
whitespace is trimmed). Each row has exactly three fields. IDs and names
must be nonempty after trimming; IDs are exact, case-sensitive strings unique
within each input. Quantity is an unsigned decimal integer (ASCII digits,
0 through 18446744073709551615); leading zeros are allowed. Header-only
lists are valid; completely empty input is invalid. UTF-8 without a BOM,
standard Go CSV quoting, LF or CRLF, and quoted commas/newlines are supported;
blank physical lines are ignored by the CSV reader. No other CSV dialect
is promised.

The command emits one JSON object with arrays `added`, `removed`,
`changed`, and `unchanged`. Added and removed entries contain the item
from the corresponding input. Changed entries contain `before` and
`after` objects for the same ID when name or numeric quantity differs.
Unchanged entries contain the item from the after input. Every array is
sorted by exact ID (UTF-8 byte order), independent of input order. Empty
arrays are explicit. Whitespace trimming and numeric equality are part of
the comparison; no Unicode normalization is performed.

Both inputs are fully validated before any output. Invalid contents or file
errors exit 1 with a diagnostic on stderr and empty stdout; wrong argument
count exits 2. Inputs remain unchanged. This is a small fictional example,
not an installed Squire feature, execution workflow or benchmark; no external
services, dependencies or network access are needed.
