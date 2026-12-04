import subprocess
import sys

from pathlib import Path
from tempfile import TemporaryDirectory

APP = Path(__file__).with_name('catalog.py')
CASES = [
    ("trim", "title,author\n  Moon Garden  , Ada Reed \n", 0, '{"books": [{"author": "Ada Reed", "title": "Moon Garden"}], "count": 1}', ""),
    ("quoted comma", 'title,author\n"Stars, Again",Mira Vale\n', 0, '{"books": [{"author": "Mira Vale", "title": "Stars, Again"}], "count": 1}', ""),
    ("missing header", "book,author\nMoon Garden,Ada Reed\n", 1, "", "Error: expected title,author headers"),
    ("missing field", "title,author\nMoon Garden,\n", 1, "", "Error: line 2: expected two nonempty fields"),
    ("empty input", "", 1, "", "Error: empty input"),
    ("malformed CSV", 'title,author\n"Moon Garden,Ada Reed\n', 1, "", "Error: unexpected end of data"),
    ("header only", "title,author\n", 1, "", "Error: no book rows"),
]
for name, data, code, output, error in CASES:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_text(data, encoding="utf-8")
        run = subprocess.run([sys.executable, "-B", str(APP), str(path)], text=True, capture_output=True)
    assert (run.returncode, run.stdout.rstrip("\n"), run.stderr.rstrip("\n")) == (code, output, error), (name, run)
    print(name, "PASS", run.returncode, repr(run.stdout), repr(run.stderr))

# Additional fixed cases: compare exact stdout/stderr bytes, including newlines.
ADDITIONAL_CASES = [
    ('trim header fields', '  title \t, author  \nMoon Garden,Ada Reed\n', 0, '{"books": [{"author": "Ada Reed", "title": "Moon Garden"}], "count": 1}\n', ''),
    ('reversed headers', 'author,title\nAda Reed,Moon Garden\n', 1, '', 'Error: expected title,author headers\n'),
    ('multiple records preserve input order', 'title,author\nZebra Atlas,Zoe Reed\nAmber Road,Ada Vale\n', 0, '{"books": [{"author": "Zoe Reed", "title": "Zebra Atlas"}, {"author": "Ada Vale", "title": "Amber Road"}], "count": 2}\n', ''),
    ('invalid later record produces no partial output', 'title,author\nMoon Garden,Ada Reed\nStars Again,\n', 1, '', 'Error: line 3: expected two nonempty fields\n'),
    ('UTF-8 non-ASCII fields', 'title,author\nCafé Notes,René Vale\n', 0, '{"books": [{"author": "Ren\\u00e9 Vale", "title": "Caf\\u00e9 Notes"}], "count": 1}\n', ''),
]
for name, data, code, output, error in ADDITIONAL_CASES:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(data.encode("utf-8"))
        run = subprocess.run([sys.executable, "-B", str(APP), str(path)], capture_output=True)
    assert (run.returncode, run.stdout, run.stderr) == (code, output.encode("utf-8"), error.encode("utf-8")), (name, run)
    print(name, "PASS", run.returncode, repr(run.stdout.decode("utf-8")), repr(run.stderr.decode("utf-8")))

