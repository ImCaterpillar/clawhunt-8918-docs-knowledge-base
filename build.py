#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Zero-dependency build script for NexusGate Developer Documentation Center.

Reads the design & doc datasets from pkg/inputs/ and emits a self-contained static
website into pkg/reference/ (or a custom output directory).

Usage:
    python build.py [--out reference]
"""
from __future__ import annotations
import argparse
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
INPUTS = ROOT / "inputs"


def collect_assets(out_dir: Path) -> None:
    assets = out_dir / "assets"
    diagrams = assets / "diagrams"
    diagrams.mkdir(parents=True, exist_ok=True)
    shutil.copy2(INPUTS / "brand" / "logo.svg", assets / "logo.svg")
    shutil.copy2(INPUTS / "brand" / "favicon.svg", assets / "favicon.svg")
    shutil.copy2(INPUTS / "diagrams" / "architecture.svg", diagrams / "architecture.svg")


def build_bundle() -> str:
    v24 = json.loads((INPUTS / "docs" / "v2.4" / "docs.json").read_text(encoding="utf-8"))
    v23 = json.loads((INPUTS / "docs" / "v2.3" / "docs.json").read_text(encoding="utf-8"))
    changelog = json.loads((INPUTS / "docs" / "changelog.json").read_text(encoding="utf-8"))
    tokens = json.loads((INPUTS / "design-tokens.json").read_text(encoding="utf-8"))
    payload = {
        "project": "NexusGate Developer Hub",
        "tokens": tokens,
        "versions": {"2.4": v24, "2.3": v23},
        "changelog": changelog,
    }
    return "window.NEXUS_DATA = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n"


def main() -> None:
    parser = argparse.ArgumentParser(description="Build NexusGate static docs site")
    parser.add_argument("--out", default="reference", help="Output directory relative to pkg/")
    args = parser.parse_args()

    out_dir = (ROOT / args.out).resolve()
    if ROOT not in out_dir.parents and out_dir != ROOT:
        raise SystemExit("Output directory must stay inside package root")

    out_dir.mkdir(parents=True, exist_ok=True)
    collect_assets(out_dir)

    data_dir = out_dir / "data"
    data_dir.mkdir(parents=True, exist_ok=True)
    bundle = build_bundle()
    (data_dir / "bundle.js").write_text(bundle, encoding="utf-8")

    for name in ("index.html", "styles.css", "app.js"):
        src = ROOT / "reference" / name
        dst = out_dir / name
        if src.resolve() != dst.resolve():
            shutil.copy2(src, dst)

    print(f"[build] OK -> {out_dir}")
    print(f"[build] bundle size = {len(bundle.encode('utf-8'))} bytes")


if __name__ == "__main__":
    main()
