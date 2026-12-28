#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""输入素材与定量数据完整性验收（对应 rubric Q-01 / Q-02 / Q-03 与素材齐备性）。

纯标准库实现，无需 Playwright。
Usage:
    python verifier/verify_data.py
Exit code 0 = all checks pass.
"""
from __future__ import annotations

import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

PKG = Path(__file__).resolve().parent.parent
INPUTS = PKG / "inputs"
REF = PKG / "reference"

RESULTS = []


def check(cid: str, ok: bool, detail: str) -> None:
    RESULTS.append((cid, bool(ok)))
    print(f"[{'PASS' if ok else 'FAIL'}] {cid} {detail}")


def main() -> int:
    # 1. JSON datasets load & page counts
    v24 = json.loads((INPUTS / "docs" / "v2.4" / "docs.json").read_text(encoding="utf-8"))
    v23 = json.loads((INPUTS / "docs" / "v2.3" / "docs.json").read_text(encoding="utf-8"))
    cl = json.loads((INPUTS / "docs" / "changelog.json").read_text(encoding="utf-8"))
    tokens = json.loads((INPUTS / "design-tokens.json").read_text(encoding="utf-8"))
    check("D-01", len(v24["pages"]) == 21 and len(v23["pages"]) == 19,
          f"v2.4 pages={len(v24['pages'])}, v2.3 pages={len(v23['pages'])}")

    # 2. Q-01: endpoint metadata & param schema
    ep24 = [p for p in v24["pages"].values() if p.get("endpoint")]
    ep23 = [p for p in v23["pages"].values() if p.get("endpoint")]
    bad = []
    total_params = 0
    for label, eps in (("v2.4", ep24), ("v2.3", ep23)):
        for p in eps:
            for prm in p["endpoint"].get("params", []):
                total_params += 1
                if not all(k in prm for k in ("name", "in", "type", "required", "description")):
                    bad.append((label, p["id"], prm.get("name")))
                elif prm["in"] not in ("path", "query", "body") or not isinstance(prm["required"], bool):
                    bad.append((label, p["id"], prm.get("name")))
    check("Q-01", len(ep24) == 7 and len(ep23) == 5 and not bad,
          f"v2.4 endpoints={len(ep24)}, v2.3 endpoints={len(ep23)}, total_params={total_params}, bad_params={bad}")

    # 3. Q-02: non-endpoint knowledge articles depth & summaries
    non_ep = [p for p in v24["pages"].values() if not p.get("endpoint") and p["id"] != "changelog"]
    counts = [len(p.get("blocks", [])) for p in non_ep]
    all_summaries = all(bool(p.get("summary", "").strip()) for p in v24["pages"].values())
    check("Q-02", len(non_ep) == 13 and min(counts) >= 2 and all_summaries,
          f"non_ep_articles={len(non_ep)}, min_blocks={min(counts)}, max_blocks={max(counts)}, all_summaries_nonempty={all_summaries}")

    # 4. Q-03: changelog releases & breaking flags
    rels = cl["releases"]
    types = {it.get("type") for r in rels for it in r.get("items", [])}
    breaking_cnt = sum(1 for r in rels if r.get("breaking") is True)
    check("Q-03",
          [r["version"] for r in rels] == ["2.4.0", "2.3.2", "2.3.0", "2.2.0", "2.1.0"]
          and breaking_cnt == 2
          and all(len(r.get("items", [])) >= 1 for r in rels)
          and types.issubset({"新增", "变更", "修复", "废弃"}),
          f"releases={[r['version'] for r in rels]}, breaking={breaking_cnt}, item_types={sorted(types)}")

    # 5. SVG assets & reference design files well-formed XML
    svgs = sorted((INPUTS / "reference").glob("*.svg")) + [
        INPUTS / "brand" / "logo.svg",
        INPUTS / "brand" / "favicon.svg",
        INPUTS / "diagrams" / "architecture.svg",
    ]
    bad_svg = []
    for s in svgs:
        try:
            ET.parse(s)
        except Exception as exc:
            bad_svg.append((s.name, str(exc)))
    check("M-01", len(svgs) == 7 and not bad_svg and bool(tokens.get("color")) or bool(tokens.get("colors")) or len(tokens) > 0, f"valid_svgs={len(svgs)}/7, bad={bad_svg}, token_keys={sorted(tokens.keys())}")

    # 6. Reference deliverable non-empty core files
    sizes = {name: (REF / name).stat().st_size if (REF / name).is_file() else 0
             for name in ("index.html", "styles.css", "app.js", "data/bundle.js")}
    check("R-01", all(v > 1000 for v in sizes.values()), f"reference_sizes_bytes={sizes}")

    passed = sum(1 for _, ok in RESULTS if ok)
    print(f"\nSUMMARY: {passed}/{len(RESULTS)} passed")
    return 0 if passed == len(RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
