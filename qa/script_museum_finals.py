"""Check the real Word Desk → exact final-form comparison journey."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse, parse_qs
import os
import unicodedata
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
norm=lambda s:unicodedata.normalize('NFC',s)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    page=browser.new_page()
    page.set_default_timeout(8000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    failed_font=False
    def route(r):
        if not r.request.url.startswith(base) or (failed_font and 'ShlomoStam.ttf' in r.request.url): r.abort()
        else: r.continue_()
    page.route('**/*',route)
    # Word ID, written final, ordinary counterpart, historical alphabet index, spoken label.
    examples=[('peace','ם','מ',12,'Final Mem'),('king','ך','כ',10,'Final Kaf'),
              ('son','ן','נ',13,'Final Nun'),('silver','ף','פ',16,'Final Peh'),('tree','ץ','צ',17,'Final Tsadi')]
    for width in (320,390,1366):
        page.set_viewport_size(dict(width=width,height=850))
        page.goto(base+'/script-museum.html#word-desk')
        page.wait_for_function("document.querySelector('#font-note').textContent.includes('Shlomo Stam loaded')")
        for word,final,regular,i,name in examples:
            page.locator('#museum-word').select_option(word)
            modern=page.locator('#word-modern')
            spelled=norm(modern.inner_text())
            page.locator('#word-letters button').filter(has_text=final).click()
            assert page.locator('#letter-name').inner_text()==name, f'{word}: word inspection did not retain {name}'
            assert page.locator('#modern').inner_text()==final
            assert page.locator('#sacred').inner_text()==final
            assert page.locator('#rashi').inner_text()==final
            assert page.locator('#hebrew-cursive').inner_text()==final
            for script,start in [('ancient',0x10900),('aramaic',0x10840),('samaritan',0x800)]:
                assert page.locator('#'+script).inner_text()==chr(start+i)
            assert page.locator('#picker button[aria-pressed=true]').inner_text()==final
            assert page.evaluate("document.activeElement.matches('#picker button[aria-pressed=true]')")
            assert norm(modern.inner_text())==spelled
            assert parse_qs(urlparse(page.locator('#ivritcode-word-link').get_attribute('href')).query)['source']==[spelled]
            page.locator('#show-vowels').uncheck()
            assert final in modern.inner_text()
            assert parse_qs(urlparse(page.locator('#ivritcode-word-link').get_attribute('href')).query)['source']==[modern.inner_text()]
            page.locator('#show-vowels').check()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print(width,'px: all five final forms retained in Hebrew styles and mapped in historical scripts.',flush=True)
    # A missing scribal font must not substitute a misleading fallback glyph.
    failed_font=True
    page.reload()
    page.wait_for_function("document.querySelector('#font-note').textContent.includes('could not be loaded')")
    page.locator('#museum-word').select_option('king')
    page.locator('#word-letters button').filter(has_text='ך').click()
    assert page.locator('#modern').inner_text()=='ך' and page.locator('#ancient').inner_text()=='𐤊'
    assert page.locator('#sacred').is_hidden() and page.locator('#word-sacred-card').is_hidden()
    print('Scribal font failure withheld; exact final and other scripts remain available.',flush=True)
    assert not errors,errors
    browser.close()
server.shutdown()
