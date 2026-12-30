"""Exercise the actual global Hebrew keyboard via physical browser controls.
Usage: python qa/hebrew_keyboard_clusters.py baseline|fixed (after pnpm build).
Set CHROMIUM_EXECUTABLE to a locally installed Chromium binary."""
import os,sys
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
fixed=sys.argv[1]=='fixed'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in (320,390,1366):
        for route,field_id in (('/letter-lab.html','#lab-hebrew-entry'),('/root-explorer.html','#root-query'),('/#chavruta','#chavruta-question')):
            page=browser.new_page(viewport={'width':width,'height':900},has_touch=True)
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
            page.goto(base+route)
            field=page.locator(field_id)
            field.click()
            keyboard=page.get_by_role('region',name='On-screen Hebrew keyboard')
            key=lambda name:keyboard.get_by_role('button',name=name,exact=True).click()
            def specify(value,start,end):
                field.fill(value)
                field.evaluate('(el,range)=>el.setSelectionRange(...range)',[start,end])
            specify('שָׁב',1,1)
            key('Delete before the cursor')
            assert field.input_value()==('ב' if fixed else 'ָׁב'), (width,route,repr(field.input_value()))
            specify('שָׁב',1,2)
            key('Delete before the cursor')
            assert field.input_value()==('ב' if fixed else 'שׁב'),repr(field.input_value())
            specify('שָׁב',1,1)
            key('Bet')
            assert field.input_value()==('שָׁבב' if fixed else 'שבָׁב'),repr(field.input_value())
            if fixed:
                specify('x שׁ֑ y',3,3)
                key('Sin dot')
                assert field.input_value()=='x שׂ֑ y'
                specify('שָׁב',0,0)
                field.evaluate("el=>{window.edits=0;el.addEventListener('input',()=>window.edits++)}")
                key('ahh vowel (the stick)')
                assert field.input_value()=='שָׁב' and page.evaluate('window.edits')==0
                specify('שָׁב',3,3)
                page.evaluate('window.edits=0')
                key('ahh vowel (the stick has a handle)')
                assert field.input_value()=='שָׁב' and page.evaluate('window.edits')==0
                key('Remove mark')
                assert field.input_value()=='שָב'
                assert page.evaluate('window.edits')==1
            assert not errors,errors
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth + 1')
            page.close()
        print(width,'all three fields',sys.argv[1], 'PASS',flush=True)
    browser.close()
server.shutdown()
