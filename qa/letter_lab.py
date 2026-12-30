"""Run after pnpm run build, with Playwright Chromium or CHROMIUM_EXECUTABLE."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import os
from pathlib import Path

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

assert Path('dist/index.html').is_file(), 'Run pnpm run build first.'
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/letter-lab.html'
with sync_playwright() as engine:
    browser=engine.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    page=browser.new_page(has_touch=True)
    page.set_default_timeout(8000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith('http://127.0.0.1:') else route.abort())
    page.add_init_script("""const original=window.fetch;
    window.fetch=(url,opts)=>String(url).endsWith('/functions/speech')
      ? new Promise(resolve=>{window.pendingSpeech=opts;window.finishSpeech=resolve;})
      : original(url,opts);""")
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
        assert page.inner_text('#vowel-heading')=='2. Explore vowels with Lamed'
        # Simulate a response arriving despite abort, without using real audio.
        page.evaluate("finishSpeech(new Response(new Blob(['fixture'],{type:'audio/mpeg'}),{headers:{'Content-Type':'audio/mpeg'}}))")
        assert page.evaluate("document.querySelector('#lab-audio audio').hidden")
        assert page.inner_text('#speech-status')==''
        page.locator('#vowels [data-vowel-id=hataf-patach]').click()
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
        field=page.locator('#lab-hebrew-entry')
        field.click()
        keyboard=page.get_by_role('region',name='On-screen Hebrew keyboard')
        keyboard.get_by_role('button',name='Chet',exact=True).click()
        keyboard.get_by_role('button',name='ahh vowel (the stick)',exact=True).click()
        assert field.input_value()=='חַ'
        keyboard.get_by_role('button',name='Remove mark',exact=True).click()
        assert field.input_value()=='ח'
        for name,mark in [('quick ahh vowel (stick and tiny lights)','ֲ'),('quick eh vowel (eggs and tiny lights)','ֱ'),('quick oh vowel (handled stick and tiny lights)','ֳ')]:
            keyboard.get_by_role('button',name=name,exact=True).click()
            assert field.input_value()=='ח'+mark
            keyboard.get_by_role('button',name='Remove mark',exact=True).click()
            assert field.input_value()=='ח'
        keyboard.get_by_role('button',name='ahh vowel (the stick)',exact=True).click()
        keyboard.get_by_role('button',name='Close Hebrew keyboard').click()
        assert keyboard.is_hidden()
        assert page.evaluate("document.activeElement.id==='lab-hebrew-entry'")
        assert field.input_value()=='חַ'
        page.locator('.lab-typing .hebrew-keyboard-trigger').click()
        assert keyboard.is_visible()
        keyboard.get_by_role('button',name='Close Hebrew keyboard').press('Escape')
        assert keyboard.is_hidden()
        assert page.evaluate("document.activeElement.id==='lab-hebrew-entry'")
        assert field.input_value()=='חַ'
        print(width,'passed: lab, final forms, keyboard focus and marks',flush=True)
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
    print('15 quiz rounds passed',flush=True)
    # The real Chavruta controlled React textarea must retain typed Hebrew in
    # state and send it once; no network request leaves the local test server.
    requests=[]
    def answer(route):
        requests.append(route.request.post_data_json)
        route.fulfill(json={'answer':'Local test answer.'})
    page.route('**/.netlify/functions/chavruta',answer)
    page.goto(f'http://127.0.0.1:{server.server_port}/#chavruta')
    field=page.locator('#chavruta-question')
    field.click()
    keyboard=page.get_by_role('region',name='On-screen Hebrew keyboard')
    keyboard.get_by_role('button',name='Chet',exact=True).click()
    keyboard.get_by_role('button',name='ahh vowel (the stick)',exact=True).click()
    assert field.input_value()=='חַ'
    keyboard.get_by_role('button',name='Close Hebrew keyboard').click()
    assert page.evaluate("document.activeElement.id==='chavruta-question'")
    field.press('Enter')
    page.get_by_role('log',name='Chavruta study conversation').get_by_text('Local test answer.').wait_for()
    assert len(requests)==1,requests
    assert requests[0]['question']=='חַ',requests
    print('Chavruta controlled input and exactly one submission passed',flush=True)
    assert not errors,errors
    browser.close()
server.shutdown()
