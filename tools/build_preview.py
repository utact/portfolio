"""Build a local preview of the full portfolio."""
import base64
import mimetypes
import re
from pathlib import Path
from urllib.parse import urlsplit

if __package__:
    from .check_portfolio import check
else:
    from check_portfolio import check

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
mimetypes.add_type("image/webp", ".webp")


def embedded(path):
    mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    return "data:" + mime + ";base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def build_page(source, output, pages):
    page = source.read_text(encoding="utf-8")

    def page_link(match):
        target = match[1]
        return 'href="' + pages[target].name

    page = re.sub(r'href="([\w-]+\.html)(?=[#"])', page_link, page)

    def resource(match):
        attribute, name = match.groups()
        path = WEB / name
        if not path.is_file():
            raise FileNotFoundError(path)
        # Keep large, on-demand media beside the preview to avoid loading it on entry.
        url = "../web/" + name if attribute == "data-full-src" or path.suffix in {".mp4", ".pdf"} else embedded(path)
        return f'{attribute}="{url}"'

    page = re.sub(r'\b(src|srcset|href|poster|data-src|data-full-src)="(assets/[^"]+|favicon\.ico)"', resource, page)

    def stylesheet(match):
        path = WEB / urlsplit(match[1]).path
        css = path.read_text(encoding="utf-8")
        css = re.sub(r'url\("([.][.]/assets/[^"]+)"\)', lambda m: f'url("{embedded(path.parent / m[1])}")', css)
        return "<style>\n" + css + "\n</style>"

    page = re.sub(r'<link rel="stylesheet" href="([^"]+)">', stylesheet, page)
    scripts = re.findall(r'<script defer src="([^"]+)"></script>', page)
    page = re.sub(r'\s*<script defer src="[^"]+"></script>', "", page)
    code = "\n".join("<script>\n" + (WEB / urlsplit(name).path).read_text(encoding="utf-8") + "\n</script>" for name in scripts)
    page = page.replace("</body>", code + "\n</body>")
    output.write_bytes(page.encode("utf-8"))


def main():
    problems = check(WEB)
    if problems:
        raise SystemExit("\n".join(problems))
    folder = ROOT / ".local"
    folder.mkdir(exist_ok=True)
    pages = {}
    for source in WEB.glob("*.html"):
        suffix = "" if source.stem == "index" else "-" + source.stem
        pages[source.name] = folder / f"portfolio-preview{suffix}.html"
    for name, output in pages.items():
        build_page(WEB / name, output, pages)


if __name__ == "__main__":
    main()