# Fixed author-summary cases, including exact default-mode compatibility.
AUTHOR_CASES = [
    ('single author', 'title,author\nMoon Garden,Ada Reed\n', ['--by-author'], 0, '{"authors": [{"author": "Ada Reed", "count": 1}], "count": 1}\n', ''),
    ('distinct author order and repeat count', 'title,author\nStars,Mira Vale\nMoon,Ada Reed\nSky,Mira Vale\n', ['--by-author'], 0, '{"authors": [{"author": "Ada Reed", "count": 1}, {"author": "Mira Vale", "count": 2}], "count": 3}\n', ''),
    ('trimmed authors coalesce and duplicate rows count', 'title,author\nMoon,Ada Reed\nMoon, Ada Reed \n', ['--by-author'], 0, '{"authors": [{"author": "Ada Reed", "count": 2}], "count": 2}\n', ''),
    ('case remains distinct', 'title,author\nStars,ada reed\nMoon,Ada Reed\n', ['--by-author'], 0, '{"authors": [{"author": "Ada Reed", "count": 1}, {"author": "ada reed", "count": 1}], "count": 2}\n', ''),
    ('Unicode author order and ASCII escaping', 'title,author\nNotes,Élaine Vale\nAtlas,Zed Reed\n', ['--by-author'], 0, '{"authors": [{"author": "Zed Reed", "count": 1}, {"author": "\\u00c9laine Vale", "count": 1}], "count": 2}\n', ''),
    ('quoted comma in author', 'title,author\nMoon,"Reed, Ada"\n', ['--by-author'], 0, '{"authors": [{"author": "Reed, Ada", "count": 1}], "count": 1}\n', ''),
    ('valid row then invalid means no partial summary', 'title,author\nMoon,Ada Reed\nStars,\n', ['--by-author'], 1, '', 'Error: line 3: expected two nonempty fields\n'),
    ('header only remains invalid', 'title,author\n', ['--by-author'], 1, '', 'Error: no book rows\n'),
    ('empty input remains invalid', '', ['--by-author'], 1, '', 'Error: empty input\n'),
    ('default invocation exact backward compatibility', 'title,author\nStars,Mira Vale\nMoon,Ada Reed\n', [], 0, '{"books": [{"author": "Mira Vale", "title": "Stars"}, {"author": "Ada Reed", "title": "Moon"}], "count": 2}\n', ''),
]
for name, data, options, code, output, error in AUTHOR_CASES:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(data.encode("utf-8"))
        run = subprocess.run([sys.executable, "-B", str(APP), *options, str(path)], capture_output=True)
    assert (run.returncode, run.stdout, run.stderr) == (code, output.encode("utf-8"), error.encode("utf-8")), (name, run)
    print("author summary:", name, "PASS", run.returncode, repr(run.stdout.decode("utf-8")), repr(run.stderr.decode("utf-8")))

# Fixed normalized-CSV and existing-mode compatibility cases.
NORMALIZED_CASES = [
    ('basic rows', 'title,author\nMoon Garden,Ada Reed\nStars Again,Mira Vale\n', ['--normalized-csv'], 0, 'title,author\r\nMoon Garden,Ada Reed\r\nStars Again,Mira Vale\r\n', '', None),
    ('trim header and data fields', ' title , author \n Moon Garden , Ada Reed \n', ['--normalized-csv'], 0, 'title,author\r\nMoon Garden,Ada Reed\r\n', '', None),
    ('quoted comma', 'title,author\n"Stars, Again",Mira Vale\n', ['--normalized-csv'], 0, 'title,author\r\n"Stars, Again",Mira Vale\r\n', '', None),
    ('escaped quotation marks', 'title,author\n"The ""Blue"" Book",Jane Doe\n', ['--normalized-csv'], 0, 'title,author\r\n"The ""Blue"" Book",Jane Doe\r\n', '', None),
    ('embedded LF in quoted title', 'title,author\n"The Long\nJourney",Alex Reed\n', ['--normalized-csv'], 0, 'title,author\r\n"The Long\nJourney",Alex Reed\r\n', '', None),
    ('embedded CR in quoted title', 'title,author\r\n"The Long\rJourney",Alex Reed\r\n', ['--normalized-csv'], 0, 'title,author\r\n"The Long\rJourney",Alex Reed\r\n', '', None),
    ('UTF-8 Unicode retained', 'title,author\nCafé Notes,René Vale\n', ['--normalized-csv'], 0, 'title,author\r\nCafé Notes,René Vale\r\n', '', None),
    ('CRLF and missing final newline', 'title,author\r\nMoon Garden,Ada Reed', ['--normalized-csv'], 0, 'title,author\r\nMoon Garden,Ada Reed\r\n', '', None),
    ('preserve duplicate rows and order', 'title,author\nZebra Atlas,Zoe Reed\nAmber Road,Ada Vale\nZebra Atlas,Zoe Reed\n', ['--normalized-csv'], 0, 'title,author\r\nZebra Atlas,Zoe Reed\r\nAmber Road,Ada Vale\r\nZebra Atlas,Zoe Reed\r\n', '', None),
    ('invalid later row no output', 'title,author\nMoon Garden,Ada Reed\nStars Again,\n', ['--normalized-csv'], 1, '', 'Error: line 3: expected two nonempty fields\n', None),
    ('header only remains invalid', 'title,author\n', ['--normalized-csv'], 1, '', 'Error: no book rows\n', None),
    ('empty input remains invalid', '', ['--normalized-csv'], 1, '', 'Error: empty input\n', None),
    ('default JSON unaffected', 'title,author\nMoon Garden,Ada Reed\n', [], 0, '{"books": [{"author": "Ada Reed", "title": "Moon Garden"}], "count": 1}\n', '', None),
    ('author summary unaffected', 'title,author\nMoon Garden,Ada Reed\n', ['--by-author'], 0, '{"authors": [{"author": "Ada Reed", "count": 1}], "count": 1}\n', '', None),
    ('mutually exclusive modes', 'title,author\nMoon Garden,Ada Reed\n', ['--by-author', '--normalized-csv'], 2, '', None, 'argument --normalized-csv: not allowed with argument --by-author'),
]
for name, data, options, code, output, error, error_contains in NORMALIZED_CASES:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(data.encode("utf-8"))
        run = subprocess.run([sys.executable, "-B", str(APP), *options, str(path)], capture_output=True)
    assert (run.returncode, run.stdout) == (code, output.encode("utf-8")), (name, run)
    if error_contains is not None:
        assert error_contains.encode("utf-8") in run.stderr, (name, run)
    else:
        assert run.stderr == error.encode("utf-8"), (name, run)
    print("normalized CSV:", name, "PASS", run.returncode, repr(run.stdout.decode("utf-8")), repr(run.stderr.decode("utf-8")))

