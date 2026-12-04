"""Read and summarize a fictional book catalog CSV."""
import argparse
import csv
import io
import json
import sys
from collections import Counter


def summarize(path):
    with open(path, encoding="utf-8-sig", newline="") as source:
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


def summarize_authors(catalog):
    counts = Counter(book["author"] for book in catalog["books"])
    return {"count": catalog["count"], "authors": [
        {"author": author, "count": count} for author, count in sorted(counts.items())
    ]}


def normalized_csv(catalog):
    output = io.StringIO(newline="")
    writer = csv.writer(output, lineterminator="\r\n")
    writer.writerow(["title", "author"])
    writer.writerows((book["title"], book["author"]) for book in catalog["books"])
    return output.getvalue().encode("utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--by-author", action="store_true", help="Summarize book-entry counts by author")
    modes.add_argument("--normalized-csv", action="store_true", help="Print the validated catalog as normalized CSV")
    modes.add_argument("--count-only", action="store_true", help="Print only the selected book-entry count")
    parser.add_argument("--author-filter", metavar="TEXT", help="Keep authors containing literal text, ignoring case")
    parser.add_argument("--title-filter", metavar="TEXT", help="Keep titles containing literal text, ignoring case")
    parser.add_argument("--sort", choices=("title", "author"), help="Sort selected rows by case-insensitive title or author")
    parser.add_argument("--offset", type=int, metavar="N", help="Skip N selected book rows (nonnegative)")
    parser.add_argument("--limit", type=int, metavar="N", help="Preview at most N selected book rows (nonnegative)")
    parser.add_argument("path", help="Local UTF-8 CSV file")
    args = parser.parse_args()
    if args.offset is not None:
        if args.offset < 0:
            parser.error("--offset must be nonnegative")
        if args.count_only or args.by_author:
            parser.error("--offset cannot be combined with --count-only or --by-author")
    if args.limit is not None:
        if args.limit < 0:
            parser.error("--limit must be nonnegative")
        if args.count_only or args.by_author:
            parser.error("--limit cannot be combined with --count-only or --by-author")
    try:
        result = summarize(args.path)
    except (OSError, UnicodeError, csv.Error, ValueError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1
    if args.author_filter is not None:
        query = args.author_filter.casefold()
        books = [book for book in result["books"] if query in book["author"].casefold()]
        result = {"count": len(books), "books": books}
    if args.title_filter is not None:
        query = args.title_filter.casefold()
        books = [book for book in result["books"] if query in book["title"].casefold()]
        result = {"count": len(books), "books": books}
    if args.sort is not None:
        result["books"] = sorted(result["books"], key=lambda book: book[args.sort].casefold())
    if args.offset is not None:
        books = result["books"][args.offset:]
        result = {"count": len(books), "books": books}
    if args.limit is not None:
        books = result["books"][:args.limit]
        result = {"count": len(books), "books": books}
    if args.count_only:
        print(result["count"])
        return 0
    if args.normalized_csv:
        sys.stdout.buffer.write(normalized_csv(result))
        return 0
    if args.by_author:
        result = summarize_authors(result)
    print(json.dumps(result, ensure_ascii=True, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
