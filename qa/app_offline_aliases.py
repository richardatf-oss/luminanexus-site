"""Exercise the built service worker against the host's clean public page aliases."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, Error

class Site(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        # Netlify serves both the extensionless and explicit HTML URLs.
        # Mirror that behavior only for actual build output on the local server.
        path=urlsplit(self.path).path
        if path != '/' and '.' not in Path(path).name and not path.endswith('/'):
            if Path(self.directory, path.lstrip('/')+'.html').is_file():
                self.path=path+'.html'+(('?'+urlsplit(self.path).query) if urlsplit(self.path).query else '')
        return super().do_GET()

server=ThreadingHTTPServer(('127.0.0.1',0),partial(Site,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in (320,390,1366):
        context=browser.new_context(viewport={'width':width,'height':800},service_workers='allow')
        page=context.new_page()
        page.goto(base+'/offline-app.html',wait_until='domcontentloaded')
        page.evaluate("async()=>{const old=await caches.open('lumina-app-offline-v1');await old.put('/offline-app.html',new Response('OLD SHELL'));}")
        page.goto(base+'/install-app.html',wait_until='domcontentloaded')
        page.evaluate('navigator.serviceWorker.ready')
        page.wait_for_function('!!navigator.serviceWorker.controller')
        # The aliases are real pages while online, never read from cache.
        for path in ('/install-app','/noahide-parcha','/study','/hidden-threads'):
            response=page.goto(base+path,wait_until='domcontentloaded')
            assert response.status==200, path
        context.set_offline(True)
        for path in ('/install-app.html','/install-app','/noahide-parcha','/study','/hidden-threads'):
            try: page.goto(base+path,wait_until='domcontentloaded')
            except Error as e: raise AssertionError(f'{width}px {path}: offline fallback not served: {e}') from e
            assert page.get_by_role('heading',name='Let’s reconnect.').is_visible(), (width,path,page.title())
        # Do not swallow private/query-bearing or unknown requests.
        for path in ('/study?note=private','/unrecognized-lesson','/.netlify/functions/chavruta'):
            try: page.goto(base+path,wait_until='domcontentloaded')
            except Error: pass
            else: raise AssertionError(f'{width}px {path}: unexpected offline interception')
        context.set_offline(False)
        assert page.goto(base+'/install-app',wait_until='domcontentloaded').status==200
        assert page.get_by_role('heading',name='Take LuminaNexus with you.').is_visible()
        keys=page.evaluate('async()=>{const n=await caches.keys();return await Promise.all(n.map(async x=>[x,(await (await caches.open(x)).keys()).map(r=>new URL(r.url).pathname)]))}')
        assert keys==[['lumina-app-offline-v2',['/offline-app.html']]],keys
        print(f'{width}px: clean URL offline, no private/unknown interception, reconnect, old v1 cache retired, one v2 static cache entry',flush=True)
        context.close()
    browser.close()
server.shutdown()
