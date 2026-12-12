"""Run from the repository root with Python Playwright and Chromium."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import shutil

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='public'))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/letter-lab.html'
with sync_playwright() as engine:
    browser=engine.chromium.launch(executable_path=shutil.which('chromium'))
    page=browser.new_page(has_touch=True)
    page.set_default_timeout(3500)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith('http://127.0.0.1:') else route.abort())
    page.add_init_script("""const original=window.fetch;
    window.fetch=(url,opts)=>String(url).endsWith('/functions/speech')
      ? new Promise(()=>{window.pendingSpeech=opts;}) : original(url,opts);""")
    for width in (320,340,375,390):
        page.set_viewport_size(dict(width=width,height=740))
        page.goto(url+'?letter=Chet&vowel=patach')
        assert page.inner_text('#vowel-heading')=='2. Explore vowels with Chet'
        assert page.inner_text('#vowel-shape')=='חַ'
        page.tap('#hear-pattern')
        page.wait_for_function('!!window.pendingSpeech')
        assert page.evaluate('JSON.parse(pendingSpeech.body).letter')=='ח'
        page.tap('#letters [aria-label=Lamed]')
        assert page.evaluate('pendingSpeech.signal.aborted')
        assert page.inner_text('#vowel-shape')=='לַ'
        page.locator('#vowels button',has_text='Hataf Patach').click()
        assert 'kept' in page.inner_text('#combination-status')
        assert page.inner_text('#vowel-shape')=='לַ'
        page.tap('#letters [aria-label=Chet]')
        page.reload()
        assert page.inner_text('#vowel-shape')=='חַ'
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        for i in range(5):
            page.locator('#finals button').nth(i).click()
            page.press('#regular-letter','Enter')
            assert page.evaluate("document.activeElement.matches('#letters [aria-pressed=true]')")
        print(width,'passed')
    page.goto(url+'?letter=ש&variant=alternate&vowel=bad')
    assert 'Sin' in page.inner_text('#vowel-heading')
    previous=-1
    for cycle in range(3):
        seen=set()
        for i in range(5):
            name=page.inner_text('#quiz-question').split()[6]
            seen.add(name)
            glyph=dict(Kaf='ך',Mem='ם',Nun='ן',Peh='ף',Tsadi='ץ')[name]
            choices=page.locator('#answers button')
            position=choices.all_text_contents().index(glyph)
            assert position!=previous
            previous=position
            choices.nth(position).click()
            assert 'Correct!' in page.inner_text('#feedback')
            page.click('#next')
            assert page.evaluate("document.activeElement.id==='quiz-question'")
        assert len(seen)==5
    assert not errors,errors
    print('15 quiz rounds passed')
    browser.close()
server.shutdown()
