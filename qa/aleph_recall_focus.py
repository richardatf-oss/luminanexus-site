"""Keyboard recall card reading order and focus, via homepage navigation."""
import os
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--single-process'])
    page=browser.new_page(has_touch=True)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    def route(r):
        if r.request.url.startswith(base):r.continue_()
        else:r.abort()
    page.route('**/*',route)
    for width in (320,390,1366):
        page.set_viewport_size(dict(width=width,height=850))
        page.goto(base+'/')
        if width<1081:page.locator('.ln-toggle').click()
        nav=page.locator('.ln-group').filter(has=page.locator('a[href="/aleph-track.html"]')).first
        nav.locator('summary').click()
        nav.locator('a[href="/aleph-track.html"]').click()
        page.wait_for_load_state('networkidle')
        assert page.locator('#aleph-practice').count()==1, f'{width}px recall practice panel and progress absent from DOM; url={page.url}; errors={errors}; intro count={page.locator("main > section.intro").count()}'
        card=page.locator('.aleph-recall-card').first
        reveal=card.locator('.aleph-reveal');answer=card.locator('.aleph-card-answer');master=card.locator('.aleph-mastered')
        reveal.focus();page.keyboard.press('Enter')
        assert reveal.evaluate('(n)=>document.activeElement===n'),f'{width}px reveal skips answer and jumps to mastery button'
        assert reveal.get_attribute('aria-expanded')=='true'
        assert answer.is_visible()
        assert reveal.get_attribute('aria-controls')==answer.get_attribute('id')
        assert reveal.evaluate('(n)=>n.nextElementSibling.classList.contains("aleph-card-answer")')
        page.keyboard.press('Tab')
        assert master.evaluate('(n)=>document.activeElement===n')
        page.keyboard.press('Enter')
        assert master.get_attribute('aria-pressed')=='true'
        assert page.locator('#aleph-progress-label').inner_text().startswith('1 of')
        page.keyboard.press('Shift+Tab');page.keyboard.press('Enter')
        assert answer.is_hidden() and master.is_hidden()
        assert reveal.evaluate('(n)=>document.activeElement===n')
        page.reload()
        reveal=page.locator('.aleph-recall-card').first.locator('.aleph-reveal')
        reveal.focus();page.keyboard.press('Enter')
        assert page.locator('.aleph-recall-card').first.locator('.aleph-mastered').get_attribute('aria-pressed')=='true'
        page.locator('.aleph-reset').click()
        assert page.locator('#aleph-progress-label').inner_text().startswith('0 of')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print(width,'px: homepage→Aleph, reveal focus retained, answer follows control, aria relationship, mastery, hide, persistence and reset')
    assert not errors,errors
    browser.close()
server.shutdown()
