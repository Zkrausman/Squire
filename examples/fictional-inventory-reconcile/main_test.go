package main

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const header = "id,name,quantity\n"

func TestReconcile(t *testing.T) {
	cases := []struct{ name, before, after, want string }{
		{"all states", header + "B,Blue pencils,4\nA,\"Notebook, small\",2\nD,Paper clips,6\n", header + "C,Étoile stickers,3\nD,Paper clips,6\nA,\"Notebook, small\",5\n", `{"added":[{"id":"C","name":"Étoile stickers","quantity":3}],"removed":[{"id":"B","name":"Blue pencils","quantity":4}],"changed":[{"before":{"id":"A","name":"Notebook, small","quantity":2},"after":{"id":"A","name":"Notebook, small","quantity":5}}],"unchanged":[{"id":"D","name":"Paper clips","quantity":6}]}`},
		{"order and exact IDs", header + "z,Old,1\nB,Old,2\nb,Old,3\n", header + "a,New,1\nA,New,2\nÉ,New,3\n", `{"added":[{"id":"A","name":"New","quantity":2},{"id":"a","name":"New","quantity":1},{"id":"É","name":"New","quantity":3}],"removed":[{"id":"B","name":"Old","quantity":2},{"id":"b","name":"Old","quantity":3},{"id":"z","name":"Old","quantity":1}],"changed":[],"unchanged":[]}`},
		{"trim numeric equality and max", " id , name , quantity \r\n x , Name ,0002\r\nY,Max,18446744073709551615\r\n", header + "Y,Max,18446744073709551615\nx,Name,2\n", `{"added":[],"removed":[],"changed":[],"unchanged":[{"id":"Y","name":"Max","quantity":18446744073709551615},{"id":"x","name":"Name","quantity":2}]}`},
		{"both empty lists", header, header, `{"added":[],"removed":[],"changed":[],"unchanged":[]}`},
		{"empty before", header, header + "1,Book,0\n", `{"added":[{"id":"1","name":"Book","quantity":0}],"removed":[],"changed":[],"unchanged":[]}`},
		{"empty after", header + "1,Book,0\n", header, `{"added":[],"removed":[{"id":"1","name":"Book","quantity":0}],"changed":[],"unchanged":[]}`},
		{"name change and multiline quoting", header + "A,\"Old\nName\",2\n", header + "A,\"New \"\"Name\"\"\",2\n", `{"added":[],"removed":[],"changed":[{"before":{"id":"A","name":"Old\nName","quantity":2},"after":{"id":"A","name":"New \"Name\"","quantity":2}}],"unchanged":[]}`},
		{"multiple changed sorted", header + "Z,Old,2\nA,Old,1\n", header + "Z,New,3\nA,New,2\n", `{"added":[],"removed":[],"changed":[{"before":{"id":"A","name":"Old","quantity":1},"after":{"id":"A","name":"New","quantity":2}},{"before":{"id":"Z","name":"Old","quantity":2},"after":{"id":"Z","name":"New","quantity":3}}],"unchanged":[]}`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			paths := writePair(t, tc.before, tc.after)
			var out, err bytes.Buffer
			if code := run(paths, &out, &err); code != 0 || err.Len() != 0 || out.String() != tc.want+"\n" {
				t.Fatalf("exit %d stdout %q stderr %q", code, out.String(), err.String())
			}
			assertInputs(t, paths, tc.before, tc.after)
		})
	}
}

func writePair(t *testing.T, before, after string) []string {
	t.Helper()
	dir := t.TempDir()
	paths := []string{filepath.Join(dir, "before.csv"), filepath.Join(dir, "after.csv")}
	for i, data := range []string{before, after} {
		if err := os.WriteFile(paths[i], []byte(data), 0600); err != nil {
			t.Fatal(err)
		}
	}
	return paths
}
func assertInputs(t *testing.T, paths []string, before, after string) {
	t.Helper()
	for i, want := range []string{before, after} {
		got, err := os.ReadFile(paths[i])
		if err != nil || string(got) != want {
			t.Fatalf("input %d changed: %v", i, err)
		}
	}
}

func TestInvalid(t *testing.T) {
	valid := header + "A,Book,1\n"
	cases := []struct{ name, data, diagnostic string }{
		{"duplicate", header + "A,Book,1\n A ,Other,2\n", "duplicate ID"},
		{"incorrect header", "name,id,quantity\nBook,A,1\n", "expected id,name,quantity header"},
		{"short row", header + "A,Book\n", "CSV"},
		{"extra field", header + "A,Book,1,Extra\n", "CSV"},
		{"empty ID", header + " ,Book,1\n", "nonempty ID and name"},
		{"empty name", header + "A, ,1\n", "nonempty ID and name"},
		{"negative", header + "A,Book,-1\n", "invalid quantity"},
		{"noninteger", header + "A,Book,1.5\n", "invalid quantity"},
		{"overflow", header + "A,Book,18446744073709551616\n", "invalid quantity"},
		{"malformed quote", header + "A,\"Book,1\n", "CSV"},
		{"invalid UTF-8", header + "A,\xff,1\n", "invalid UTF-8"},
		{"empty input", "", "empty input"},
	}
	for _, tc := range cases {
		for _, side := range []int{0, 1} {
			t.Run(tc.name+[]string{"/before", "/after"}[side], func(t *testing.T) {
				data := []string{valid, valid}
				data[side] = tc.data
				paths := writePair(t, data[0], data[1])
				var out, err bytes.Buffer
				code := run(paths, &out, &err)
				if code != 1 || out.Len() != 0 || !strings.Contains(err.String(), tc.diagnostic) || !strings.Contains(err.String(), []string{"before:", "after:"}[side]) {
					t.Fatalf("exit %d stdout %q stderr %q", code, out.String(), err.String())
				}
				assertInputs(t, paths, data[0], data[1])
			})
		}
	}
}
func TestArgumentsAndFileError(t *testing.T) {
	var out, err bytes.Buffer
	if code := run(nil, &out, &err); code != 2 || out.Len() != 0 || !strings.Contains(err.String(), "Usage:") {
		t.Fatalf("wrong arguments: %d %q %q", code, out.String(), err.String())
	}
	out.Reset()
	err.Reset()
	paths := writePair(t, header, header)
	if e := os.Remove(paths[1]); e != nil {
		t.Fatal(e)
	}
	if code := run(paths, &out, &err); code != 1 || out.Len() != 0 || !strings.Contains(err.String(), "after:") {
		t.Fatalf("missing file: %d %q %q", code, out.String(), err.String())
	}
}