# Fixed optional UTF-8 signature compatibility regressions.
BOM_CASES = [
    ('BOM-prefixed valid default JSON', '\ufefftitle,author\nMoon Garden,Ada Reed\n', [], 0, '{"books": [{"author": "Ada Reed", "title": "Moon Garden"}], "count": 1}\n', ''),
    ('BOM-prefixed author counts', '\ufefftitle,author\nMoon Garden,Ada Reed\n', ['--by-author'], 0, '{"authors": [{"author": "Ada Reed", "count": 1}], "count": 1}\n', ''),
    ('BOM-prefixed normalized CSV', '\ufefftitle,author\nMoon Garden,Ada Reed\n', ['--normalized-csv'], 0, 'title,author\r\nMoon Garden,Ada Reed\r\n', ''),
    ('BOM does not validate wrong headers', '\ufeffbook,author\nMoon Garden,Ada Reed\n', [], 1, '', 'Error: expected title,author headers\n'),
    ('interior U+FEFF field text preserved', '\ufefftitle,author\nMoon \ufeffGarden,Ada Reed\n', [], 0, '{"books": [{"author": "Ada Reed", "title": "Moon \\ufeffGarden"}], "count": 1}\n', ''),
]
for name, data, options, code, output, error in BOM_CASES:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(data.encode("utf-8"))
        run = subprocess.run([sys.executable, "-B", str(APP), *options, str(path)], capture_output=True)
    assert (run.returncode, run.stdout, run.stderr) == (code, output.encode("utf-8"), error.encode("utf-8")), (name, run)
    print("UTF-8 signature:", name, "PASS", run.returncode, repr(run.stdout.decode("utf-8")), repr(run.stderr.decode("utf-8")))

# A later record with extra columns must fail before any mode emits output.
for options in ([], ["--by-author"], ["--normalized-csv"]):
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(b"title,author\nMoon Garden,Ada Reed\nStars Again,Mira Vale,Extra\n")
        run = subprocess.run([sys.executable, "-B", str(APP), *options, str(path)], capture_output=True)
    expected = (1, b"", b"Error: line 3: expected two nonempty fields\n")
    assert (run.returncode, run.stdout, run.stderr) == expected, (options, run)
    print("extra column:", options or ["default"], "PASS", run.returncode, repr(run.stdout), repr(run.stderr))

