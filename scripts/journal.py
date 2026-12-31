"""Generate crawlable articles, the journal, Atom and the sitemap together."""
from datetime import date
from html import escape
import json
from pathlib import Path
import re
from string import Template
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://amirinit.github.io/"
PERSON = {"@type": "Person", "@id": ORIGIN + "#person", "name": "Amir Parsa Rabiei", "url": ORIGIN}
JOURNAL = {
    "path": "blog/", "slug": "journal", "category": "Research & engineering",
    "title": "Journal",
    "description": "Amir Parsa Rabiei’s research notes and engineering experiments on neural networks, browser performance and the mathematics of interactive graphics."
}


def entries():
    posts = json.loads((ROOT / "content/journal.json").read_text(encoding="utf-8"))
    seen = set()
    for post in posts:
        path = post["path"]
        if not re.fullmatch(r"(?:blog|research|projects)/[a-z0-9]+(?:-[a-z0-9]+)*/", path):
            raise ValueError(f"Bad article path {path!r}")
        slug = post["slug"] = path.split("/")[1]
        if slug in seen or slug == "journal":
            raise ValueError(f"Duplicate article slug {slug}")
        seen.add(slug)
        start = date.fromisoformat(post["date"])
        if start > date.fromisoformat(post.get("updated", post["date"])):
            raise ValueError(f"Invalid revision date for {path}")
        post["display"] = start.strftime("%d %b %Y").lstrip("0")
    return sorted(posts, key=lambda p: p["date"], reverse=True)


def xml(root, target):
    ET.indent(root, space="  ")
    ET.ElementTree(root).write(target, encoding="utf-8", xml_declaration=True)


def sitemap(posts, target):
    tree = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for route in ["", "media/alvand/", "blog/"] + [p["path"] for p in posts]:
        node = ET.SubElement(tree, "url")
        ET.SubElement(node, "loc").text = ORIGIN + route
    xml(tree, target)


def feed(posts, target):
    tree = ET.Element("feed", xmlns="http://www.w3.org/2005/Atom")
    ET.SubElement(tree, "title").text = "Amir Parsa Rabiei’s journal"
    ET.SubElement(tree, "id").text = ORIGIN + "blog/"
    ET.SubElement(tree, "link", href=ORIGIN + "feed.xml", rel="self")
    ET.SubElement(tree, "link", href=ORIGIN + "blog/")
    author = ET.SubElement(tree, "author")
    ET.SubElement(author, "name").text = PERSON["name"]
    ET.SubElement(author, "uri").text = PERSON["url"]
    ET.SubElement(tree, "updated").text = max(p.get("updated", p["date"]) for p in posts) + "T00:00:00+03:30"
    for p in posts:
        node = ET.SubElement(tree, "entry")
        ET.SubElement(node, "title").text = p["title"]
        ET.SubElement(node, "id").text = ORIGIN + p["path"]
        ET.SubElement(node, "link", href=ORIGIN + p["path"])
        ET.SubElement(node, "published").text = p["date"] + "T00:00:00+03:30"
        ET.SubElement(node, "updated").text = p.get("updated", p["date"]) + "T00:00:00+03:30"
        ET.SubElement(node, "summary").text = p["description"]
    xml(tree, target)


def link(post):
    return f'''<a href="/{post["path"]}" class="entry">
      <span class="category">{escape(post["category"])}</span>
      <span><strong>{escape(post["title"])}</strong><time datetime="{post["date"]}">{post["display"]}</time></span>
      <span aria-hidden="true">→</span>
    </a>'''


def article(post, next_post):
    body = (ROOT / "content" / (post["slug"] + ".html")).read_text(encoding="utf-8")
    headings = []

    def section(match):
        title = match[1]
        anchor = re.sub("[^a-z0-9]+", "-", title.lower()).strip("-")
        headings.append(f'<a href="#{anchor}">{title}</a>')
        return f'<h2 id="{anchor}">{title}</h2>'

    body = re.sub(r"<h2>([^<]+)</h2>", section, body)
    if not headings:
        raise ValueError("Missing article headings for " + post["slug"])
    return f'''<div class="essay">
      <nav aria-label="On this page"><p class="category">On this page</p>{"".join(headings)}</nav>
      <div class="prose">{body}</div>
    </div>
    <aside class="next"><h2>Read next</h2>{link(next_post)}</aside>'''


