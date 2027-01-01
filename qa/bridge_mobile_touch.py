"""Touchscreen story trail: every new instruction must be above the fold."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory="dist"))
Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
adventures = [
    ("shalom", ["שָׁ", "ל", "וֹ", "ם"], 1),
    ("bayit", ["בַּ", "יִ", "ת"], 2),
]
key = "luminanexus.bridge-campaign.v1"
with sync_playwright() as p:
    for width, height in ((320, 568), (360, 640), (390, 740)):
        executable = os.environ.get("CHROMIUM_EXECUTABLE")
        args = ["--no-sandbox", "--single-process", "--disable-gpu", "--disable-dev-shm-usage"] if executable else []
        browser = p.chromium.launch(executable_path=executable, args=args)
        page = browser.new_page(viewport={"width": width, "height": height}, is_mobile=True, has_touch=True)
        page.set_default_timeout(8000)
        page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        def open_trail():
            page.goto(base + "/bridge-campaign.html")
            page.locator(".trail-card").last.wait_for()
        def tap(selector):
            heading = page.locator("#stage-title")
            before = heading.inner_text()
            page.locator(selector).tap()
            after = heading.inner_text()
            if after != before:
                assert page.evaluate("""() => {
                    const r=document.getElementById('stage-title').getBoundingClientRect();
                    const n=document.querySelector('.ln-navigation')?.getBoundingClientRect();
                    return r.top >= (n?.bottom || 0) && r.bottom <= innerHeight;
                }"""), (width, after, heading.bounding_box())
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        open_trail()
        page.locator(".trail-play").first.tap()
        tap("[data-action=start]")
        for item in ("aleph", "cholam", "resh"):
            tap(f"[data-action=chooseStone][data-id={item}]")
        for item in ("aleph", "cholam", "resh"):
            tap(f"[data-action=placeStone][data-id={item}]")
        tap("[data-action=checkWord]")
        tap("[data-action=chooseMeaning][data-meaning=Light]")
        assert page.locator(".is-restored").count() == 1
        open_trail()
        for name, clusters, answer in adventures:
            page.locator(f'a[href*="adventure={name}"]').tap()
            tap("[data-action=start]")
            for item in clusters:
                tap(f'[data-action=choose][data-id="{item}"]')
            for item in clusters:
                tap(f'[data-action=place][data-id="{item}"]')
            tap("[data-action=check]")
            tap(f'[data-action=chooseMeaning][data-index="{answer}"]')
            tap('[data-action=chooseStoryAction][data-index="0"]')
            assert page.locator("#stage-title").inner_text() == "Adventure complete"
            open_trail()
        assert page.locator(".trail-status", has_text="Adventure complete").count() == 3
        # An old incomplete save must not make the story map blank; retain earned badges.
        page.evaluate("(key) => localStorage.setItem(key, JSON.stringify({version:1,done:{bayit:true}}))", key)
        page.reload()
        page.locator(".trail-card").last.wait_for()
        assert page.locator(".trail-status", has_text="Adventure complete").count() == 2
        page.locator('a[href*="adventure=shalom"]').tap()
        tap("[data-action=start]")
        tap('[data-action=choose][data-id="שָׁ"]')
        page.reload()
        assert page.locator("#stage-title").inner_text() == "Find Lamed"
        page.goto(base + "/bridge-campaign.html?adventure=constructor")
        page.locator(".trail-card").last.wait_for()
        assert page.locator(".trail-status", has_text="In progress").count() == 1
        assert not errors, errors
        browser.close()
        print(f"{width}x{height}: three touch adventures, visible prompts, save recovery and resume passed", flush=True)
server.shutdown()