# Fixed author-filter cases: exact bytes, including no-match and full validation.
FILTER_DATA = 'title,author\nMoon, Mira Vale \nStars,Ada Reed\nAtlas,mira vale\nMoon,Mira Vale\n'
AUTHOR_FILTER_CASES = [
    ('partial case-insensitive matches and duplicates', FILTER_DATA, 'MiRa', [], 0, '{"books": [{"author": "Mira Vale", "title": "Moon"}, {"author": "mira vale", "title": "Atlas"}, {"author": "Mira Vale", "title": "Moon"}], "count": 3}\n', ''),
    ('no match JSON', FILTER_DATA, 'Nobody', [], 0, '{"books": [], "count": 0}\n', ''),
    ('no match author counts', FILTER_DATA, 'Nobody', ['--by-author'], 0, '{"authors": [], "count": 0}\n', ''),
    ('no match normalized CSV', FILTER_DATA, 'Nobody', ['--normalized-csv'], 0, 'title,author\r\n', ''),
    ('casefold Unicode', 'title,author\nNotes,Straße\nAtlas,Other\n', 'STRASSE', [], 0, '{"books": [{"author": "Stra\\u00dfe", "title": "Notes"}], "count": 1}\n', ''),
    ('quoted author literal punctuation', 'title,author\nNotes,"Reed, Ada"\nAtlas,Reed Ada\n', ', A', ['--normalized-csv'], 0, 'title,author\r\nNotes,"Reed, Ada"\r\n', ''),
    ('literal pattern characters', 'title,author\nNotes,Ada [Reed]\nAtlas,Ada Reed\n', '[REED]', [], 0, '{"books": [{"author": "Ada [Reed]", "title": "Notes"}], "count": 1}\n', ''),
    ('group sorting and spelling unchanged', FILTER_DATA, 'vale', ['--by-author'], 0, '{"authors": [{"author": "Mira Vale", "count": 2}, {"author": "mira vale", "count": 1}], "count": 3}\n', ''),
    ('normalized order and duplicates', FILTER_DATA, 'vale', ['--normalized-csv'], 0, 'title,author\r\nMoon,Mira Vale\r\nAtlas,mira vale\r\nMoon,Mira Vale\r\n', ''),
    ('empty query matches all', 'title,author\nMoon,Ada Reed\n', '', [], 0, '{"books": [{"author": "Ada Reed", "title": "Moon"}], "count": 1}\n', ''),
    ('query whitespace is literal', 'title,author\nMoon,Ada Reed\n', ' Ada', [], 0, '{"books": [], "count": 0}\n', ''),
    ('invalid unselected row still fails', 'title,author\nMoon,Ada Reed\nStars,\n', 'Ada', ['--normalized-csv'], 1, '', 'Error: line 3: expected two nonempty fields\n'),
]
for name, data, query, options, code, output, error in AUTHOR_FILTER_CASES:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(data.encode("utf-8"))
        run = subprocess.run([sys.executable, "-B", str(APP), *options, "--author-filter", query, str(path)], capture_output=True)
    assert (run.returncode, run.stdout, run.stderr) == (code, output.encode("utf-8"), error.encode("utf-8")), (name, run)
    print("author filter:", name, "PASS", run.returncode, repr(run.stdout), repr(run.stderr))

