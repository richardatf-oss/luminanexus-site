"""Real Chromium PWA checks on local production build, with local simulated APIs."""
import os,json
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
calls=[]
state={'version':1}
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        calls.append(self.path)
        if self.path.startswith('/.netlify/functions/'):
            self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(b'{"private":"fixture-not-for-cache"}');return
        if self.path=='/app-sw.js':
            body=Path('dist/app-sw.js').read_text().replace("CACHE_PREFIX+'v1'","CACHE_PREFIX+'v"+str(state['version'])+"'").encode()
            self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Cache-Control','no-cache');self.send_header('Service-Worker-Allowed','/');self.end_headers();self.wfile.write(body);return
        return super().do_GET()
    def do_POST(self):
        calls.append('POST '+self.path)
        self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(b'{"answer":"fixture private reply"}')
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--single-process'])
    context=browser.new_context(has_touch=True)
    page=context.new_page();page.set_default_timeout(12000);errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    for width in (320,390,1366):
        page.set_viewport_size(dict(width=width,height=850));page.goto(base+'/')
        page.wait_for_function('navigator.serviceWorker.controller!==null')
        page.get_by_role('contentinfo').get_by_role('link',name='Install the app').click()
        page.locator('#install-status').wait_for()
        assert page.get_by_role('heading',name='Android',exact=True).is_visible()
        assert page.get_by_role('heading',name='iPhone or iPad',exact=True).is_visible()
        assert page.get_by_role('heading',name='Windows, Mac or Chromebook',exact=True).is_visible()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert page.locator('link[rel=manifest]').get_attribute('href')=='/manifest.webmanifest'
        cdp=context.new_cdp_session(page)
        m=cdp.send('Page.getAppManifest')
        assert m['url']==base+'/manifest.webmanifest' and not [x for x in m.get('errors',[]) if x.get('critical')]
        assert json.loads(m['data'])['start_url']=='/'
        try: print(width,'installability errors:',cdp.send('Page.getInstallabilityErrors'))
        except Exception as e: print(width,'installability diagnostic unavailable:',str(e)[:100])
        cdp.detach()
        # Synthetic optional prompt, no actual OS installation.
        page.evaluate("""()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{};e.userChoice=Promise.resolve({outcome:'dismissed'});window.dispatchEvent(e)}""")
        b=page.locator('#install-native');assert b.is_visible();b.focus();page.keyboard.press('Enter')
        page.wait_for_function("document.querySelector('#install-status').textContent.includes('dismissed')")
        assert b.is_hidden()
        print(width,'px: homepage→install, manifest parsed, manual guidance, keyboard and synthetic prompt dismissal')
    page.goto(base+'/noahide-parcha.html')
    page.wait_for_function('navigator.serviceWorker.controller!==null')
    assert page.locator('link[rel=manifest]').get_attribute('href')=='/manifest.webmanifest'
    assert page.evaluate("""async()=> (await (await fetch('/.netlify/functions/sefaria?ref=Genesis')).json()).private""")=='fixture-not-for-cache'
    assert page.evaluate("""async()=> (await (await fetch('/.netlify/functions/chavruta',{method:'POST',body:'private fixture'})).json()).answer""")=='fixture private reply'
    assert page.evaluate("""async()=> {const c=await caches.open('lumina-app-offline-v1');return (await c.keys()).map(r=>new URL(r.url).pathname)}""")==['/offline-app.html']
    page.evaluate("async()=>{await caches.open('unrelated-site-data');await caches.open('lumina-app-offline-obsolete')}")
    context.set_offline(True)
    page.goto(base+'/noahide-parcha.html')
    assert page.get_by_role('heading',name='Let’s reconnect.').is_visible()
    assert 'outdated reading' in page.locator('main').inner_text()
    assert page.evaluate("""async()=>{try{await fetch('/.netlify/functions/sefaria?ref=Genesis');return false}catch{return true}}""")
    context.set_offline(False);page.get_by_role('link',name='Try LuminaNexus again').click()
    page.wait_for_url(base+'/')
    assert page.locator('link[rel=manifest]').count()==1
    # Check version update without deleting unrelated cache storage.
    state['version']=2
    page.evaluate('async()=>{const registration=await navigator.serviceWorker.ready;await registration.update()}')
    page.wait_for_function("async()=>Boolean((await navigator.serviceWorker.ready).waiting)")
    page.goto('about:blank')
    page.wait_for_timeout(1000)
    page.goto(base+'/')
    page.wait_for_function("async()=> (await caches.keys()).includes('lumina-app-offline-v2') && !(await caches.keys()).includes('lumina-app-offline-v1') && (await caches.keys()).includes('unrelated-site-data') && !(await caches.keys()).includes('lumina-app-offline-obsolete')")
    assert page.evaluate("""async()=>{const c=await caches.open('lumina-app-offline-v2');return (await c.keys()).map(r=>new URL(r.url).pathname)}""")==['/offline-app.html']
    print('Online/offline recovery, weekly route fallback; no API/private caching; version update isolated to Lumina prefix.')
    browser.close()
server.shutdown()
