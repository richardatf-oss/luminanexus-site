"""App action remains visible on desktop and collapsed mobile header."""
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
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    for width in (320,390,768,1024,1081,1200,1366,1920):
        page.set_viewport_size(dict(width=width,height=850))
        page.goto(base+'/',wait_until='networkidle')
        nav=page.get_by_role('navigation',name='Main navigation')
        app=nav.locator('.ln-actions a[href="/install-app.html"]')
        assert app.count()==1 and app.is_visible(),f'{width}px collapsed header does not have a visible direct App action'
        assert app.inner_text()=='Install App'
        assert app.evaluate('e=>e.getBoundingClientRect().height>=44')
        ch=nav.locator('.ln-chavruta');assert ch.is_visible()
        assert nav.evaluate('n=>n.scrollWidth<=n.clientWidth+1')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert app.evaluate('e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}')
        if nav.locator('.ln-toggle').is_visible():
            toggle=nav.locator('.ln-toggle');toggle.focus();page.keyboard.press('Enter')
            assert toggle.get_attribute('aria-expanded')=='true' and app.is_visible()
            assert nav.locator('.ln-links').is_visible()
            page.keyboard.press('Escape');assert toggle.get_attribute('aria-expanded')=='false'
            assert toggle.evaluate('e=>document.activeElement===e')
        else:
            about=nav.locator('.ln-group').last
            about.locator('summary').focus();page.keyboard.press('Enter')
            assert about.locator('.ln-dropdown a[href="/about.html#support"]').is_visible()
            page.keyboard.press('Escape')
        app.focus();assert app.evaluate('n=>document.activeElement===n')
        page.keyboard.press('Enter')
        page.wait_for_url(base+'/install-app.html')
        assert page.get_by_role('heading',name='Take LuminaNexus with you.').is_visible()
        assert page.locator('.ln-actions a[href="/install-app.html"]').get_attribute('aria-current')=='page'
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        print(width,'px: direct App action, Chavruta, keyboard, menu/Escape, guide current-page and no overflow',flush=True)
    assert not errors,errors
    browser.close()
server.shutdown()
