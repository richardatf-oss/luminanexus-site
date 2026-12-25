"""Browser regression for per-track lesson bookmarks, using only synthetic local storage."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import os, json, subprocess

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

root=Path('dist')
assert (root/'index.html').is_file()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
key='luminanexus-learning-place-v1'
foundation='luminanexus-letter-vowel-foundation-reviewed-v1'
with sync_playwright() as e:
    browser=e.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
    def context(width):
        c=browser.new_context(viewport={'width':width,'height':850},has_touch=width<500)
        def route(r):
            if not r.request.url.startswith(base): r.abort()
            elif '/.netlify/functions/' in r.request.url: r.fulfill(status=503,json={'error':'Controlled offline fixture'})
            else: r.continue_()
        c.route('**/*',route)
        return c
    def visit(page,path):
        assert page.goto(base+path).ok
        page.locator('h1').first.wait_for()
    for width in [320,390,1366]:
        c=context(width); p=c.new_page(); home=c.new_page(); other=c.new_page()
        errors=[]
        for page in [p,home,other]:page.on('pageerror',lambda err:errors.append(str(err)))
        visit(p,'/')
        p.evaluate('([k,f])=>{localStorage.setItem(k,JSON.stringify({track:"Aleph",lesson:8,title:"Legacy lesson 8"}));localStorage.setItem(f,"yes");localStorage.setItem("journal","keep")}',[key,foundation])
        visit(p,'/bet-track.html#lesson-11');p.locator('.journey-continue').wait_for()
        p.wait_for_function("JSON.parse(localStorage.getItem('luminanexus-learning-place-v1')).track==='Bet'")
        visit(other,'/gimel-track.html#lesson-17');other.locator('.journey-continue').wait_for()
        visit(p,'/aleph-track.html');p.locator('.journey-continue').wait_for()
        assert p.locator('.journey-continue').get_attribute('href')=='#lesson-8'
        visit(home,'/')
        home.get_by_role('link',name='Continue learning',exact=True).wait_for()
        assert home.get_by_role('link',name='Continue learning',exact=True).get_attribute('href')=='/gimel-track.html#lesson-17'
        for track,lesson in [('Aleph',8),('Bet',11),('Gimel',17)]:
            link=home.get_by_role('link',name=f'Continue {track} · lesson {lesson}',exact=True)
            assert link.get_attribute('href')==f'/{track.lower()}-track.html#lesson-{lesson}'
            assert home.get_by_role('link',name=f'Start {track} from lesson 1').is_visible()
        # Change place in another tab. A map view updates its Continue link without navigating.
        other.goto(base+'/aleph-track.html#lesson-26');other.locator('.journey-continue').wait_for()
        p.wait_for_function("document.querySelector('.journey-continue').getAttribute('href')==='#lesson-26'")
        home.get_by_role('link',name='Continue Aleph · lesson 26',exact=True).wait_for()
        assert p.url==base+'/aleph-track.html'
        assert home.get_by_role('link',name='Continue learning',exact=True).get_attribute('href')=='/aleph-track.html#lesson-26'
        assert home.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        # Cancel then accept clearing. Only bookmarks disappear; foundation review remains.
        home.once('dialog',lambda dialog:dialog.dismiss())
        home.get_by_role('button',name='Clear saved places',exact=True).click()
        assert home.get_by_role('link',name='Continue Aleph · lesson 26',exact=True).is_visible()
        home.once('dialog',lambda dialog:dialog.accept())
        home.get_by_role('button',name='Clear saved places',exact=True).click()
        home.get_by_role('link',name='Begin Aleph',exact=True).wait_for()
        assert home.get_by_role('link',name='Continue learning',exact=True).count()==0
        p.wait_for_function("document.querySelector('.journey-continue').getAttribute('href')==='#lesson-1'")
        assert home.evaluate('([f])=>localStorage.getItem(f)==="yes" && localStorage.getItem("journal")==="keep"',[foundation])
        assert 'Saved lesson places cleared.' in home.get_by_role('status').all_text_contents()
        assert not errors,errors
        print(f'{width}px legacy migration, three track bookmarks, cross-tab update, cancel/clear and no reflow errors passed.')
        c.close()
    browser.close()
server.shutdown()
