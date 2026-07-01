from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
PAGES = [
    "index.html",
    "services.html",
    "fast-website-design.html",
    "emergency-website-design.html",
    "contact.html",
    "mockup.html",
]
ASSETS = [
    "styles.css",
    "script.js",
    "assets/logo.png",
    "assets/color-logo.png",
    "assets/hero.jpg",
    "assets/favicon.jpg",
    "assets/team-jeevin.jpg",
    "assets/team-tania.jpg",
    "assets/team-david.png",
]


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.titles = []
        self.links = []
        self.images = []
        self.scripts = []
        self.meta_descriptions = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and attrs.get("href"):
            self.links.append(attrs["href"])
        if tag == "img" and attrs.get("src"):
            self.images.append((attrs["src"], attrs.get("alt")))
        if tag == "script" and attrs.get("src"):
            self.scripts.append(attrs["src"])
        if tag == "meta" and attrs.get("name") == "description":
            self.meta_descriptions.append(attrs.get("content", ""))

    def handle_data(self, data):
        if self.get_starttag_text() and "<title" in self.get_starttag_text():
            self.titles.append(data.strip())


def assert_exists(path):
    if not (ROOT / path).exists():
        raise AssertionError(f"Missing required file: {path}")


def assert_local_reference_exists(reference, page):
    if reference.startswith(("http://", "https://", "mailto:", "#", "tel:")):
        return
    target = (ROOT / reference.split("#", 1)[0]).resolve()
    if not str(target).startswith(str(ROOT)):
        raise AssertionError(f"{page} references file outside project: {reference}")
    if not target.exists():
        raise AssertionError(f"{page} references missing file: {reference}")


def main():
    for path in PAGES + ASSETS:
        assert_exists(path)

    for page in PAGES:
        parser = PageParser()
        parser.feed((ROOT / page).read_text(encoding="utf-8"))
        if not parser.meta_descriptions:
            raise AssertionError(f"{page} is missing a meta description")
        for href in parser.links:
            if href.endswith(".css"):
                assert_local_reference_exists(href, page)
        for src in parser.scripts:
            assert_local_reference_exists(src, page)
        for src, alt in parser.images:
            assert_local_reference_exists(src, page)
            if alt is None:
                raise AssertionError(f"{page} has an image missing alt text: {src}")

    print("Site check passed")


if __name__ == "__main__":
    main()