def citation(post):
    # The author of a reading guide and the authors of its source are distinct.
    paper = post.get("paper")
    if not paper:
        return post["source"]
    return {
        "@type": "ScholarlyArticle", "@id": "https://doi.org/" + paper["doi"],
        "url": post["source"], "name": paper["title"], "datePublished": paper["date"],
        "identifier": {"@type": "PropertyValue", "propertyID": "DOI", "value": paper["doi"]},
        "author": [PERSON if name == PERSON["name"] else {"@type": "Person", "name": name}
                   for name in paper["authors"]]
    }


def render(output):
    posts = entries()
    by_slug = {p["slug"]: p for p in posts}
    author_link = f'<a rel="author" href="/#about">{PERSON["name"]}</a>'
    template = Template((ROOT / "blog/index.html").read_text(encoding="utf-8"))
    for i, post in enumerate(posts + [JOURNAL]):
        index = post is JOURNAL
        slug = post["slug"]
        path = post["path"]
        url = ORIGIN + path
        image = ORIGIN + "assets/img/social/" + slug + ".jpg"
        schema = {
            "@context": "https://schema.org", "@type": "CollectionPage" if index else "BlogPosting",
            "@id": url + ("#journal" if index else "#post"), "name": post["title"], "url": url,
            "description": post["description"], "inLanguage": "en", "author": PERSON, "image": image,
            "isPartOf": {"@id": ORIGIN + ("#website" if index else "blog/#journal")}
        }
        if index:
            schema["hasPart"] = [{"@id": ORIGIN + p["path"] + "#post"} for p in posts]
            byline = author_link + '<a href="/feed.xml">Subscribe via Atom ↗</a>'
            body = '<section class="entries"><h2>All articles</h2>' + "".join(map(link, posts)) + '</section>'
        else:
            schema.update(headline=post["title"], datePublished=post["date"],
                          dateModified=post.get("updated", post["date"]), mainEntityOfPage=url,
                          articleSection=post["category"], citation=citation(post))
            if "software" in post:
                project = post["software"]
                schema["about"] = {
                    "@type": "SoftwareSourceCode", "name": project["name"],
                    "codeRepository": project["repository"], "author": PERSON
                }
            byline = author_link + f'<time datetime="{post["date"]}">{post["display"]}</time>'
            # Preserve the chronological fallback for new posts without a curated link.
            related = by_slug[post["related"]] if "related" in post else posts[(i + 1) % len(posts)]
            if post is related:
                raise ValueError(f"Self-referential reading suggestion for {path}")
            body = article(post, related)
        diagram = next((f.name for f in (output / "assets/img/social").glob(slug + ".*")
                        if f.suffix in {".svg", ".webp"}), None)
        if not diagram:
            raise ValueError("Missing diagram for " + slug)
        html = template.substitute(
            **{key: escape(post[key]) for key in ["title", "category", "description"]},
            url=url, image=image, diagram=diagram, kind="website" if index else "article",
            prefix=".." if index else "../..", parent="/" if index else "/blog/",
            back="← Portfolio" if index else "← Journal", body=body, byline=byline,
            schema=json.dumps(schema, ensure_ascii=False, indent=2).replace("<", "\\u003c"),
            extra='<script src="../../assets/js/messages.js" defer></script>' if slug == "windscribe-tab-messages" else ""
        )
        html = html.replace('?<span aria-hidden="true">.</span></h1>', '?</h1>')
        (output / path).mkdir(parents=True, exist_ok=True)
        (output / path / "index.html").write_text(html, encoding="utf-8")
    feed(posts, output / "feed.xml")
    sitemap(posts, output / "sitemap.xml")


if __name__ == "__main__":
    sitemap(entries(), ROOT / "sitemap.xml")
