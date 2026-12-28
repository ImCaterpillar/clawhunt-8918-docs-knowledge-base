#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""NexusGate 文档中心自动验收脚本（rubric 可判定项自动映射）。

Usage:
    python verifier/verify.py                         # 验收默认 reference/
    python verifier/verify.py --target /path/to/site  # 验收指定目录（可用于空目录负例与变异测试）
    python verifier/verify.py --no-browser            # 仅跑静态检查

Browser checks use Playwright (Python) with Chromium.
Exit code 0 = all checks pass; non-zero = failed count > 0.
"""
from __future__ import annotations
import argparse
import json
import os
import re
import socket
import sys
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PKG_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_TARGET = PKG_ROOT / "reference"

RESULTS = []


def record(rid: str, category: str, ok: bool, detail: str = "") -> None:
    RESULTS.append({"id": rid, "category": category, "pass": bool(ok), "detail": detail})
    print(f"[{'PASS' if ok else 'FAIL'}] {rid} ({category}) {detail}")


def check_static(target: Path) -> None:
    required = ["index.html", "styles.css", "app.js", "data/bundle.js"]
    missing = [f for f in required if not (target / f).is_file()]
    record("S-01", "static", not missing, f"target={target}, missing={missing}")
    html_text = (target / "index.html").read_text(encoding="utf-8", errors="replace") if (target / "index.html").is_file() else ""
    js_text = (target / "app.js").read_text(encoding="utf-8", errors="replace") if (target / "app.js").is_file() else ""
    css_text = (target / "styles.css").read_text(encoding="utf-8", errors="replace") if (target / "styles.css").is_file() else ""
    combined = html_text + "\n" + js_text + "\n" + css_text

    # SEC-01: no external CDN scripts/styles/images/fonts (xmlns allowed)
    external_tags = re.findall(r'<(?:script|link|img)[^>]+(?:src|href)=["\']https?://[^"\']+["\']', html_text, re.I)
    css_external = re.findall(r'@import\s+url\(|url\(\s*["\']?https?://', css_text, re.I)
    external_fetch = re.findall(r'\bfetch\s*\(\s*["\']https?://', js_text)
    record("S-02", "static", (target / "data" / "bundle.js").is_file() and not (external_tags or css_external or external_fetch),
           f"external_tags={len(external_tags)}, css_import={len(css_external)}, external_fetch={len(external_fetch)}")

    bundle_text = (target / "data" / "bundle.js").read_text(encoding="utf-8", errors="replace") if (target / "data" / "bundle.js").is_file() else ""
    ok_bundle = False
    diff_ok = False
    if bundle_text.startswith("window.NEXUS_DATA = "):
        try:
            data = json.loads(bundle_text[len("window.NEXUS_DATA = "):].rstrip(";\n"))
            v24 = data["versions"]["2.4"]
            v23 = data["versions"]["2.3"]
            ok_bundle = len(v24["pages"]) == 21 and len(v23["pages"]) == 19
            diff_ok = ("api-policies" in v24["pages"] and "api-policies" not in v23["pages"]
                       and "api-realtime" in v24["pages"] and "api-realtime" not in v23["pages"]
                       and any(p["name"] == "max_output_tokens" for p in v24["pages"]["api-chat-completions"]["endpoint"]["params"])
                       and any(p["name"] == "max_tokens" for p in v23["pages"]["api-chat-completions"]["endpoint"]["params"]))
        except Exception as exc:
            diff_ok = False
            ok_bundle = False
    record("S-03", "static", ok_bundle and diff_ok, f"bundle_valid={ok_bundle}, real_version_diff={diff_ok}")

    # Assets present
    assets_ok = all((target / p).is_file() for p in ["assets/logo.svg", "assets/favicon.svg", "assets/diagrams/architecture.svg"])
    record("S-04", "static", assets_ok, "logo/favicon/architecture.svg bundled locally")


def free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_browser(target: Path, evidence_dir: Path | None) -> None:
    from playwright.sync_api import sync_playwright

    port = free_port()
    handler = partial(QuietHandler, directory=str(target.resolve()))
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()
    base = f"http://127.0.0.1:{port}/"
    origin = f"http://127.0.0.1:{port}"

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            ctx = browser.new_context(viewport={"width": 1440, "height": 960}, permissions=["clipboard-read", "clipboard-write"])
            page = ctx.new_page()
            page.set_default_timeout(6000)
            page_errors = []
            external_requests = []
            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.on("request", lambda req: external_requests.append(req.url) if not req.url.startswith(origin) and not req.url.startswith("data:") else None)

            page.goto(base, wait_until="networkidle")
            page.wait_for_selector("#nav-tree .nav-item")

            # V-01: three-column layout & sizes
            dims = page.evaluate("""() => {
                const tb = document.querySelector('.topbar').getBoundingClientRect();
                const sb = document.getElementById('sidebar').getBoundingClientRect();
                const toc = document.getElementById('toc-sidebar').getBoundingClientRect();
                return {topH: tb.height, sbW: sb.width, tocW: toc.width};
            }""")
            v01 = abs(dims["topH"] - 64) <= 1 and abs(dims["sbW"] - 280) <= 1 and abs(dims["tocW"] - 240) <= 1
            record("V-01", "visual", v01, f"measured={dims}")

            # V-02: active nav highlight + method badges
            active_info = page.evaluate("""() => {
                const act = document.querySelector('.nav-item.active');
                const badges = Array.from(document.querySelectorAll('.method-badge')).map(b => b.textContent.trim());
                return {text: act ? act.textContent : '', bg: act ? getComputedStyle(act).backgroundColor : '', badges};
            }""")
            record("V-02", "visual", "快速上手" in active_info["text"] and active_info["bg"] not in ("", "rgba(0, 0, 0, 0)")
                   and all(m in active_info["badges"] for m in ["GET", "POST", "DELETE"]),
                   f"active={active_info['text']!r}, badges_sample={active_info['badges'][:5]}")

            # F-01: nav group collapse + route hash sync
            sidebar_visible = page.locator("#sidebar").is_visible() and page.locator("#sidebar").bounding_box()["width"] >= 200
            if sidebar_visible:
                first_toggle = page.locator(".nav-group-toggle").nth(2)
                before_visible = page.locator(".nav-group-items").nth(2).is_visible()
                first_toggle.click()
                after_collapsed = not page.locator(".nav-group-items").nth(2).is_visible()
                first_toggle.click()
                page.locator('.nav-item[data-page-id="rate-limiting"]').click()
                page.wait_for_timeout(80)
                hash_ok = page.url.endswith("#/doc/rate-limiting") and "令牌桶" in page.locator("#article-container").inner_text()
                record("F-01", "functional", before_visible and after_collapsed and hash_ok, f"group_collapse={after_collapsed}, hash={page.url.split('#')[-1]}")
            else:
                record("F-01", "functional", False, "sidebar is not visible at desktop 1440px viewport")

            # F-02: code copy + multi-language tabs on quickstart
            page.goto(base + "#/doc/quickstart")
            page.wait_for_selector("[data-testid='code-tabs']")
            tab_btns = page.locator("[data-testid='code-tabs'] .code-tab-btn")
            tabs_count = tab_btns.count()
            first_code = page.locator("[data-testid='code-tabs'] .code-block pre").inner_text()
            tab_btns.nth(1).click()
            page.wait_for_timeout(60)
            second_code = page.locator("[data-testid='code-tabs'] .code-block pre").inner_text()
            tabs_ok = tabs_count == 3 and "from nexusgate" in second_code and second_code != first_code
            copy_btn = page.locator("[data-testid='code-tabs'] .copy-btn").first
            copy_btn.click()
            page.wait_for_timeout(80)
            copied_txt = copy_btn.inner_text()
            clip_txt = page.evaluate("navigator.clipboard.readText()")
            record("F-02", "functional", tabs_ok and copied_txt == "已复制" and clip_txt.replace("\r\n", "\n") == second_code,
                   f"tabs={tabs_count}, btn_after_copy={copied_txt!r}, clipboard_match={clip_txt.replace("\r\n", "\n") == second_code}")

            # V-03: code syntax highlight spans present
            tok_count = page.locator(".tok-kw, .tok-str, .tok-num, .tok-com").count()
            record("V-03", "visual", tok_count >= 10, f"syntax_token_spans={tok_count}")

            # F-03: full-text search, case-insensitive, mark highlight & clear restore
            search_input = page.locator("#search-input")
            search_input.fill("CACHE_TTL")
            page.wait_for_timeout(250)
            results_count = page.locator(".search-result").count()
            snippet_marks = page.locator(".search-result mark").count()
            tree_hidden = not page.locator("#nav-tree").is_visible()
            # Click a result
            page.locator('.search-result[data-result-id="caching"], .search-result[data-result-id="api-chat-completions"]').first.click()
            page.wait_for_timeout(250)
            body_marks = page.locator("#article-container mark").count()
            first_mark_visible = page.locator("#article-container mark").first.is_visible() if body_marks > 0 else False
            # Clear via Escape
            search_input.focus()
            page.keyboard.press("Escape")
            page.wait_for_timeout(150)
            restored = (search_input.input_value() == "" and page.locator("#nav-tree").is_visible()
                        and page.locator("#article-container mark").count() == 0 and page.locator("#search-panel").is_hidden())
            record("F-03", "functional", results_count >= 2 and snippet_marks >= 2 and tree_hidden and body_marks >= 1 and first_mark_visible and restored,
                   f"case_insensitive_results={results_count}, snippet_marks={snippet_marks}, body_marks={body_marks}, restored_after_clear={restored}")

            # SEC-02: XSS & regex safety in search
            xss_probe = '<img src=x onerror=window.__xss=1>'
            search_input.fill(xss_probe)
            page.wait_for_timeout(250)
            search_input.fill("c++ [ (")
            page.wait_for_timeout(250)
            xss_safe = (page.evaluate("window.__xss === undefined")
                        and page.evaluate("document.querySelectorAll('#search-panel img').length === 0")
                        and len(page_errors) == 0)
            search_input.fill("")
            page.wait_for_timeout(200)
            record("SEC-02", "functional", xss_safe, f"page_errors={len(page_errors)}")

            # F-04: version switching with real data diff + persistence + invalid fallback
            page.goto(base + "#/doc/api-chat-completions")
            page.wait_for_timeout(100)
            v24_params = " ".join(page.locator("[data-testid='params-table'] tbody tr td:first-child").all_inner_texts())
            v24_sim_has_cache = page.locator('[data-param="cache_ttl"]').count() == 1
            page.select_option("#version-select", "2.3")
            page.wait_for_timeout(150)
            v23_params = " ".join(page.locator("[data-testid='params-table'] tbody tr td:first-child").all_inner_texts())
            v23_sim_has_cache = page.locator('[data-param="cache_ttl"]').count() == 0
            policies_nav_v23 = page.locator('.nav-item[data-page-id="api-policies"]').count() == 0
            diff_badge = page.locator("[data-testid='version-diff']").is_visible()
            page.reload(wait_until="networkidle")
            page.wait_for_selector("#article-container .article-title")
            persisted_ver = page.locator("#version-select").input_value()
            persisted_params = " ".join(page.locator("[data-testid='params-table'] tbody tr td:first-child").all_inner_texts())
            # switch back to v2.4, navigate to policies then switch to v2.3 -> fallback
            page.select_option("#version-select", "2.4")
            page.wait_for_timeout(100)
            policies_v24 = page.locator('.nav-item[data-page-id="api-policies"]').count() == 1
            page.goto(base + "#/doc/api-policies")
            page.wait_for_timeout(100)
            page.select_option("#version-select", "2.3")
            page.wait_for_timeout(150)
            fallback_ok = ("#page" not in page.url and "api-policies" not in page.url
                           and page.locator("#version-notice").is_visible()
                           and page.locator("#article-container .article-title").inner_text() == "5 分钟快速上手")
            record("F-04", "functional",
                   ("max_output_tokens" in v24_params and "max_tokens" not in v24_params and v24_sim_has_cache
                    and "max_tokens" in v23_params and "max_output_tokens" not in v23_params and v23_sim_has_cache
                    and policies_nav_v23 and diff_badge and persisted_ver == "2.3" and "max_tokens" in persisted_params
                    and policies_v24 and fallback_ok),
                   f"v24_has_output_tokens={'max_output_tokens' in v24_params}, v23_has_max_tokens={'max_tokens' in v23_params}, persistence={persisted_ver}, fallback={fallback_ok}")

            # F-05: simulator real-time curl/JSON, validation, path/query, local mock response (no external req)
            page.select_option("#version-select", "2.4")
            page.goto(base + "#/doc/api-chat-completions")
            page.wait_for_selector("[data-testid='api-simulator']")
            curl_before = page.locator(".sim-preview-pane pre").inner_text()
            temp_input = page.locator('[data-param="temperature"]')
            temp_input.fill("1.3")
            temp_input.dispatch_event("input")
            page.wait_for_timeout(80)
            curl_after = page.locator(".sim-preview-pane pre").inner_text()
            # JSON tab
            page.locator('.sim-tab[data-ptab="json"]').click()
            page.wait_for_timeout(60)
            json_after = page.locator(".sim-preview-pane pre").inner_text()
            # Out-of-range number
            temp_input.fill("5")
            temp_input.dispatch_event("input")
            page.wait_for_timeout(80)
            err_visible = page.locator("[data-testid='sim-errors']").is_visible()
            invalid_attr = temp_input.get_attribute("aria-invalid")
            # Reset clears errors
            page.locator("[data-testid='sim-reset']").click()
            page.wait_for_timeout(80)
            reset_ok = temp_input.input_value() == "0.7" and not page.locator("[data-testid='sim-errors']").is_visible()
            # Invalid JSON
            msg_area = page.locator('[data-param="messages"]')
            msg_area.fill("{bad json")
            msg_area.dispatch_event("input")
            page.wait_for_timeout(80)
            json_err = page.locator("[data-testid='sim-errors']").is_visible()
            page.locator("[data-testid='sim-reset']").click()
            page.locator(".sim-tab[data-ptab='curl']").click()
            # Click simulate send -> 200 OK response, zero external requests
            ext_before = len(external_requests)
            page.locator("[data-testid='sim-send']").click()
            page.wait_for_timeout(100)
            resp_text = page.locator("[data-testid='sim-response']").inner_text()
            ext_after = len(external_requests)
            record("F-05", "functional",
                   ("1.3" in curl_after and curl_after != curl_before and '"temperature": 1.3' in json_after
                    and err_visible and invalid_attr == "true" and reset_ok and json_err
                    and "HTTP 200 OK" in resp_text and ext_after == ext_before and len(external_requests) == 0),
                   f"curl_updated={'1.3' in curl_after}, range_err={err_visible}, reset_ok={reset_ok}, json_err={json_err}, mock_200={'HTTP 200 OK' in resp_text}, ext_requests={len(external_requests)}")

            # Path + query parameters
            page.goto(base + "#/doc/api-keys-revoke")
            page.wait_for_selector("[data-testid='api-simulator']")
            key_input = page.locator('[data-param="key_id"]')
            key_input.fill("ngk_test_99")
            key_input.dispatch_event("input")
            page.locator('[data-param="revoke_reason"]').select_option("security_incident")
            page.wait_for_timeout(80)
            del_curl = page.locator(".sim-preview-pane pre").inner_text()
            path_query_ok = ("DELETE" in del_curl and "/v1/api-keys/ngk_test_99" in del_curl
                             and "revoke_reason=security_incident" in del_curl)
            record("F-06", "functional", path_query_ok, f"path_query_ok={path_query_ok}")

            # F-07: changelog filters + breaking badges
            page.goto(base + "#/changelog")
            page.wait_for_selector(".changelog-release")
            total_releases = page.locator(".changelog-release").count()
            breaking_badges = page.locator(".breaking-badge").count()
            page.locator('.filter-chip[data-filter="修复"]').click()
            page.wait_for_timeout(60)
            visible_types = page.locator(".changelog-item").evaluate_all("els => els.map(e => e.dataset.itemType)")
            fixed_releases = page.locator(".changelog-release").count()
            page.locator('.filter-chip[data-filter="全部"]').click()
            restored_releases = page.locator(".changelog-release").count()
            record("F-07", "functional",
                   total_releases == 5 and breaking_badges == 2 and fixed_releases == 2 and all(t == "修复" for t in visible_types) and restored_releases == 5,
                   f"releases={total_releases}, breaking={breaking_badges}, fix_filter_releases={fixed_releases}, items_types={visible_types}")

            # V-04: dark mode toggle + localStorage persistence + measured color contrast change
            page.goto(base + "#/doc/quickstart")
            bg_light = page.evaluate("getComputedStyle(document.body).backgroundColor")
            page.locator("#theme-toggle").click()
            page.wait_for_timeout(220)
            bg_dark = page.evaluate("getComputedStyle(document.body).backgroundColor")
            theme_attr = page.evaluate("document.documentElement.getAttribute('data-theme')")
            stored_theme = page.evaluate("localStorage.getItem('nexusgate-theme')")
            page.reload(wait_until="networkidle")
            page.wait_for_selector("#article-container .article-title")
            persisted_dark = page.evaluate("document.documentElement.getAttribute('data-theme')")
            record("V-04", "visual",
                   bg_light == "rgb(248, 250, 252)" and bg_dark == "rgb(11, 17, 32)" and theme_attr == "dark" and stored_theme == "dark" and persisted_dark == "dark",
                   f"bg_light={bg_light}, bg_dark={bg_dark}, persisted={persisted_dark}")
            page.locator("#theme-toggle").click()  # restore light
            page.wait_for_timeout(80)

            # Screenshots (desktop light, simulator, dark, mobile)
            if evidence_dir:
                evidence_dir.mkdir(parents=True, exist_ok=True)
                page.goto(base + "#/doc/quickstart")
                page.wait_for_timeout(150)
                page.screenshot(path=str(evidence_dir / "desktop-light-quickstart.png"), full_page=False)
                page.goto(base + "#/doc/api-chat-completions")
                page.wait_for_selector("[data-testid='api-simulator']")
                page.locator("#api-simulator").scroll_into_view_if_needed()
                page.wait_for_timeout(100)
                page.screenshot(path=str(evidence_dir / "desktop-light-simulator.png"), full_page=False)
                page.locator("#theme-toggle").click()
                page.wait_for_timeout(100)
                page.evaluate("window.scrollTo(0, 0)")
                page.screenshot(path=str(evidence_dir / "dark-mode-api.png"), full_page=False)
                page.locator("#theme-toggle").click()

            # F-08 / V-05: responsive drawer, TOC hiding and no horizontal overflow
            page.set_viewport_size({"width": 1000, "height": 800})
            page.wait_for_timeout(80)
            toc_hidden_1000 = not page.locator("#toc-sidebar").is_visible()
            page.set_viewport_size({"width": 390, "height": 844})
            page.goto(base + "#/doc/api-chat-completions")
            page.wait_for_timeout(150)
            menu_visible = page.locator("#mobile-menu-btn").is_visible()
            sidebar_offscreen = page.evaluate("document.getElementById('sidebar').getBoundingClientRect().right <= 1")
            page.locator("#mobile-menu-btn").click()
            page.wait_for_timeout(220)
            drawer_open = page.evaluate("document.getElementById('sidebar').getBoundingClientRect().left >= -1") and page.locator("#sidebar-backdrop").is_visible()
            page.screenshot(path=str(evidence_dir / "mobile-drawer.png")) if evidence_dir else None
            # Click a page inside drawer -> closes drawer and navigates
            page.locator('.nav-item[data-page-id="rate-limiting"]').click()
            page.wait_for_timeout(250)
            drawer_closed_after_nav = not page.evaluate("document.getElementById('sidebar').classList.contains('open')")
            page.locator("#mobile-menu-btn").click()
            page.wait_for_timeout(200)
            page.keyboard.press("Escape")
            page.wait_for_timeout(100)
            closed_by_esc = not page.evaluate("document.getElementById('sidebar').classList.contains('open')")
            no_h_overflow = page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
            # Scroll back to API page to check table overflow container does not push root
            page.goto(base + "#/doc/api-chat-completions")
            page.wait_for_timeout(100)
            no_h_overflow_api = page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
            record("F-08", "functional",
                   menu_visible and sidebar_offscreen and drawer_open and drawer_closed_after_nav and closed_by_esc and no_h_overflow and no_h_overflow_api,
                   f"menu_visible={menu_visible}, drawer_open={drawer_open}, close_on_nav={drawer_closed_after_nav}, esc_close={closed_by_esc}, overflow_ok={no_h_overflow and no_h_overflow_api}")
            record("V-05", "visual", toc_hidden_1000 and toc_hidden_1000 and page.locator("#toc-sidebar").is_hidden(), f"toc_hidden_below_1280={toc_hidden_1000}")

            # SEC-01 runtime: external requests made during entire session
            record("SEC-01", "functional", len(external_requests) == 0 and len(page_errors) == 0,
                   f"external_requests={len(external_requests)}, page_errors={page_errors}")

            browser.close()
    finally:
        server.shutdown()
        server.server_close()


def summarize_and_exit() -> int:
    total = len(RESULTS)
    passed = sum(1 for r in RESULTS if r["pass"])
    failed = total - passed
    by_cat = {}
    for r in RESULTS:
        c = by_cat.setdefault(r["category"], [0, 0])
        c[1] += 1
        if r["pass"]:
            c[0] += 1
    summary = {
        "passed": passed,
        "total": total,
        "failed": failed,
        "pass_rate": round(passed / total, 4) if total else 0.0,
        "by_category": by_cat,
        "results": RESULTS,
    }
    print("\n================ SUMMARY ================")
    print(json.dumps({k: v for k, v in summary.items() if k != "results"}, ensure_ascii=False, indent=2))
    out_file = os.environ.get("VERIFIER_REPORT")
    if out_file:
        Path(out_file).write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0 if failed == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--target", default=str(DEFAULT_TARGET), help="Directory containing index.html")
    parser.add_argument("--no-browser", action="store_true", help="Run static checks only")
    parser.add_argument("--evidence-dir", default="", help="Optional directory to save Playwright screenshots")
    args = parser.parse_args()

    target = Path(args.target).resolve()
    evidence = Path(args.evidence_dir).resolve() if args.evidence_dir else None
    check_static(target)
    if not args.no_browser and (target / "index.html").is_file() and (target / "app.js").is_file():
        try:
            check_browser(target, evidence)
        except Exception as exc:
            record("BROWSER-EXCEPTION", "functional", False, repr(exc))
    elif not args.no_browser:
        record("BROWSER-SKIPPED-INVALID-TARGET", "functional", False, "target missing index.html or app.js; cannot run as deliverable website")
    return summarize_and_exit()


if __name__ == "__main__":
    sys.exit(main())
