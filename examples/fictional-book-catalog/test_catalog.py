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
