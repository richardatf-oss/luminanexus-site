"""Actual browser regression for the source-backed Aleph word and answer."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse, parse_qs
from pathlib import Path
import unicodedata, os

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

assert Path('dist/aleph-track.html').exists()
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory='dist'))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
norm = lambda s: unicodedata.normalize('NFC',s)
word = norm('בֵּן')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    page = browser.new_page()
    page.set_default_timeout(6000)
    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    for width in (320,390,1366):
        page.set_viewport_size(dict(width=width,height=850))
        page.goto(base+'/aleph-track.html#lesson-37')
        foundation = page.locator('.journey-foundation-complete')
        if foundation.is_visible(): foundation.click()
        lesson = page.locator('#lesson-37')
        lesson.wait_for(state='visible')
        assert word in norm(lesson.locator('.examples').inner_text())
        assert 'AY, as in brake' in lesson.inner_text() and 'EH, as in egg' in lesson.inner_text()
        right = lesson.locator('input[value="1"]')
        assert norm(right.locator('..').inner_text().strip()) == word
        lesson.locator('input[value="0"]').locator('..').click()
        lesson.get_by_role('button',name='Check my answer').click()
        assert 'try once more' in lesson.get_by_role('status').inner_text()
        right.locator('..').click()
        assert right.is_checked()
        lesson.get_by_role('button',name='Check my answer').click()
        assert 'two dots are the ay vowel (the brake)' in lesson.get_by_role('status').inner_text()
        link = lesson.get_by_role('link',name='Ask Chavruta about Aleph lesson 37')
        question = norm(parse_qs(urlparse(link.get_attribute('href')).query)['chavrutaQuestion'][0])
        assert word + ' · son' in question
        page.goto(base+'/aleph-track.html#lesson-40')
        page.locator('#lesson-40').wait_for(state='visible')
        assert word in norm(page.locator('#lesson-40 .examples').inner_text())
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        print(f'{width}px: Aleph 37 answer and handoff, lesson 40 review verified.')
    assert not errors, errors
    browser.close()
server.shutdown()
