"""Browser regression for optional pointed-example search."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import os

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    page=browser.new_page(has_touch=True)
    page.set_default_timeout(8000)
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base) else route.abort())
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    for width in (320,390,1366):
        page.set_viewport_size(dict(width=width,height=850))
        page.goto(base+'/root-explorer.html')
        field=page.locator('#root-query')
        keyboard=page.get_by_role('region',name='On-screen Hebrew keyboard')
        toggle=page.locator('#root-respect-marks')
        count=page.locator('#root-count')
        choices=page.locator('#root-choices [data-root]')
        def roots(): return choices.evaluate_all('nodes=>nodes.map(e=>e.dataset.root)')
        def close():
            if keyboard.is_visible(): keyboard.get_by_role('button',name='Close Hebrew keyboard').click()
        def query(text):
            field.fill(text)
            close()
        assert choices.count()==41
        field.click()
        keyboard.get_by_role('button',name='Sin (left dot)',exact=True).click()
        assert field.input_value()=='שׂ'
        close()
        assert len(roots())==10 and not toggle.is_checked()
        toggle.check()
        assert roots()==['שמח','נגש']
        assert 'matching marked examples' in count.inner_text()
        assert page.locator('.root-mark-match').count()==4
        page.locator('#root-choices [data-root="נגש"]').click()
        assert page.locator('.root-mark-match').count()==3
        for word in page.locator('.root-mark-match h3').all_inner_texts():
            assert 'ׂ' in word
        query('שָׂ')
        assert roots()==['שמח']
        assert page.locator('.root-mark-match').count()==2
        query('סֵפֶר')
        assert roots()==['ספר']
        query('סֶפֶר')
        assert choices.count()==0 and page.locator('#root-family').is_hidden()
        assert 'No example matches' in count.inner_text()
        toggle.uncheck()
        assert roots()==['ספר']
        query('ּ')
        assert choices.count()==0 and 'not marks alone' in count.inner_text()
        query('katav')
        assert roots()==['כתב']
        toggle.check()
        assert roots()==['כתב'] and page.locator('.root-mark-match').count()==0
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print(width,'px: broad vs marked search, Shin/Sin, vowel constraints, no-match, ordinary search and keyboard passed.')
    assert not errors,errors
    browser.close()
server.shutdown()
