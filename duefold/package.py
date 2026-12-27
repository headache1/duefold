"""Create offline artefacts from a fixed allowlist. Never collect the local environment."""
import base64
import html
import zipfile

from .prepare import ROOT

WEB = ROOT / "web"
DIST = ROOT / "release"
FILES = (
    ".gitattributes .gitignore .python-version pyproject.toml uv.lock README.md STUDY.md PROTOCOL.md TIES.md "
    "data/README.md data/reports.csv.gz "
    "duefold/__init__.py duefold/cohorts.py duefold/model.py duefold/prepare.py "
    "duefold/evaluate.py duefold/replay.py duefold/audit.py duefold/package.py "
    "duefold/lock.py duefold/ties.py duefold/diagnostics.py duefold/verify.py "
    "tests/test_ties.py results/locked.json results/ties.json results/diagnostics.json "
    "media/Duefold.mp4 media/Duefold.en.vtt media/example.json duefold/receipt.py "
    "CUTOFF.md duefold/frontier.py results/frontier.json tests/test_frontier.py "
    "web/audit.js web/audit.css web/frontier.js web/onecall.js web/onecall.css web/ties.js web/diagnostics.js "
    "tests/test_duefold.py results/development.json results/test.json results/sensitivity.json "
    "web/app.js web/styles.css web/index.html web/mark.svg web/favicon.svg web/report.js"
).split()


def portable(*, embed_film=True):
    page = (WEB / "index.html").read_text(encoding="utf8")
    icon = base64.b64encode((WEB / "favicon.svg").read_bytes()).decode("ascii")
    page = page.replace('href="favicon.svg"', f'href="data:image/svg+xml;base64,{icon}"')
    page = page.replace('href="index.html"', 'href="#main" data-home')
    film = "Duefold.mp4"
    if embed_film:
        film = "data:video/mp4;base64," + base64.b64encode((ROOT / "media/Duefold.mp4").read_bytes()).decode("ascii")
    page = page.replace("../media/Duefold.mp4", film)
    for file in ("styles.css", "onecall.css", "audit.css"):
        css = (WEB / file).read_text(encoding="utf8")
        page = page.replace(f'<link rel="stylesheet" href="{file}">', f"<style>{css}</style>")
    for file in ("report.js", "ties.js", "diagnostics.js", "app.js", "frontier.js", "audit.js", "onecall.js"):
        source = (WEB / file).read_text(encoding="utf8")
        assert "</script" not in source.lower()
        source = source.replace('href="../README.md"', 'href="#methods"')
        page = page.replace(f'<script src="{file}"></script>', f"<script>{source}</script>")
    notes = html.escape((ROOT / "STUDY.md").read_text(encoding="utf8"))
    assert '<script src=' not in page and 'rel="stylesheet"' not in page
    return page.replace("</footer>", '<details id="methods" style="padding:16px"><summary>Research notes and attribution</summary>'
        '<pre style="white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;max-width:90ch">'
        + notes + '</pre></details></footer>').replace("</body>", """<script>
document.addEventListener('click', function (event) {
  if (event.target.closest('a[href="#methods"]')) document.getElementById('methods').open = true;
  if (event.target.closest('a[data-home]')) {event.preventDefault(); document.getElementById('tab-call').click();}
});
</script></body>""")


def package():
    DIST.mkdir(exist_ok=True)
    (DIST / "Duefold-One-Call.html").write_text(portable(), encoding="utf8", newline="\n")
    site = DIST / "Duefold-live"
    site.mkdir(exist_ok=True)
    (site / "index.html").write_text(portable(embed_film=False), encoding="utf8", newline="\n")
    for file in ("Duefold.mp4", "Duefold.en.vtt"):
        (site / file).write_bytes((ROOT / "media" / file).read_bytes())
    with zipfile.ZipFile(DIST / "Duefold-live.zip", "w") as archive:
        for file in ("index.html", "Duefold.mp4", "Duefold.en.vtt"):
            info = zipfile.ZipInfo(file, (2026, 12, 27, 0, 0, 0))
            archive.writestr(info, (site / file).read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(DIST / "Duefold-One-Call-source.zip", "w") as archive:
        for file in FILES:
            info = zipfile.ZipInfo("Duefold/" + file, (2026, 12, 27, 0, 0, 0))
            archive.writestr(info, (ROOT / file).read_bytes(), compress_type=zipfile.ZIP_DEFLATED)


if __name__ == "__main__":
    package()
