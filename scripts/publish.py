"""Stage tracked, public files for both Pages hosts. Run from a clean checkout."""

import os
from pathlib import Path
import shutil
import subprocess


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "dist"
PUBLIC = {
    "index.html", "404.html", "robots.txt", "sitemap.xml", "LICENSE",
    "blog/index.html", ".well-known/security.txt", ".well-known/openpgp4mps/proof.txt",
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
    return name.startswith(("assets/", "blog/posts/", "media/")) and path.suffix.lower() in EXTENSIONS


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
    print(f"Staged {len(files)} files in dist/")


if __name__ == "__main__":
    main()
