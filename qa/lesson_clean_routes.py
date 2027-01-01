"""Serve only exact Netlify-style track aliases; exercise actual lesson and Chavruta entry points."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from urllib.parse import urlsplit, parse_qs
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

class Site(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        path=urlsplit(self.path)
        if path.path in ('/aleph-track','/bet-track','/gimel-track'):
            self.path=path.path+'.html'+(('?'+path.query) if path.query else '')
        try: return super().do_GET()
        except (BrokenPipeError,ConnectionResetError): pass

root=Path('dist')
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Site,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
foundation='luminanexus-letter-vowel-foundation-reviewed-v1'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in (320,390,1366):
        ctx=browser.new_context(viewport={'width':width,'height':850},has_touch=width<500)
        page=ctx.new_page(); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
        def route(r):
            if not r.request.url.startswith(base) or '/.netlify/functions/' in r.request.url: r.abort()
            else:r.continue_()
        page.route('**/*',route)
        for track,total,n in [('aleph',40,4),('bet',36,5),('gimel',36,17)]:
            page.goto(base+'/')
            page.evaluate('(k)=>{localStorage.removeItem(k)}',foundation)
            for suffix in ('','.html'):
                saved=page.evaluate("localStorage.getItem('luminanexus-learning-place-v1')")
                page.goto(f'{base}/{track}-track{suffix}#lesson-{n}')
                assert page.locator('.course-journey').count()==1,(width,track,suffix,'journey missing')
                assert page.locator('.journey-foundation-complete').is_visible(),(width,track,suffix,'foundation gate missing')
                assert page.locator(f'#lesson-{n}').is_hidden(),(width,track,suffix,'lesson exposed before review')
                assert page.evaluate("localStorage.getItem('luminanexus-learning-place-v1')")==saved,'blocked lesson must not replace saved place'
                page.locator('.journey-foundation-complete').click()
                lesson=page.locator(f'#lesson-{n}')
                assert lesson.is_visible() and page.locator(f'#lesson-{n+1}').is_hidden()
                assert page.locator('.journey-continue').get_attribute('href')==f'#lesson-{n}'
                assert page.locator('.journey-continue').inner_text()==f'Continue lesson {n}'
                assert page.locator('.ln-dropdown a[aria-current=page]').count()==1
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(width,track,suffix)
                help=lesson.locator('.learning-help');href=help.get_attribute('href')
                assert parse_qs(urlsplit(href).query)['chavrutaLesson']==[f'/{track}-track.html#lesson-{n}']
                help.click()
                page.locator('.chavruta-lesson').wait_for()
                assert f'{track.capitalize()} Track · Lesson {n}' in page.locator('.chavruta-lesson').inner_text()
                page.get_by_role('link',name='Return to this lesson').click()
                # The React link starts a full document navigation. Wait for the
                # canonical URL and focused lesson rather than sampling visibility
                # before the returned document has initialized its journey.
                page.wait_for_url(f'{base}/{track}-track.html#lesson-{n}',wait_until='load')
                page.locator(f'#lesson-{n}').wait_for(state='visible')
                assert page.locator(f'#lesson-{n}').is_visible()
                assert page.locator(f'#lesson-{n+1}').is_hidden()
                assert page.locator('.journey-foundation-complete').is_hidden()
                assert page.locator('.journey-continue').get_attribute('href')==f'#lesson-{n}'
                page.locator(f'#lesson-{n} .learning-next').click()
                page.locator(f'#lesson-{n+1}').wait_for(state='visible')
                assert page.locator('.journey-continue').get_attribute('href')==f'#lesson-{n+1}'
                page.goto(base+'/')
                page.get_by_role('link',name=f'Continue {track.capitalize()} · lesson {n+1}',exact=True).wait_for()
                page.evaluate('(k)=>{localStorage.removeItem(k)}',foundation)
                print(f'{width}px {track}{suffix or " clean"}: exact alias, gate, next/resume, canonical Chavruta link and genuine return, no viewport overflow',flush=True)
        assert not errors,errors
        ctx.close()
    browser.close()
server.shutdown()