# Title selection and intersection with the existing author selection.
TITLE_DATA = 'title,author\nMoon Garden,Mira Vale\nStars,Ada Reed\nMoon Atlas,Ada Reed\nMoon Garden,Mira Vale\n'
TITLE_FILTER_CASES = [
    ('title case-insensitive order and duplicates', TITLE_DATA, 'mOoN', [], 0, '{"books": [{"author": "Mira Vale", "title": "Moon Garden"}, {"author": "Ada Reed", "title": "Moon Atlas"}, {"author": "Mira Vale", "title": "Moon Garden"}], "count": 3}\n', ''),
    ('combined AND default', TITLE_DATA, 'moon', ['--author-filter', 'MIRA'], 0, '{"books": [{"author": "Mira Vale", "title": "Moon Garden"}, {"author": "Mira Vale", "title": "Moon Garden"}], "count": 2}\n', ''),
    ('combined AND authors', TITLE_DATA, 'moon', ['--author-filter', 'ada', '--by-author'], 0, '{"authors": [{"author": "Ada Reed", "count": 1}], "count": 1}\n', ''),
    ('combined AND normalized CSV', TITLE_DATA, 'garden', ['--author-filter', 'vale', '--normalized-csv'], 0, 'title,author\r\nMoon Garden,Mira Vale\r\nMoon Garden,Mira Vale\r\n', ''),
    ('no match default', TITLE_DATA, 'Ocean', [], 0, '{"books": [], "count": 0}\n', ''),
    ('no match intersection authors', TITLE_DATA, 'stars', ['--author-filter', 'mira', '--by-author'], 0, '{"authors": [], "count": 0}\n', ''),
    ('no match intersection CSV', TITLE_DATA, 'stars', ['--author-filter', 'mira', '--normalized-csv'], 0, 'title,author\r\n', ''),
    ('Unicode casefold', 'title,author\nStraße Notes,Ada Reed\nAtlas,Mira Vale\n', 'STRASSE', [], 0, '{"books": [{"author": "Ada Reed", "title": "Stra\\u00dfe Notes"}], "count": 1}\n', ''),
    ('quoted literal punctuation', 'title,author\n"Stars, Again",Ada Reed\nStars Again,Mira Vale\n', ', AGAIN', ['--normalized-csv'], 0, 'title,author\r\n"Stars, Again",Ada Reed\r\n', ''),
    ('empty query preserves author filter', TITLE_DATA, '', ['--author-filter', 'ada'], 0, '{"books": [{"author": "Ada Reed", "title": "Stars"}, {"author": "Ada Reed", "title": "Moon Atlas"}], "count": 2}\n', ''),
    ('query whitespace literal', TITLE_DATA, ' Moon', [], 0, '{"books": [], "count": 0}\n', ''),
    ('unselected malformed record fails', 'title,author\nMoon,Ada Reed\n"Stars,Mira Vale\n', 'moon', ['--author-filter', 'ada'], 1, '', 'Error: unexpected end of data\n'),
]
for name, data, query, options, code, output, error in TITLE_FILTER_CASES:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(data.encode("utf-8"))
        run = subprocess.run([sys.executable, "-B", str(APP), *options, "--title-filter", query, str(path)], capture_output=True)
    assert (run.returncode, run.stdout, run.stderr) == (code, output.encode("utf-8"), error.encode("utf-8")), (name, run)
    print("title filter:", name, "PASS", run.returncode, repr(run.stdout), repr(run.stderr))

# Fixed count-only cases and CLI help/option compatibility.
COUNT_CASES = [
    ('unfiltered duplicates count', 'title,author\nMoon,Ada\nStars,Mira\nMoon,Ada\n', [], 0, b'3\n', b''),
    ('no matches', 'title,author\nMoon,Ada\n', ['--title-filter', 'Stars'], 0, b'0\n', b''),
    ('Unicode combined filters', 'title,author\nStraße,René\nStraße,Ada\nMoon,René\nStraße,René\n', ['--title-filter', 'STRASSE', '--author-filter', 'RENÉ'], 0, b'2\n', b''),
    ('author filter alone', 'title,author\nMoon,Ada\nStars,Mira\n', ['--author-filter', 'ADA'], 0, b'1\n', b''),
    ('empty queries select all', 'title,author\nMoon,Ada\nStars,Mira\n', ['--title-filter', '', '--author-filter', ''], 0, b'2\n', b''),
    ('empty input invalid', '', [], 1, b'', b'Error: empty input\n'),
    ('header only invalid', 'title,author\n', [], 1, b'', b'Error: no book rows\n'),
    ('invalid nonmatching row', 'title,author\nMoon,Ada\nStars,\n', ['--title-filter', 'moon'], 1, b'', b'Error: line 3: expected two nonempty fields\n'),
]
for name, data, options, code, output, error in COUNT_CASES:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(data.encode("utf-8"))
        run = subprocess.run([sys.executable, "-B", str(APP), "--count-only", *options, str(path)], capture_output=True)
    assert (run.returncode, run.stdout, run.stderr) == (code, output, error), (name, run)
    print("count only:", name, "PASS", run.returncode, repr(run.stdout), repr(run.stderr))

