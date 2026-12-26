"""Local source-reader coordinates and bilingual accessibility regression."""
import os,re
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
from urllib.parse import urlparse,parse_qs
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
    def route(r):
        if not r.request.url.startswith(base):r.abort();return
        if '/.netlify/functions/sefaria' not in r.request.url:r.continue_();return
        ref=parse_qs(urlparse(r.request.url).query)['ref'][0]
        m=re.search(r' (\d+):(\d+)(?:-(\d+))?$',ref)
        chap,start,end=m[1],m[2],m[3] or m[2]
        n=int(end)-int(start)+1
        he=['אָב','','שָׁלוֹם'][:n];en=['Fixture father','Fixture son','Fixture peace'][:n]
        r.fulfill(status=200,json=dict(ref=ref,returnedRef=ref,sections=[chap,start],toSections=[chap,end],warnings=[],he=he,en=en,heEdition=dict(title='Synthetic Hebrew',license='CC-BY-SA'),enEdition=dict(title='Synthetic English',license='CC-BY')))
    page.route('**/*',route)
    for width in (320,390,1366):
        page.set_viewport_size(dict(width=width,height=850))
        page.goto(base+'/')
        if width<1081:page.locator('.ln-toggle').click()
        nav=page.locator('.ln-group').filter(has=page.locator('a[href="/sources.html"]')).first
        nav.locator('summary').click()
        nav.locator('a[href="/sources.html"]').click()
        page.locator('#reader-reference').select_option('Numbers 6:24-26')
        page.locator('#reader-form button').click()
        page.locator('#reader-text').wait_for()
        expected=['Numbers 6:24','Numbers 6:25','Numbers 6:26']
        he=page.locator('#reader-hebrew .reader-segment')
        en=page.locator('#reader-english .reader-segment')
        assert he.locator('.reader-coordinate').all_text_contents()==expected, f'{width}px Hebrew missing exact verse coordinates: '+page.locator('#reader-hebrew').inner_text()
        assert en.locator('.reader-coordinate').all_text_contents()==expected
        assert he.nth(1).locator('[lang=en]').last.inner_text()=='Text missing in this edition.'
        assert he.nth(0).locator('[lang=he][dir=rtl]').inner_text()=='אָב'
        assert he.nth(2).locator('[lang=he][dir=rtl]').inner_text()=='שָׁלוֹם'
        assert en.nth(1).locator('[lang=en][dir=ltr]').last.inner_text()=='Fixture son'
        assert 'partial' in page.locator('#reader-status').inner_text()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.locator('#reader-reference').select_option('Pirkei Avot 1:6')
        page.locator('#reader-form button').click()
        page.locator('#reader-text').wait_for()
        assert page.locator('#reader-hebrew .reader-coordinate').all_text_contents()==['Pirkei Avot 1:6']
        print(width,'px: home→Source Library, exact Numbers 6:24–26 and Pirkei Avot 1:6 coordinates, missing slot, RTL and English language markup, no overflow')
    assert not errors,errors
    browser.close()
server.shutdown()
