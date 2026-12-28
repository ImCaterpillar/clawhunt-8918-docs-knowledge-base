#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Negative & mutation test harness for verifier/verify.py.

Creates temporary copies of reference/, injects realistic defects, and asserts
that verify.py exits non-zero and flags the relevant rubric checks.

Usage:
    python verifier/run_mutations.py
"""
from __future__ import annotations
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PKG_ROOT = Path(__file__).resolve().parent.parent
VERIFY = PKG_ROOT / "verifier" / "verify.py"
REF = PKG_ROOT / "reference"


def run_verify(target: Path, browser: bool = True) -> dict:
    env = dict(os.environ, PYTHONIOENCODING="utf-8")
    cmd = [sys.executable, str(VERIFY), "--target", str(target)]
    if not browser:
        cmd.append("--no-browser")
    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", env=env)
    lines = proc.stdout.splitlines()
    failed_ids = [l.split()[1] for l in lines if l.startswith("[FAIL]")]
    passed_lines = [l for l in lines if l.startswith("[PASS]")]
    return {
        "exit_code": proc.returncode,
        "passed": len(passed_lines),
        "failed": len(failed_ids),
        "failed_ids": failed_ids,
        "caught": proc.returncode != 0,
    }


def copy_ref(dst: Path) -> None:
    shutil.copytree(REF, dst)


def main() -> int:
    cases = {}
    tmp = Path(tempfile.mkdtemp(prefix="nexusgate_mut_"))
    try:
        empty = tmp / "empty"
        empty.mkdir()
        cases["negative_empty_directory"] = run_verify(empty)

        # M1: remove simulator input listener -> real-time curl/JSON preview breaks
        m1 = tmp / "M1"
        copy_ref(m1)
        p = m1 / "app.js"
        txt = p.read_text(encoding="utf-8").replace("ctrl.addEventListener('input', renderPreview);", "")
        p.write_text(txt, encoding="utf-8")
        cases["M1_simulator_no_input_listener"] = run_verify(m1)

        # M2: fake version switch (2.3 data replaced by 2.4 data)
        m2 = tmp / "M2"
        copy_ref(m2)
        bp = m2 / "data" / "bundle.js"
        raw = bp.read_text(encoding="utf-8")
        data = json.loads(raw[len("window.NEXUS_DATA = "):].rstrip(";\n"))
        data["versions"]["2.3"] = json.loads(json.dumps(data["versions"]["2.4"]))
        bp.write_text("window.NEXUS_DATA = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
        cases["M2_fake_version_diff"] = run_verify(m2)

        # M3: hide left sidebar in CSS -> visual tree requirement broken
        m3 = tmp / "M3"
        copy_ref(m3)
        cp = m3 / "styles.css"
        cp.write_text(cp.read_text(encoding="utf-8") + "\n#sidebar { display: none !important; }\n.app-main { display: block !important; }\n", encoding="utf-8")
        cases["M3_sidebar_hidden_css"] = run_verify(m3)

        # M4: inject external CDN script -> offline requirement broken
        m4 = tmp / "M4"
        copy_ref(m4)
        ip = m4 / "index.html"
        ip.write_text(ip.read_text(encoding="utf-8") + '<script src="https://cdn.jsdelivr.net/npm/lodash@4.17.21/lodash.min.js"></script>\n', encoding="utf-8")
        cases["M4_external_cdn_dependency"] = run_verify(m4, browser=False)

        # M5: version select handler no-op
        m5 = tmp / "M5"
        copy_ref(m5)
        p5 = m5 / "app.js"
        p5.write_text(p5.read_text(encoding="utf-8").replace("state.version = v;", "state.version = state.version;"), encoding="utf-8")
        cases["M5_version_select_noop"] = run_verify(m5)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    out = PKG_ROOT / "verifier" / "selftest_results.json"
    out.write_text(json.dumps(cases, ensure_ascii=False, indent=2), encoding="utf-8")

    all_caught = True
    print("=== Negative & Mutation Test Summary ===")
    for name, info in cases.items():
        status = "CAUGHT (non-zero exit)" if info["caught"] else "ESCAPED (BUG IN VERIFIER!)"
        if not info["caught"]:
            all_caught = False
        print(f"{name:32s} -> exit={info['exit_code']}, failed={info['failed']}/{info['passed'] + info['failed']}, "
              f"failed_ids={info['failed_ids']} [{status}]")
    return 0 if all_caught else 1


if __name__ == "__main__":
    sys.exit(main())
