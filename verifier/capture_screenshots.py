#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Extra Playwright + Chromium interactive screenshots and assertions for #8918."""
from __future__ import annotations
import shutil
import socket
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

PKG = Path(__file__).resolve().parent.parent
REF = PKG / "reference"
SHOTS = PKG / "evidence" / "screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
server = ThreadingHTTPServer(("127.0.0.1", port), partial(QuietHandler, directory=str(REF)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{port}/"

passed = 0
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(base + "#/doc/quickstart", wait_until="networkidle")
        page.wait_for_selector("#nav-tree .nav-item")
        page.screenshot(path=str(SHOTS / "desktop-light-quickstart.png"))
        print("[PASS] desktop-light-quickstart.png captured")
        passed += 1

        search = page.locator("input[type='search']").first
        search.fill("CACHE_TTL")
        page.wait_for_timeout(350)
        marks = page.locator("mark").count()
        assert marks >= 2, f"expected >=2 marks, got {marks}"
        page.screenshot(path=str(SHOTS / "search-cache-ttl-highlight.png"))
        print(f"[PASS] search-cache-ttl-highlight.png captured (marks={marks})")
        passed += 1
        search.press("Escape")
        page.wait_for_timeout(150)

        page.goto(base + "#/doc/api-chat-completions", wait_until="networkidle")
        page.wait_for_selector("[data-testid='api-simulator']")
        page.locator("#api-simulator").scroll_into_view_if_needed()
        page.locator("#theme-toggle").click()
        page.wait_for_timeout(120)
        assert page.evaluate("document.documentElement.getAttribute('data-theme')") == "dark"
        page.screenshot(path=str(SHOTS / "dark-mode-api.png"))
        print("[PASS] dark-mode-api.png captured after theme toggle")
        passed += 1
        page.locator("#theme-toggle").click()

        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(base + "#/changelog", wait_until="networkidle")
        page.wait_for_timeout(150)
        page.locator("#mobile-menu-btn").click()
        page.wait_for_timeout(250)
        overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        assert overflow <= 1, f"horizontal overflow {overflow}"
        page.screenshot(path=str(SHOTS / "mobile-drawer.png"))
        print(f"[PASS] mobile-drawer.png captured (overflow={overflow}px)")
        passed += 1

        assert not errors, f"pageerrors: {errors}"
        print("[PASS] Zero uncaught pageerror across all screenshot interactions")
        passed += 1
        browser.close()
finally:
    server.shutdown()
    server.server_close()

for name in ("desktop-light-quickstart.png", "dark-mode-api.png", "mobile-drawer.png"):
    shutil.copy2(SHOTS / name, PKG / "evidence" / name)
print(f"SUMMARY: {passed}/5 screenshot & interaction checks passed")
