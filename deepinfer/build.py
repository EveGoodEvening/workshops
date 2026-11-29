#!/usr/bin/env python3
"""Assemble src/ into a single self-contained index.html and extract the speech script.

    python3 build.py

Slides live in src/slides/NN-*.html (each file = one or more <section class="slide">).
Each slide's <aside class="notes"> is both the in-deck speaker note (press N) and the
source of speech.md, so the script and the slides cannot drift apart.
"""
import argparse
import base64
import html
import re
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "src"

SHELL = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DeepInfer 源码导读</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&family=Noto+Sans+SC:wght@400;500;700&display=swap" rel="stylesheet">
<style>
{css}
</style>
<script>
{js}
</script>
</head>
<body>
<main id="stage">
{slides}
<nav id="rail" aria-label="章节进度"></nav>
</main>
<div id="notes"><div id="clock">00:00</div><div id="notes-body"></div><div id="next-title"></div></div>
<div id="help">
<div><kbd>→</kbd><kbd>空格</kbd>下一步</div><div><kbd>←</kbd>上一步</div>
<div><kbd>O</kbd>总览</div><div><kbd>N</kbd>讲稿</div><div><kbd>P</kbd>演讲者窗口</div>
<div><kbd>F</kbd>全屏</div><div><kbd>?</kbd>帮助</div>
</div>
</body>
</html>
"""

SECTION_RE = re.compile(r"<section\b[^>]*class=\"[^\"]*\bslide\b[^\"]*\"[^>]*>.*?</section>", re.S)
NOTES_RE = re.compile(r"<aside class=\"notes\">(.*?)</aside>", re.S)
TITLE_RE = re.compile(r"<h[12][^>]*>(.*?)</h[12]>", re.S)
SEC_RE = re.compile(r"data-sec=\"([^\"]+)\"")


def strip_tags(s: str) -> str:
    s = re.sub(r"<br\s*/?>", "\n", s)
    s = re.sub(r"</p>\s*", "\n\n", s)
    s = re.sub(r"<code>(.*?)</code>", r"`\1`", s, flags=re.S)
    s = re.sub(r"<(b|strong)>(.*?)</\1>", r"**\2**", s, flags=re.S)
    s = re.sub(r"<[^>]+>", "", s)
    return html.unescape(s)


def inline_assets(s: str) -> str:
    """<img src="assets/x.png"> -> data URI, so index.html stays a single file."""
    def repl(m: re.Match) -> str:
        data = base64.b64encode((SRC / "assets" / m.group(1)).read_bytes()).decode()
        return f'src="data:image/png;base64,{data}"'
    return re.sub(r'src="assets/([\w.-]+\.png)"', repl, s)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="build only slide files whose name starts with this prefix (preview)")
    ap.add_argument("--out", help="output html path (default: index.html; required with --only)")
    args = ap.parse_args()
    files = sorted((SRC / "slides").glob(f"{args.only or ''}*.html"))
    slides = inline_assets("\n".join(f.read_text(encoding="utf-8").strip() for f in files))
    out = SHELL.format(
        css=(SRC / "deck.css").read_text(encoding="utf-8"),
        js=(SRC / "deck.js").read_text(encoding="utf-8"),
        slides=slides,
    )
    if args.only:
        if not args.out:
            ap.error("--only needs --out")
        Path(args.out).write_text(out, encoding="utf-8")
        print(f"preview {args.out}: {len(SECTION_RE.findall(slides))} slides")
        return
    Path(args.out or ROOT / "index.html").write_text(out, encoding="utf-8")

    md = []
    head = SRC / "speech_head.md"
    if head.exists():
        md.append(head.read_text(encoding="utf-8").strip() + "\n")
    n = 0
    for sec in SECTION_RE.findall(slides):
        n += 1
        m = SEC_RE.search(sec[: sec.index(">") + 1])
        if m:
            md.append(f"\n## {m.group(1)}\n")
        t = TITLE_RE.search(sec)
        title = " ".join(strip_tags(t.group(1)).split()) if t else "（无标题）"
        md.append(f"\n### {n}. {title}\n")
        note = NOTES_RE.search(sec)
        if note:
            paras = [" ".join(p.split()) for p in strip_tags(note.group(1)).split("\n\n")]
            md.append("\n\n".join(p for p in paras if p) + "\n")
    (ROOT / "speech.md").write_text("\n".join(md), encoding="utf-8")
    print(f"index.html: {n} slides from {len(files)} files, {len(out) // 1024} KB; speech.md written")


if __name__ == "__main__":
    main()
