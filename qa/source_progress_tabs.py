"""Two-tab Source Library progress regression with synthetic browser storage."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import os
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
legacy='luminanexus-source-library-progress-v1'
prefix='luminanexus-source-library-card-v2:'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in (320,390,1366):
        ctx=b.new_context(viewport={'width':width,'height':850})
        ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
        a,c=ctx.new_page(),ctx.new_page()
        errors=[]
        for page in (a,c):
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.set_default_timeout(8000)
        a.goto(base+'/sources.html')
        a.evaluate('([key])=>localStorage.setItem(key,JSON.stringify({"weekly-portion":true,"unknown-card":true}))',[legacy])
        a.reload();c.goto(base+'/sources.html')
        def count(page,n):
            page.wait_for_function('n=>document.querySelector("#library-progress-label").textContent===n+" of 10 cards explored"' ,arg=n)
        def btn(page,id):return page.locator(f'[data-completion="{id}"]')
        count(a,1);count(c,1)
        btn(a,'creation-light').click()
        btn(c,'shalom').click()
        count(a,3);count(c,3);c.reload();count(c,3)
        assert c.evaluate('k=>JSON.parse(localStorage.getItem(k))["unknown-card"]',legacy)
        # Undo with explored filter, preserving other cards and focus.
        a.locator('#library-progress-filter').select_option('explored')
        btn(a,'creation-light').click()
        count(a,2);count(c,2)
        assert btn(a,'creation-light').is_hidden()
        assert a.evaluate("!document.activeElement.closest('.source-card')?.hidden")
        # Cancel must not reset; confirming writes explicit false instead of
        # reviving legacy marks on refresh.
        c.once('dialog',lambda d:d.dismiss())
        c.locator('#library-clear-progress').click();count(c,2)
        c.once('dialog',lambda d:d.accept())
        c.locator('#library-clear-progress').click()
        count(a,0);count(c,0)
        a.reload();c.reload();count(a,0);count(c,0)
        assert c.evaluate('k=>localStorage.getItem(k)==="false"',prefix+'weekly-portion')
        assert c.evaluate('k=>JSON.parse(localStorage.getItem(k))["weekly-portion"]',legacy)
        btn(a,'shalom').click();count(c,1)
        assert btn(c,'shalom').get_attribute('aria-pressed')=='true'
        assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert c.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors,errors
        print(width,'px: legacy marks, independent tab changes, filtered undo, cancel/confirm reset, reload and live sync passed')
        ctx.close()
    # Storage failure: a browser may block localStorage even at getter access.
    ctx=b.new_context(viewport={'width':390,'height':850})
    ctx.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked fixture','SecurityError')}});")
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    page=ctx.new_page();page.goto(base+'/sources.html')
    status=page.locator('#library-filter-status')
    assert 'unavailable' in status.inner_text()
    page.locator('[data-completion="creation-light"]').click()
    assert 'only in this tab' in status.inner_text()
    assert page.locator('#library-progress-label').inner_text()=='1 of 10 cards explored'
    page.once('dialog',lambda d:d.accept());page.locator('#library-clear-progress').click()
    assert 'could not be fully saved' in status.inner_text()
    assert page.locator('#library-progress-label').inner_text()=='0 of 10 cards explored'
    print('390px blocked storage: session mark/reset and honest warning passed')
    ctx.close();b.close()
server.shutdown()
