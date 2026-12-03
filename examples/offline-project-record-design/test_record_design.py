"""Compare this manually transcribed fictional page with its bundled JSON."""
from collections import Counter
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import unittest

HERE = Path(__file__).resolve().parent
HTML = (HERE / "index.html").read_text(encoding="utf-8")
SAMPLE = json.loads((HERE / "sample-records.json").read_text(encoding="utf-8"))
AVAILABILITY = {"available": "Available", "unavailable": "Unavailable", "unknown": "Unknown"}
REVIEW = {"accepted": "Accepted", "revision_requested": "Revision requested",
          "rejected": "Rejected", "pending": "Pending", "unknown": "Unknown"}


def require(condition, message):
    if not condition:
        raise AssertionError(message)


class RecordDesign(HTMLParser):
    """Extract only the explicit project and card fields of this fixed source."""
    def __init__(self, html):
        super().__init__(convert_charrefs=True)
        self.project_titles = []
        self.introductions = []
        self.records = []
        self.record = None
        self.capture = None
        self.feed(html)
        self.close()
        require(self.record is None and self.capture is None, "unfinished record-design capture")

    def begin(self, tag, assign):
        require(self.capture is None, "overlapping record-design text fields")
        self.capture = (tag, assign, [])

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        classes = attrs.get("class", "").split()
        if tag == "article":
            require(self.record is None, "nested record card")
            self.record = {
                "label": attrs.get("aria-labelledby"), "heading_id": None,
                "title": None, "source": None, "terms": [], "values": [], "links": [],
            }
        if tag == "h1":
            self.begin(tag, self.project_titles.append)
        elif tag == "p" and "intro" in classes:
            self.begin(tag, self.introductions.append)
        elif self.record is not None:
            card = self.record
            if tag == "h3":
                require(card["title"] is None, "multiple card headings")
                card["heading_id"] = attrs.get("id")
                self.begin(tag, lambda value: card.update(title=value))
            elif tag == "p" and "source" in classes:
                require(card["source"] is None, "multiple source labels")
                self.begin(tag, lambda value: card.update(source=value))
            elif tag == "dt":
                self.begin(tag, card["terms"].append)
            elif tag == "dd":
                self.begin(tag, card["values"].append)
            elif tag == "a":
                card["links"].append(attrs.get("href"))

    def handle_data(self, data):
        if self.capture is not None:
            self.capture[2].append(data)

    def handle_endtag(self, tag):
        if self.capture is not None and self.capture[0] == tag:
            _, assign, parts = self.capture
            self.capture = None
            assign(" ".join("".join(parts).split()))
        if tag == "article":
            require(self.record is not None and self.capture is None, "unfinished record card")
            self.records.append(self.record)
            self.record = None


def check_project(page, sample):
    require(sample["schema"] == "squire-static-artifact-record-example-v1",
            "unexpected fictional sample schema")
    require(page.project_titles == [sample["project_title"]], "project title mismatch")
    require(len(page.records) == len(sample["records"]) == 3, "record count mismatch")
    require(len(page.introductions) == 1 and
            "three fictional human records" in page.introductions[0],
            "displayed record count statement mismatch")


def check_record_correspondence(page, sample, directory=HERE):
    check_project(page, sample)
    for card, record in zip(page.records, sample["records"]):
        title = record["title"]
        require(card["title"] == title, f"record title mismatch: {title}")
        require(bool(card["heading_id"]) and card["label"] == card["heading_id"],
                f"record heading association mismatch: {title}")
        require(card["source"] == "Source: " + record["source_title"],
                f"source label mismatch: {title}")
        require(card["terms"] == ["Saved copy", "Review state", "Artifact"] and len(card["values"]) == 3,
                f"displayed field structure mismatch: {title}")
        require(card["values"][0] == AVAILABILITY[record["availability"]],
                f"saved-copy label mismatch: {title}")
        require(card["values"][1] == REVIEW[record["review_state"]],
                f"review label mismatch: {title}")
        ref = record["artifact_ref"]
        if ref is None:
            require(not card["links"], f"unexpected artifact link: {title}")
            require(card["values"][2] == "No supplied copy reference",
                    f"null artifact label mismatch: {title}")
        else:
            require(card["links"] == [ref], f"artifact reference mismatch: {title}")
            path = Path(ref)
            require(path.parent == Path("samples") and (directory / path).is_file(),
                    f"missing bundled reference: {title}")
            require(card["values"][2] == f"Open {title.lower()} (text)",
                    f"artifact link label mismatch: {title}")


def check_reported_counts(page, sample):
    check_project(page, sample)
    for card in page.records:
        require(card["terms"] == ["Saved copy", "Review state", "Artifact"] and len(card["values"]) == 3,
                "cannot count missing displayed fields")
    actual_availability = Counter(card["values"][0] for card in page.records)
    actual_review = Counter(card["values"][1] for card in page.records)
    expected_availability = Counter(AVAILABILITY[row["availability"]] for row in sample["records"])
    expected_review = Counter(REVIEW[row["review_state"]] for row in sample["records"])
    require(actual_availability == expected_availability, "reported availability counts mismatch")
    require(actual_review == expected_review, "reported review counts mismatch")
    require({label: actual_availability[label] for label in AVAILABILITY.values()} ==
            {"Available": 2, "Unavailable": 0, "Unknown": 1}, "fixed availability distribution mismatch")
    require({label: actual_review[label] for label in REVIEW.values()} ==
            {"Accepted": 1, "Revision requested": 1, "Rejected": 0, "Pending": 0, "Unknown": 1},
            "fixed review distribution mismatch")


def changed_source(old, new):
    require(HTML.count(old) == 1, "negative fixture replacement must target exactly one occurrence")
    return RecordDesign(HTML.replace(old, new))


class RecordDesignConsistency(unittest.TestCase):
    def test_project_title_and_explicit_record_count(self):
        check_project(RecordDesign(HTML), SAMPLE)

    def test_exact_ordered_records_source_labels_states_and_references(self):
        check_record_correspondence(RecordDesign(HTML), SAMPLE)

    def test_displayed_state_counts_reconcile_with_bundled_json(self):
        check_reported_counts(RecordDesign(HTML), SAMPLE)

    def expect_rejection(self, checker, fixture, diagnostic):
        with self.assertRaisesRegex(AssertionError, "^" + re.escape(diagnostic) + "$"):
            checker(fixture, SAMPLE)

    def test_mismatched_source_label_fixture_is_rejected(self):
        self.expect_rejection(check_record_correspondence,
            changed_source("Source: Fictional meeting record B", "Source: Fictional meeting record A"),
            "source label mismatch: Discussion prompts")

    def test_wrong_review_count_fixture_is_rejected(self):
        self.expect_rejection(check_reported_counts,
            changed_source('<dt>Review state</dt><dd><span class="state unknown">Unknown</span></dd>',
                '<dt>Review state</dt><dd><span class="state unknown">Pending</span></dd>'),
            "reported review counts mismatch")

    def test_unexpected_link_on_null_reference_fixture_is_rejected(self):
        self.expect_rejection(check_record_correspondence,
            changed_source("No supplied copy reference",
                '<a href="samples/reading-circle-guide.txt">Open room layout note (text)</a>'),
            "unexpected artifact link: Room layout note")


if __name__ == "__main__":
    unittest.main(verbosity=2)
