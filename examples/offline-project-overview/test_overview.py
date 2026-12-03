"""Source acceptance for this fixed fictional overview; not a browser test."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import re
import unittest

HERE = Path(__file__).resolve().parent
HTML = (HERE / "index.html").read_text(encoding="utf-8")
VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link",
             "meta", "param", "source", "track", "wbr"}


def require(condition, message):
    if not condition:
        raise AssertionError(message)


class Element:
    def __init__(self, tag, attrs):
        self.tag = tag
        self.attrs = dict(attrs)
        self.children = []
        self.text_parts = []

    @property
    def text(self):
        return " ".join("".join(self.text_parts).split())

    def has_class(self, name):
        return name in self.attrs.get("class", "").split()

    def descendants(self, tag):
        for child in self.children:
            if child.tag == tag:
                yield child
            yield from child.descendants(tag)


class Page(HTMLParser):
    """Small source tree for the overview's explicitly nested HTML."""
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.root = Element("#document", [])
        self.stack = [self.root]
        self.elements = []
        self.feed(source)
        self.close()
        require(len(self.stack) == 1, "unclosed element in overview source")

    def handle_starttag(self, tag, attrs):
        node = Element(tag, attrs)
        self.elements.append(node)
        self.stack[-1].children.append(node)
        if tag not in VOID_TAGS:
            self.stack.append(node)

    def handle_endtag(self, tag):
        require(len(self.stack) > 1 and self.stack[-1].tag == tag,
                f"unbalanced overview end tag: {tag}")
        self.stack.pop()

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID_TAGS:
            self.handle_endtag(tag)

    def handle_data(self, data):
        for node in self.stack:
            node.text_parts.append(data)

    def tags(self, tag):
        return [node for node in self.elements if node.tag == tag]


def one(nodes, description):
    nodes = list(nodes)
    require(len(nodes) == 1, f"expected one {description}, found {len(nodes)}")
    return nodes[0]


def check_unique_ids(page):
    ids = set()
    for node in page.elements:
        if "id" not in node.attrs:
            continue
        identifier = node.attrs["id"]
        require(bool(identifier), "empty overview ID")
        require(identifier not in ids, f"duplicate overview ID: {identifier}")
        ids.add(identifier)
    return ids


def check_local_references(page, directory=HERE):
    ids = check_unique_ids(page)
    fragments = []
    assets = []
    for node in page.elements:
        for key in ("href", "src"):
            if key not in node.attrs:
                continue
            ref = node.attrs[key]
            require(bool(ref), f"empty {key} reference")
            if ref.startswith("#"):
                require(ref[1:] in ids, f"missing fragment: {ref}")
                fragments.append((node.tag, key, ref))
            else:
                path = Path(ref)
                require(path.parent == Path("samples"), f"unexpected local reference: {ref}")
                require((directory / path).is_file(), f"missing local asset: {ref}")
                assets.append((node.tag, key, ref))
    require(Counter(fragments) == Counter([
        ("a", "href", "#main"), ("a", "href", "#artifacts"), ("a", "href", "#meaning"),
    ]), "overview anchor inventory mismatch")
    require(Counter(assets) == Counter([
        ("a", "href", "samples/planting-reference.txt"),
        ("a", "href", "samples/bed-layout.svg"),
        ("img", "src", "samples/bed-layout.svg"),
        ("a", "href", "samples/watering-checklist.txt"),
    ]), "overview asset inventory mismatch")


CARD_HEADINGS = (
    ("planting-heading", "Planting reference"),
    ("layout-heading", "Bed layout"),
    ("watering-heading", "Watering checklist"),
    ("seasonal-heading", "Seasonal notes"),
)


def check_semantic_sections(page):
    ids = check_unique_ids(page)
    for node in page.elements:
        if "aria-labelledby" in node.attrs:
            labels = node.attrs["aria-labelledby"].split()
            require(bool(labels) and all(label in ids for label in labels),
                    f"unresolved aria-labelledby: {node.attrs['aria-labelledby']}")
    main = one(page.tags("main"), "main landmark")
    require(main.attrs.get("id") == "main", "main ID mismatch")
    require(one(main.descendants("h1"), "project heading").text == "Garden note kit",
            "project heading mismatch")
    nav = one(page.tags("nav"), "navigation landmark")
    require(nav.attrs.get("aria-label") == "Project sections", "navigation label mismatch")
    summary = one((n for n in page.tags("dl") if n.has_class("summary")), "summary list")
    require(summary.attrs.get("aria-label") == "Illustrative artifact counts",
            "summary label mismatch")
    sections = list(main.descendants("section"))
    require(len(sections) == 2, "expected two named main sections")
    for section, (identifier, heading_id, title) in zip(sections, (
        ("artifacts", "artifacts-heading", "Artifacts"),
        ("meaning", "meaning-heading", "Status meanings"),
    )):
        require(section.attrs.get("id") == identifier, f"section ID mismatch: {identifier}")
        require(section.attrs.get("aria-labelledby") == heading_id,
                f"section label mismatch: {identifier}")
        heading = one(section.descendants("h2"), f"{identifier} section heading")
        require(heading.attrs.get("id") == heading_id and heading.text == title,
                f"section heading mismatch: {identifier}")
    articles = list(sections[0].descendants("article"))
    require(len(articles) == 4, "expected four labeled artifact cards")
    for card, (heading_id, title) in zip(articles, CARD_HEADINGS):
        require(card.attrs.get("aria-labelledby") == heading_id, f"card label mismatch: {title}")
        heading = one(card.descendants("h3"), f"{title} heading")
        require(heading.attrs.get("id") == heading_id and heading.text == title,
                f"card heading mismatch: {title}")


