from pathlib import Path

root = Path(__file__).resolve().parent
payload = (root / "src/index.json").read_text(encoding="utf8")


def source(name):
    return (root / "src" / name).read_text(encoding="utf-8-sig")


html = (
    source("page.html")
    .replace("/*INDEX*/", payload)
    .replace("/*CORE*/", source("core.js"))
    .replace("/*UI*/", source("ui.js"))
)
(root / "index.html").write_text(html, encoding="utf8")
