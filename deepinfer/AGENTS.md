# AGENTS.md

Slide deck + speech script that walks through https://github.com/deepseek-ai/DeepInfer.

- `src/slides/NN-*.html` — slide sources (one file per section, several `<section class="slide">` each).
- `src/deck.css`, `src/deck.js` — deck framework (1920×1080 stage, steps, overview, notes, presenter window).
- `python3 build.py` — assembles the single-file `index.html` and regenerates `speech.md` from each slide's `<aside class="notes">`. Never edit `index.html` or `speech.md` by hand; edit the slide sources and rebuild.
- `python3 build.py --only 04 --out /tmp/x.html` — preview one section.

## Lessons

- In `deck.css` the colour-role classes (`.k-prefill`, `.k-decode`, …) must be declared AFTER the components (`.box`, `.chip`, `.node`, `.bar`) because components reset `--k`/`--k-bg` at the same specificity; declaring roles first makes every box render grey.
- Slide QA URLs: `index.html?all#<slide-id>` reveals all steps; `index.html?step=2#<slide-id>` shows a given step. Headless screenshot: `google-chrome --headless=new --window-size=1920,1080 --screenshot=out.png "file://…/index.html?all#id"` (run through `~/.claude/bin/heavy-gate` on this machine).
- Facts on slides must come from the DeepInfer repo or its `doc/inference_deployment_qa.md`; the repo never expands the acronyms YOCO / MLA / MQA, so the deck does not either. Numbers read off the benchmark PNGs are marked 「约」.
- The DeepInfer `vendor/` submodules are empty in a plain clone; claims about FlashMLA / DeepGEMM / DeepEP internals cannot be verified from this repo alone.