def fields(list_node):
    require(len(list_node.children) % 2 == 0, "definition list has unpaired entries")
    pairs = []
    for i in range(0, len(list_node.children), 2):
        term, definition = list_node.children[i:i + 2]
        require((term.tag, definition.tag) == ("dt", "dd"), "definition list order mismatch")
        pairs.append((term.text, definition.text))
    return pairs


def check_artifact_cards(page):
    cards = page.tags("article")
    require(len(cards) == 4, "expected four artifact cards")
    expected = (
        ("Available in this example", "Accepted", "Illustrative recorded choice",
         "samples/planting-reference.txt", "Open planting reference (text)"),
        ("Available in this example", "Pending", "No review decision shown",
         "samples/bed-layout.svg", "Open bed layout (image)"),
        ("Available in this example", "Revision requested", "Illustrative recorded choice",
         "samples/watering-checklist.txt", "Open watering checklist (text)"),
        ("Not reported", "Unknown", "Not reported", None, None),
    )
    for card, (_, title), (availability, review, evidence, path, link_text) in zip(
        cards, CARD_HEADINGS, expected
    ):
        require(card.has_class("artifact"), f"artifact class missing: {title}")
        require(card.has_class("missing") == (path is None), f"missing-copy label mismatch: {title}")
        listing = one((n for n in card.descendants("dl") if n.has_class("fields")), f"{title} fields")
        require(fields(listing) == [
            ("Saved copy", availability), ("Review outcome", review), ("Review evidence", evidence),
        ], f"reported status fields mismatch: {title}")
        links = list(card.descendants("a"))
        if path is None:
            require(not links, "Seasonal notes must not have an open link")
            require(not list(card.descendants("img")), "Seasonal notes must not have an image")
            require("No artifact is available to open in this example." in card.text,
                    "Seasonal notes absence explanation missing")
        else:
            require([(n.attrs.get("href"), n.text) for n in links] == [(path, link_text)],
                    f"open link mismatch: {title}")


def check_status_meanings(page):
    legend = one((n for n in page.tags("dl") if n.has_class("legend")), "status legend")
    pairs = []
    for group in legend.children:
        require(group.tag == "div", "status legend group mismatch")
        pairs.extend(fields(group))
    require(pairs == [
        ("Available", "A link to the selected example copy is present. This says nothing about quality or correctness."),
        ("Accepted / Revision requested", "A choice is explicitly stated in the fictional record. No choice is inferred from a saved file."),
        ("Pending", "This example explicitly states that review is awaiting a decision; a missing decision alone would not establish pending review."),
        ("Unknown / Not reported", "The example provides no supporting information. Nothing is inferred from its absence."),
    ], "status meanings mismatch")


def changed_source(old, new):
    require(HTML.count(old) == 1, "negative fixture replacement must target exactly one source occurrence")
    return Page(HTML.replace(old, new))


class OverviewSourceAcceptance(unittest.TestCase):
    def test_unique_element_ids(self):
        check_unique_ids(Page(HTML))

    def test_local_anchor_and_artifact_references(self):
        check_local_references(Page(HTML))

    def test_semantic_labels_and_headings(self):
        check_semantic_sections(Page(HTML))

    def test_fictional_cards_and_unavailable_copy(self):
        check_artifact_cards(Page(HTML))

    def test_status_meanings_are_explicit_text(self):
        check_status_meanings(Page(HTML))

    def expect_rejection(self, checker, fixture, diagnostic):
        with self.assertRaisesRegex(AssertionError, "^" + re.escape(diagnostic) + "$"):
            checker(fixture)

    def test_duplicate_id_fixture_is_rejected(self):
        self.expect_rejection(check_unique_ids,
            changed_source('id="seasonal-heading"', 'id="planting-heading"'),
            "duplicate overview ID: planting-heading")

    def test_missing_anchor_fixture_is_rejected(self):
        self.expect_rejection(check_local_references,
            changed_source('href="#meaning"', 'href="#missing-heading"'),
            "missing fragment: #missing-heading")

    def test_missing_asset_fixture_is_rejected(self):
        self.expect_rejection(check_local_references,
            changed_source('src="samples/bed-layout.svg"', 'src="samples/missing-layout.svg"'),
            "missing local asset: samples/missing-layout.svg")

    def test_wrong_section_label_fixture_is_rejected(self):
        self.expect_rejection(check_semantic_sections,
            changed_source('aria-labelledby="artifacts-heading"', 'aria-labelledby="meaning-heading"'),
            "section label mismatch: artifacts")

    def test_unavailable_open_link_fixture_is_rejected(self):
        self.expect_rejection(check_artifact_cards,
            changed_source('<p class="note">No artifact is available',
                '<a href="samples/planting-reference.txt">Open seasonal notes</a><p class="note">No artifact is available'),
            "Seasonal notes must not have an open link")


if __name__ == "__main__":
    unittest.main(verbosity=2)
