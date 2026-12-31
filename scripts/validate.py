"""Check the staged Pages artifact using only the Python standard library."""

from collections import defaultdict
from html.parser import HTMLParser
import json
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree as ET


ORIGIN = "https://amirinit.github.io/"
SITEMAP = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
ATOM = "{http://www.w3.org/2005/Atom}"


class Page(HTMLParser):
    """Read the actual HTML after inlining, including any inline SVG symbols."""

    def __init__(self, path):
        super().__init__()
        self.fields = defaultdict(list)
        self.links = []
        self.ids = set()
        self.errors = []
        self.headings = 0
        self.in_head = False
        self.capture = None
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = {key: (value or "").strip() for key, value in attrs}
        if "id" in attrs:
            ident = attrs["id"]
            if not ident or ident in self.ids:
                self.errors.append(f"empty or duplicate id {ident!r}")
            self.ids.add(ident)
        for key in ("href", "src", "poster", "xlink:href"):
            if key in attrs:
                self.links.append(attrs[key])

        if tag == "html":
            self.fields["lang"].append(attrs.get("lang", ""))
        elif tag == "head":
            self.in_head = True
        elif tag == "h1":
            self.headings += 1
        elif tag == "meta":
            key = attrs.get("property", attrs.get("name", "")).lower()
            self.fields[key].append(attrs.get("content", ""))
        elif tag == "link" and "canonical" in attrs.get("rel", "").lower().split():
            self.fields["canonical"].append(attrs.get("href", ""))
        elif ((tag == "title" and self.in_head) or
              (tag == "script" and attrs.get("type", "").lower() == "application/ld+json")):
            self.capture = tag
            self.fields[tag].append("")

    def handle_data(self, data):
        if self.capture:
            self.fields[self.capture][-1] += data

    def handle_endtag(self, tag):
        if tag == "head":
            self.in_head = False
        if tag == self.capture:
            self.capture = None

    def check_metadata(self, url, seen):
        if self.headings != 1:
            self.errors.append(f"expected one h1, found {self.headings}")
        for key in ("lang", "title", "description", "canonical", "og:title", "og:url",
                    "og:image", "twitter:card"):
            values = self.fields[key]
            if len(values) != 1 or not values[0].strip():
                self.errors.append(f"expected exactly one non-empty {key}")
                continue
            value = values[0]
            if key in ("canonical", "og:url") and value != url:
                self.errors.append(f"{key} should equal {url}")
            if key in ("title", "description"):
                previous = seen.setdefault((key, " ".join(value.casefold().split())), url)
                if previous != url:
                    self.errors.append(f"duplicate {key} with {previous}")
            if key == "og:image":
                if not value.startswith(ORIGIN):
                    self.errors.append(f"expected a hosted og:image, found {value}")
                self.links.append(value)
        for key in ("robots", "googlebot"):
            for value in self.fields[key]:
                if {"noindex", "none"}.intersection(value.lower().replace(",", " ").split()):
                    self.errors.append(f"{key} blocks indexing")
        if not self.fields["script"]:
            self.errors.append("missing JSON-LD")
        for source in self.fields["script"]:
            try:
                data = json.loads(source)
                if not isinstance(data, (dict, list)) or not data:
                    self.errors.append("expected a non-empty JSON-LD object or array")
            except json.JSONDecodeError as error:
                self.errors.append(f"invalid JSON-LD: {error}")


def validate(output: Path):
    """Fail publication on bad page metadata, local links or discovery files."""
    output = output.resolve()
    pages = {file: Page(file) for file in sorted(output.rglob("*.html"))}
    routes, seen, errors = set(), {}, []
    svg_ids = {}
    for file, page in pages.items():
        name = file.relative_to(output).as_posix()
        url = ORIGIN + name.removesuffix("index.html") if file.name == "index.html" else ORIGIN + name
        if file.name == "index.html":
            routes.add(url)
            page.check_metadata(url, seen)
        for link in dict.fromkeys(page.links):
            if not link:
                page.errors.append("empty local link")
                continue
            target = urlsplit(urljoin(url, link))
            if target.hostname != urlsplit(ORIGIN).hostname:
                continue
            path = unquote(target.path).lstrip("/")
            # Life Observatory is hosted by a separate Pages repository.
            if path.startswith("Amirinit/"):
                continue
            dest = (output / path).resolve()
            if dest.is_dir():
                dest /= "index.html"
            if not dest.is_relative_to(output) or not dest.is_file():
                page.errors.append(f"missing destination {link}")
                continue
            fragment = unquote(target.fragment)
            if not fragment or fragment in ("top", "play"):
                continue
            if dest in pages:
                ids = pages[dest].ids
            elif dest.suffix == ".svg":
                if dest not in svg_ids:
                    svg_ids[dest] = {node.get("id") for node in ET.parse(dest).iter()}
                ids = svg_ids[dest]
            else:
                continue  # Native media fragments, e.g. interview.mp4#t=79.
            if fragment not in ids:
                page.errors.append(f"missing fragment {link}")
        errors.extend(f"{name}: {item}" for item in page.errors)

    directives = (output / "robots.txt").read_text(encoding="utf-8").splitlines()
    declared = [line.partition(":")[2].strip() for line in directives
                if line.partition(":")[0].strip().lower() == "sitemap"]
    if ORIGIN + "sitemap.xml" not in declared:
        errors.append("robots.txt: missing canonical sitemap URL")
    sitemap = ET.parse(output / "sitemap.xml").getroot()
    locations = [(entry.findtext(SITEMAP + "loc") or "").strip() for entry in sitemap.findall(SITEMAP + "url")]
    if sitemap.tag != SITEMAP + "urlset" or not routes or sorted(locations) != sorted(routes):
        errors.append(f"sitemap.xml: missing {sorted(routes - set(locations))}, "
                      f"unexpected {sorted(set(locations) - routes)}, "
                      f"duplicates {len(locations) - len(set(locations))}")
    if ET.parse(output / "feed.xml").getroot().tag != ATOM + "feed":
        errors.append("feed.xml: expected an Atom feed")
    if errors:
        raise ValueError("Invalid publication:\n" + "\n".join(errors))
    print(f"Validated {len(routes)} indexed pages, local links, sitemap and Atom feed")