for conflicting in ("--by-author", "--normalized-csv"):
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(b"title,author\nMoon,Ada\n")
        run = subprocess.run([sys.executable, "-B", str(APP), "--count-only", conflicting, str(path)], capture_output=True)
    assert (run.returncode, run.stdout) == (2, b""), run
    assert f"argument {conflicting}: not allowed with argument --count-only".encode() in run.stderr, run
    print("count only:", conflicting, "conflict PASS", run.returncode, repr(run.stdout), repr(run.stderr))

run = subprocess.run([sys.executable, "-B", str(APP), "--help"], capture_output=True)
assert (run.returncode, run.stderr) == (0, b""), run
assert b"--count-only" in run.stdout and b"Print only the selected book-entry count" in run.stdout, run
print("count only: help PASS", run.returncode, repr(run.stdout), repr(run.stderr))

# Stable casefolded row ordering, applied only after full validation and selection.
SORT_DATA = 'title,author\nZebra,Ada\nmoon,Mira\nMoon,Ada\nAtlas,mira\nmoon,Mira\n'
SORT_CASES = [
    ('title sort stable case ties', SORT_DATA, 'title', [], 0, b'{"books": [{"author": "mira", "title": "Atlas"}, {"author": "Mira", "title": "moon"}, {"author": "Ada", "title": "Moon"}, {"author": "Mira", "title": "moon"}, {"author": "Ada", "title": "Zebra"}], "count": 5}\n', b''),
    ('author sort stable ties and distinct spelling', SORT_DATA, 'author', [], 0, b'{"books": [{"author": "Ada", "title": "Zebra"}, {"author": "Ada", "title": "Moon"}, {"author": "Mira", "title": "moon"}, {"author": "mira", "title": "Atlas"}, {"author": "Mira", "title": "moon"}], "count": 5}\n', b''),
    ('Unicode casefold sort and tie', 'title,author\nÉlan,Ada\nStraße,Mira\nSTRASSE,Ada\nZebra,Mira\n', 'title', ['--normalized-csv'], 0, 'title,author\r\nStraße,Mira\r\nSTRASSE,Ada\r\nZebra,Mira\r\nÉlan,Ada\r\n'.encode(), b''),
    ('combined filters then stable sort', SORT_DATA, 'title', ['--title-filter', 'mo', '--author-filter', 'mira', '--normalized-csv'], 0, b'title,author\r\nmoon,Mira\r\nmoon,Mira\r\n', b''),
    ('title sort after author filter', SORT_DATA, 'title', ['--author-filter', 'ada', '--normalized-csv'], 0, b'title,author\r\nMoon,Ada\r\nZebra,Ada\r\n', b''),
    ('quoted title stays quoted', 'title,author\nZebra,Ada\n"Stars, Again",Mira\n', 'title', ['--normalized-csv'], 0, b'title,author\r\n"Stars, Again",Mira\r\nZebra,Ada\r\n', b''),
    ('author groups retain exact ordering', SORT_DATA, 'title', ['--by-author'], 0, b'{"authors": [{"author": "Ada", "count": 2}, {"author": "Mira", "count": 2}, {"author": "mira", "count": 1}], "count": 5}\n', b''),
    ('count only unaffected', SORT_DATA, 'author', ['--count-only', '--title-filter', 'moon'], 0, b'3\n', b''),
    ('zero matches still success', SORT_DATA, 'title', ['--title-filter', 'other', '--normalized-csv'], 0, b'title,author\r\n', b''),
    ('invalid unselected row still fails', 'title,author\nMoon,Ada\nStars,\n', 'author', ['--title-filter', 'moon'], 1, b'', b'Error: line 3: expected two nonempty fields\n'),
]
for name, data, key, options, code, output, error in SORT_CASES:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(data.encode("utf-8"))
        run = subprocess.run([sys.executable, "-B", str(APP), "--sort", key, *options, str(path)], capture_output=True)
    assert (run.returncode, run.stdout, run.stderr) == (code, output, error), (name, run)
    print("sort:", name, "PASS", run.returncode, repr(run.stdout), repr(run.stderr))

with TemporaryDirectory() as folder:
    path = Path(folder) / "fictional.csv"
    path.write_bytes(b"title,author\nMoon,Ada\n")
    run = subprocess.run([sys.executable, "-B", str(APP), "--sort", "year", str(path)], capture_output=True)
