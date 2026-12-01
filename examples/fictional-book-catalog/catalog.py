"""Read and summarize a fictional book catalog CSV."""
import argparse
import csv
import json
import sys


def summarize(path):
    with open(path, encoding="utf-8", newline="") as source:
        reader = csv.reader(source, strict=True)
        header = next(reader, None)
        if header is None:
            raise ValueError("empty input")
        if [field.strip() for field in header] != ["title", "author"]:
            raise ValueError("expected title,author headers")
        books = []
        for row in reader:
            if len(row) != 2 or any(not field.strip() for field in row):
                raise ValueError(f"line {reader.line_num}: expected two nonempty fields")
            title, author = (field.strip() for field in row)
            books.append({"title": title, "author": author})
        if not books:
            raise ValueError("no book rows")
        return {"count": len(books), "books": books}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", help="Local UTF-8 CSV file")
    args = parser.parse_args()
    try:
        result = summarize(args.path)
    except (OSError, UnicodeError, csv.Error, ValueError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1
    print(json.dumps(result, ensure_ascii=True, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
