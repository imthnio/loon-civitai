#!/usr/bin/env python3
"""Build the merged Civitai Loon plugin and its single response script.

Outputs:
    scripts/civitai-direct.js   one Loon http-response script (ad-block CSS + panel)
    Plugins/Civitai.lpx         one importable plugin (rules + rewrites + MITM + script)

Usage:
    python3 build.py
    python3 build.py --script-url https://example.com/civitai-direct.js
    CIVITAI_SCRIPT_URL=https://example.com/civitai-direct.js python3 build.py
    python3 build.py --js-only
"""

from __future__ import annotations

import argparse
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
SCRIPTS = ROOT / "scripts"
PLUGINS = ROOT / "Plugins"
DEFAULT_SCRIPT_URL = (
    "https://raw.githubusercontent.com/imthnio/"
    "loon-civitai/main/scripts/civitai-direct.js"
)


def build_js() -> Path:
    page_source = (SRC / "page.js").read_text(encoding="utf-8")
    # The page script is embedded in an inline script tag. Escape any closing
    # tag sequence so arbitrary model/file names can never terminate it.
    inline_source = re.sub(r"</script", r"<\\/script", page_source, flags=re.I)
    adblock_css = (SRC / "adblock.css").read_text(encoding="utf-8").strip()
    wrapper = (SRC / "loon-wrapper.js").read_text(encoding="utf-8")
    for marker in ("__PAGE_SOURCE__", "__ADBLOCK_CSS__"):
        if marker not in wrapper:
            raise SystemExit(f"loon-wrapper.js is missing the {marker} marker")
    for marker in ("__SCRIPT_URL__",):
        if marker in wrapper:
            raise SystemExit(f"unexpected placeholder {marker} in loon-wrapper.js")
    built = wrapper.replace("__PAGE_SOURCE__", json.dumps(inline_source, ensure_ascii=False))
    built = built.replace("__ADBLOCK_CSS__", json.dumps(adblock_css, ensure_ascii=False))
    if "__PAGE_SOURCE__" in built or "__ADBLOCK_CSS__" in built:
        raise SystemExit("payload markers survived replacement")
    SCRIPTS.mkdir(parents=True, exist_ok=True)
    out = SCRIPTS / "civitai-direct.js"
    out.write_text(built, encoding="utf-8")
    return out


def build_plugin(script_url: str) -> Path:
    if not script_url or not script_url.startswith(("https://", "http://")):
        raise SystemExit(
            "A hosted script URL is required. Pass --script-url or set CIVITAI_SCRIPT_URL."
        )
    template_path = SRC / "Civitai.lpx.tpl"
    template = template_path.read_text(encoding="utf-8")
    if template.count("__SCRIPT_URL__") != 1:
        raise SystemExit("Civitai.lpx.tpl must contain exactly one __SCRIPT_URL__ marker")
    plugin = template.replace("__SCRIPT_URL__", script_url.strip())
    PLUGINS.mkdir(parents=True, exist_ok=True)
    out = PLUGINS / "Civitai.lpx"
    out.write_text(plugin, encoding="utf-8")
    return out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--script-url",
        default=os.environ.get("CIVITAI_SCRIPT_URL", DEFAULT_SCRIPT_URL),
        help="Public HTTPS URL where scripts/civitai-direct.js is hosted",
    )
    parser.add_argument("--js-only", action="store_true")
    args = parser.parse_args()

    js = build_js()
    print(f"built {js.relative_to(ROOT)} ({js.stat().st_size} bytes)")
    if not args.js_only:
        plugin = build_plugin(args.script_url)
        print(f"built {plugin.relative_to(ROOT)} ({plugin.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