assert (run.returncode, run.stdout) == (2, b""), run
assert b"invalid choice" in run.stderr and b"year" in run.stderr, run
print("sort: invalid choice PASS", run.returncode, repr(run.stdout), repr(run.stderr))

# Preview limit applies after full validation, selection and optional sorting.
LIMIT_DATA = 'title,author\nZebra,Ada\nMoon,Mira\nAtlas,Ada\nMoon,Mira\n'
LIMIT_CASES = [
    ('first supplied row', LIMIT_DATA, '1', [], 0, b'{"books": [{"author": "Ada", "title": "Zebra"}], "count": 1}\n', b''),
    ('zero JSON', LIMIT_DATA, '0', [], 0, b'{"books": [], "count": 0}\n', b''),
    ('zero CSV', LIMIT_DATA, '0', ['--normalized-csv'], 0, b'title,author\r\n', b''),
    ('larger than result', LIMIT_DATA, '8', ['--author-filter', 'ada'], 0, b'{"books": [{"author": "Ada", "title": "Zebra"}, {"author": "Ada", "title": "Atlas"}], "count": 2}\n', b''),
    ('sorting precedes limit', LIMIT_DATA, '2', ['--sort', 'title', '--normalized-csv'], 0, b'title,author\r\nAtlas,Ada\r\nMoon,Mira\r\n', b''),
    ('combined filters then sort and limit', LIMIT_DATA, '1', ['--author-filter', 'ada', '--title-filter', 'a', '--sort', 'title'], 0, b'{"books": [{"author": "Ada", "title": "Atlas"}], "count": 1}\n', b''),
    ('duplicate matches preserved', LIMIT_DATA, '2', ['--title-filter', 'moon', '--normalized-csv'], 0, b'title,author\r\nMoon,Mira\r\nMoon,Mira\r\n', b''),
    ('no matches', LIMIT_DATA, '2', ['--title-filter', 'Ocean'], 0, b'{"books": [], "count": 0}\n', b''),
    ('invalid later row fails despite limit', 'title,author\nMoon,Ada\nStars,\n', '1', [], 1, b'', b'Error: line 3: expected two nonempty fields\n'),
    ('header-only still invalid at zero', 'title,author\n', '0', [], 1, b'', b'Error: no book rows\n'),
]
for name, data, limit, options, code, output, error in LIMIT_CASES:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(data.encode("utf-8"))
        run = subprocess.run([sys.executable, "-B", str(APP), "--limit", limit, *options, str(path)], capture_output=True)
    assert (run.returncode, run.stdout, run.stderr) == (code, output, error), (name, run)
    print("limit:", name, "PASS", run.returncode, repr(run.stdout), repr(run.stderr))

for limit, options, diagnostic in [
    ('-1', [], b'--limit must be nonnegative'),
    ('1.5', [], b'invalid int value'),
    ('2', ['--count-only'], b'--limit cannot be combined with --count-only or --by-author'),
    ('2', ['--by-author'], b'--limit cannot be combined with --count-only or --by-author'),
]:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(LIMIT_DATA.encode("utf-8"))
        run = subprocess.run([sys.executable, "-B", str(APP), "--limit", limit, *options, str(path)], capture_output=True)
    assert (run.returncode, run.stdout) == (2, b""), run
    assert diagnostic in run.stderr, run
    print("limit:", limit, options, "PASS", run.returncode, repr(run.stdout), repr(run.stderr))

