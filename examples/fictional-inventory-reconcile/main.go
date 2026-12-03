package main

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"sort"
	"strconv"
	"strings"
	"unicode/utf8"
)

type item struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Quantity uint64 `json:"quantity"`
}
type change struct {
	Before item `json:"before"`
	After  item `json:"after"`
}
type report struct {
	Added     []item   `json:"added"`
	Removed   []item   `json:"removed"`
	Changed   []change `json:"changed"`
	Unchanged []item   `json:"unchanged"`
}

func load(path string) (map[string]item, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	if !utf8.Valid(data) {
		return nil, fmt.Errorf("invalid UTF-8")
	}
	reader := csv.NewReader(bytes.NewReader(data))
	reader.FieldsPerRecord = 3
	header, err := reader.Read()
	if err == io.EOF {
		return nil, fmt.Errorf("empty input")
	}
	if err != nil {
		return nil, fmt.Errorf("CSV header: %w", err)
	}
	for i, expected := range []string{"id", "name", "quantity"} {
		if strings.TrimSpace(header[i]) != expected {
			return nil, fmt.Errorf("expected id,name,quantity header")
		}
	}
	items := make(map[string]item)
	for row := 2; ; row++ {
		fields, err := reader.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			return nil, fmt.Errorf("CSV record %d: %w", row, err)
		}
		id, name, quantity := strings.TrimSpace(fields[0]), strings.TrimSpace(fields[1]), strings.TrimSpace(fields[2])
		if id == "" || name == "" {
			return nil, fmt.Errorf("record %d: expected nonempty ID and name", row)
		}
		if _, found := items[id]; found {
			return nil, fmt.Errorf("record %d: duplicate ID %q", row, id)
		}
		if quantity == "" || strings.IndexFunc(quantity, func(r rune) bool { return r < '0' || r > '9' }) >= 0 {
			return nil, fmt.Errorf("record %d: invalid quantity", row)
		}
		count, err := strconv.ParseUint(quantity, 10, 64)
		if err != nil {
			return nil, fmt.Errorf("record %d: invalid quantity", row)
		}
		items[id] = item{id, name, count}
	}
	return items, nil
}

func reconcile(before, after map[string]item) report {
	result := report{Added: []item{}, Removed: []item{}, Changed: []change{}, Unchanged: []item{}}
	ids := make([]string, 0, len(before)+len(after))
	for id := range before {
		ids = append(ids, id)
	}
	for id := range after {
		if _, found := before[id]; !found {
			ids = append(ids, id)
		}
	}
	sort.Strings(ids)
	for _, id := range ids {
		old, had := before[id]
		current, has := after[id]
		switch {
		case !had:
			result.Added = append(result.Added, current)
		case !has:
			result.Removed = append(result.Removed, old)
		case old != current:
			result.Changed = append(result.Changed, change{old, current})
		default:
			result.Unchanged = append(result.Unchanged, current)
		}
	}
	return result
}

func run(args []string, stdout, stderr io.Writer) int {
	if len(args) != 2 {
		fmt.Fprintln(stderr, "Usage: fictional-inventory-reconcile BEFORE.csv AFTER.csv")
		return 2
	}
	before, err := load(args[0])
	if err != nil {
		fmt.Fprintf(stderr, "before: %v\n", err)
		return 1
	}
	after, err := load(args[1])
	if err != nil {
		fmt.Fprintf(stderr, "after: %v\n", err)
		return 1
	}
	data, err := json.Marshal(reconcile(before, after))
	if err != nil {
		fmt.Fprintln(stderr, err)
		return 1
	}
	if _, err = stdout.Write(append(data, '\n')); err != nil {
		fmt.Fprintln(stderr, err)
		return 1
	}
	return 0
}
func main() { os.Exit(run(os.Args[1:], os.Stdout, os.Stderr)) }
