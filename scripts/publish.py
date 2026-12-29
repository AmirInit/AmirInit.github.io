"""Stage tracked, public files for both Pages hosts. Run from a clean checkout."""

from base64 import b64encode
import os
from pathlib import Path
import re
import shutil
import subprocess
from urllib.parse import quote

from journal import render
from validate import validate


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "dist"
PUBLIC = {
    "index.html", "404.html", "robots.txt", "sitemap.xml", "LICENSE",
    "blog/index.html", "assets/js/web-vitals-LICENSE.txt", ".well-known/security.txt", ".well-known/openpgp4mps/proof.txt",
}
EXTENSIONS = {
    ".bib", ".css", ".gif", ".html", ".ico", ".jpg", ".jpeg", ".js", ".mp3",
    ".mp4", ".pdf", ".png", ".svg", ".vtt", ".webp", ".woff2",
}


def public_file(path):
    name = path.as_posix()
    if name in PUBLIC:
        return True
    if any(part.startswith(".") for part in path.parts):
        return False
    if name.startswith("assets/fonts/") and name.endswith("-OFL.txt"):
        return True
    return name.startswith(("assets/", "media/")) and path.suffix.lower() in EXTENSIONS


def bundle_page(path):
    """Keep styling, controls and interaction independent of follow-up requests."""
    html = path.read_text(encoding="utf-8")
    scripts = []

    def embed(match):
        source = (path.parent / match[1]).resolve()
        if not source.is_relative_to(OUTPUT):
            raise ValueError(f"Unexpected asset path in {path}")
        text = source.read_text(encoding="utf-8")
        if source.suffix == ".css":
            text = text.replace("url(../fonts/", "url(/assets/fonts/")
            if source.name == "site.css":
                # The native @font-face rules remain the default, including without JS.
                fonts, rest = text.split(":root", 1)
                delivery = (OUTPUT / "assets/js/delivery.js").read_text(encoding="utf-8")
                return (f'<style id="local-fonts">{fonts}</style>\n<script>\n{delivery}</script>\n'
                        f'<style>:root{rest}</style>')
            return f"<style>\n{text}</style>"
        if "</script" in text.lower():
            raise ValueError(f"Closing script tag in {source}")
        tag = f"<script>\n{text}</script>"
        if " defer>" in match[0]:
            scripts.append(tag)
            return ""
        return tag

    # Only bundle the known first-party tags. Keep JSON-LD and other markup intact.
    prefix = r'(?:\.\./)*'
    html = re.sub(r'<link rel="stylesheet" href="(' + prefix +
                  r'(?:assets/css/(?:site|reading)|player)\.css)(?:\?v=\w+)?">', embed, html)
    html = re.sub(r'<script src="(' + prefix +
                  r'(?:assets/js/(?:theme|site|sculpture|messages)|player)\.js)(?:\?v=\w+)?"(?: defer)?></script>',
                  embed, html)
    html = html.replace("</body>", "\n".join(scripts) + "\n</body>")
    images = OUTPUT / "assets/img"
    if "controls.svg#" in html:
        sprite = (images / "controls.svg").read_text(encoding="utf-8")
        sprite = sprite.replace("<svg ", '<svg aria-hidden="true" width="0" height="0" style="position:absolute" ')
        sprite = sprite.replace('<symbol id="', '<symbol id="icon-')
        html = re.sub(prefix + r'assets/img/controls\.svg#', "#icon-", html)
        html = html.replace("</body>", sprite + "</body>")
    logo = b64encode((images / "mark.svg").read_bytes()).decode("ascii")
    html = re.sub(r'src="(?:\.\./)*/?assets/img/mark\.svg"', f'src="data:image/svg+xml;base64,{logo}"', html)
    if path == OUTPUT / "index.html":
        # These three small vector illustrations compress together. Keep each
        # SVG in its own image context so gradients with the same ID cannot clash.
        def artwork(match):
            svg = (images / "work" / match[1]).read_text(encoding="utf-8")
            return 'src="data:image/svg+xml,' + quote(svg, safe="/:=(),") + '"'

        html = re.sub(r'src="assets/img/work/([a-z0-9-]+\.svg)"', artwork, html)
    if path.name == "index.html":
        diagnostics = """<script>
if (new URLSearchParams(location.search).get('vitals') === '1') {
  const script = document.createElement('script');
  script.src = '/assets/js/vitals.js';
  script.referrerPolicy = 'no-referrer';
  document.head.append(script);
}
</script>"""
        html = html.replace("</body>", diagnostics + "\n</body>")
    path.write_text(html, encoding="utf-8")


def main():
    tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT)
    paths = (Path(os.fsdecode(name)) for name in tracked.split(b"\0") if name)
    files = {path: path for path in paths if public_file(path)}
    if os.environ.get("CF_PAGES") == "1":
        files[Path("_headers")] = Path("cloudflare/_headers")

    missing = PUBLIC.difference(str(path) for path in files)
    if missing:
        raise SystemExit(f"Missing publication files: {sorted(missing)}")
    if len(files) > 20_000:
        raise SystemExit("Cloudflare Pages Free allows 20,000 files")
    for path in files.values():
        source = ROOT / path
        if source.is_symlink() or not source.is_file() or ROOT not in source.resolve().parents:
            raise SystemExit(f"Expected a local regular file: {path}")
        if source.stat().st_size > 25 * 1024 * 1024:
            raise SystemExit(f"Exceeds the 25 MiB Pages asset limit: {path}")

    # Refuse stale files or a symlink at the output path.
    OUTPUT.mkdir()
    for destination, source in files.items():
        (OUTPUT / destination).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / source, OUTPUT / destination)
    render(OUTPUT)
    for page in sorted(OUTPUT.rglob("index.html")):
        bundle_page(page)
    # Optional public token from a URL-prefix property's HTML tag method.
    token_file = ROOT / "content/google-site-verification.txt"
    if token_file.exists():
        token = token_file.read_text(encoding="utf-8").strip()
        if not re.fullmatch(r"[a-zA-Z0-9_-]{10,256}", token):
            raise ValueError("Expected just the public Google verification token")
        home = OUTPUT / "index.html"
        home.write_text(home.read_text(encoding="utf-8").replace(
            "</head>", f'<meta name="google-site-verification" content="{token}">\n</head>'
        ), encoding="utf-8")
    validate(OUTPUT)
    print(f"Staged {sum(p.is_file() for p in OUTPUT.rglob('*'))} files in dist/")


if __name__ == "__main__":
    main()