# Offset is applied to the fully validated, filtered, stably sorted rows before limit.
OFFSET_DATA = 'title,author\nZebra,Ada\nMoon Z,Mira\nMoon B,Ada\nMoon A,Ada\nMoon C,Ada\nAtlas,Ada\n'
OFFSET_CASES = [
    ('offset alone JSON', LIMIT_DATA, ['--offset', '2'], 0, b'{"books": [{"author": "Ada", "title": "Atlas"}, {"author": "Mira", "title": "Moon"}], "count": 2}\n', b''),
    ('offset alone CSV', LIMIT_DATA, ['--offset', '2', '--normalized-csv'], 0, b'title,author\r\nAtlas,Ada\r\nMoon,Mira\r\n', b''),
    ('input order', OFFSET_DATA, ['--offset', '1', '--limit', '1'], 0, b'{"books": [{"author": "Mira", "title": "Moon Z"}], "count": 1}\n', b''),
    ('combined JSON', OFFSET_DATA, ['--title-filter', 'moon', '--author-filter', 'ada', '--sort', 'title', '--offset', '1', '--limit', '1'], 0, b'{"books": [{"author": "Ada", "title": "Moon B"}], "count": 1}\n', b''),
    ('combined CSV', OFFSET_DATA, ['--title-filter', 'moon', '--author-filter', 'ada', '--sort', 'title', '--offset', '1', '--limit', '1', '--normalized-csv'], 0, b'title,author\r\nMoon B,Ada\r\n', b''),
    ('zero JSON', LIMIT_DATA, ['--offset', '0'], 0, b'{"books": [{"author": "Ada", "title": "Zebra"}, {"author": "Mira", "title": "Moon"}, {"author": "Ada", "title": "Atlas"}, {"author": "Mira", "title": "Moon"}], "count": 4}\n', b''),
    ('zero CSV', LIMIT_DATA, ['--offset', '0', '--normalized-csv'], 0, b'title,author\r\nZebra,Ada\r\nMoon,Mira\r\nAtlas,Ada\r\nMoon,Mira\r\n', b''),
    ('exact boundary JSON', LIMIT_DATA, ['--offset', '4'], 0, b'{"books": [], "count": 0}\n', b''),
    ('out of range CSV', LIMIT_DATA, ['--offset', '99', '--normalized-csv'], 0, b'title,author\r\n', b''),
    ('zero limit', LIMIT_DATA, ['--offset', '1', '--limit', '0'], 0, b'{"books": [], "count": 0}\n', b''),
    ('no matches', LIMIT_DATA, ['--title-filter', 'Other', '--offset', '1'], 0, b'{"books": [], "count": 0}\n', b''),
    ('Unicode title tie', 'title,author\nZebra,Ada\nStraße,Mira\nSTRASSE,Ada\n', ['--sort', 'title', '--offset', '1', '--limit', '1'], 0, b'{"books": [{"author": "Ada", "title": "STRASSE"}], "count": 1}\n', b''),
    ('Unicode author tie', 'title,author\nFirst,Straße\nSecond,STRASSE\nThird,Zed\n', ['--sort', 'author', '--offset', '1', '--limit', '1', '--normalized-csv'], 0, b'title,author\r\nSecond,STRASSE\r\n', b''),
    ('invalid later row JSON', 'title,author\nMoon,Ada\nStars,Mira\nBroken,\n', ['--offset', '1', '--limit', '1'], 1, b'', b'Error: line 4: expected two nonempty fields\n'),
    ('malformed later CSV', 'title,author\nMoon,Ada\nStars,Mira\n"Broken,Ada\n', ['--offset', '1', '--limit', '1', '--normalized-csv'], 1, b'', b'Error: unexpected end of data\n'),
]
for name, data, options, code, output, error in OFFSET_CASES:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(data.encode("utf-8"))
        run = subprocess.run([sys.executable, "-B", str(APP), *options, str(path)], capture_output=True)
    assert (run.returncode, run.stdout, run.stderr) == (code, output, error), (name, run)
    print("offset:", name, "PASS", run.returncode, repr(run.stdout), repr(run.stderr))

for offset, options, diagnostic in [
    ('-1', [], b'--offset must be nonnegative'),
    ('1.5', [], b'invalid int value'),
    ('invalid', [], b'invalid int value'),
    ('0', ['--count-only'], b'--offset cannot be combined with --count-only or --by-author'),
    ('1', ['--by-author'], b'--offset cannot be combined with --count-only or --by-author'),
]:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fictional.csv"
        path.write_bytes(LIMIT_DATA.encode("utf-8"))
        run = subprocess.run([sys.executable, "-B", str(APP), "--offset", offset, *options, str(path)], capture_output=True)
    assert (run.returncode, run.stdout) == (2, b""), run
    assert diagnostic in run.stderr, run
    print("offset:", offset, options, "PASS", run.returncode, repr(run.stdout), repr(run.stderr))
