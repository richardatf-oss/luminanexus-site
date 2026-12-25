"""Shared browser storage regression; offline manual portion, no external API."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
assert Path('dist/noahide-parcha.html').exists()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--disable-gpu'] if os.environ.get('CHROMIUM_EXECUTABLE') else [])
    ctx=browser.new_context(viewport={'width':390,'height':850},timezone_id='America/Phoenix')
    ctx.route('**/*',lambda r:r.fulfill(status=503,json={'error':'offline test'}) if '/.netlify/functions/' in r.request.url else r.continue_() if r.request.url.startswith(base) else r.abort())
    a=ctx.new_page();b=ctx.new_page()
    a.set_default_timeout(8000);b.set_default_timeout(8000)
    def open_portion(page):
        page.goto(base+'/noahide-parcha.html')
        page.get_by_text("Study a different portion",exact=True).click()
        page.locator('#manual-portion').fill('Vayechi')
        page.locator('#apply-manual-portion').click()
        assert 'Vayechi' in page.locator('#journal-portion').inner_text()
    def write(page,field,value):
        page.locator('#'+field).fill(value)
        page.wait_for_function("!document.querySelector('#journal-status').textContent.includes('Saving journal')")
    def current_key(page):
        return page.evaluate("Object.keys(localStorage).find(k=>k.endsWith(':vayechi:journal'))")
    def stored(page,key,field):
        return page.evaluate('([k,f])=>JSON.parse(localStorage.getItem(k))[f]',[key,field])
    open_portion(a);open_portion(b)
    write(a,'journal-observation','First tab observation')
    key=current_key(a);assert key
    b.evaluate("window.dispatchEvent(new Event('pagehide'))")
    assert stored(a,key,'journal-observation')=='First tab observation'
    write(b,'journal-reflection','Second tab reflection')
    assert stored(a,key,'journal-observation')=='First tab observation'
    assert stored(a,key,'journal-reflection')=='Second tab reflection'
    open_portion(a);open_portion(b)
    write(a,'journal-observation','Newest observation')
    write(b,'journal-observation','Conflicting draft')
    assert 'another tab' in b.locator('#journal-status').inner_text()
    assert stored(a,key,'journal-observation')=='Newest observation'
    assert b.locator('#journal-observation').input_value()=='Conflicting draft'
    with b.expect_download() as download:
        b.locator('#download-journal').click()
    exported=download.value.path().read_text()
    assert 'Conflicting draft' in exported and 'Newest observation' not in exported
    b.locator('#manual-portion').fill('Other portion');b.locator('#apply-manual-portion').click()
    b.locator('#manual-portion').fill('Vayechi');b.locator('#apply-manual-portion').click()
    assert b.locator('#journal-observation').input_value()=='Conflicting draft'
    assert 'another tab' in b.locator('#journal-status').inner_text()
    # Seed a pre-weekly-format daily record. Clearing creates a blank canonical
    # record so the older note cannot silently reappear on reload.
    legacy=a.evaluate("k=>{const [p,r,d,...rest]=k.split(':'); const date=new Date(d+'T12:00:00Z');date.setUTCDate(date.getUTCDate()-1);const old=[p,r,date.toISOString().slice(0,10),...rest].join(':');localStorage.removeItem(k);localStorage.setItem(old,JSON.stringify({'journal-observation':'Legacy daily note'}));return old;}",key)
    open_portion(a)
    assert a.locator('#journal-observation').input_value()=='Legacy daily note'
    a.locator('#clear-journal').click()
    assert 'blank' in a.locator('#journal-status').inner_text()
    open_portion(a)
    assert a.locator('#journal-observation').input_value()==''
    assert stored(a,legacy,'journal-observation')=='Legacy daily note'
    assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
    print('390px: stale-tab navigation, independent field merge, conflicting draft preserved across portion switch, and legacy clear/reload passed.',flush=True)
    browser.close()
server.shutdown()
