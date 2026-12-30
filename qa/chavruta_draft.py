"""Chavruta draft/context browser regression without real answer/voice calls."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from urllib.parse import urlencode
from playwright.sync_api import sync_playwright
import os

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
assert Path('dist/index.html').exists()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--disable-gpu'] if os.environ.get('CHROMIUM_EXECUTABLE') else [])
    page=browser.new_page(viewport={'width':390,'height':850})
    page.set_default_timeout(8000)
    asks=[];dialogs=[];accept=[False]
    def answer(r):
        if r.request.url.endswith('/.netlify/functions/chavruta'):
            asks.append(r.request.post_data_json);r.fulfill(json={'answer':'Synthetic fixture answer.'})
        elif r.request.url.startswith(base):r.continue_()
        else:r.abort()
    def dialog(d):
        dialogs.append(d.message)
        d.accept() if accept[0] else d.dismiss()
    page.route('**/*',answer);page.on('dialog',dialog)
    for width in (320,390,1366):
        page.set_viewport_size({'width':width,'height':850})
        initial_asks=len(asks)
        query=urlencode({'chavrutaMode':'hebrew-classroom','chavrutaLesson':'/bet-track.html#lesson-12','chavrutaSkill':'Meet Zayin','chavrutaQuestion':'Original lesson prompt'})
        page.goto(base+'/?'+query+'#chavruta')
        field=page.locator('#chavruta-question');mode=page.locator('#chavruta-mode')
        assert field.input_value()=='Original lesson prompt'
        assert page.get_by_role('complementary',name='Current lesson').is_visible()
        field.fill('My unsent שָׁלוֹם question')
        mode.select_option('judaism-study')
        assert field.input_value()=='My unsent שָׁלוֹם question',repr(field.input_value())
        mode.select_option('hebrew-classroom')
        assert page.get_by_role('complementary',name='Current lesson').count()==0
        mode.select_option('source-library')
        accept[0]=False
        page.get_by_role('button',name='Try a source-based Torah study').click()
        assert field.input_value()=='My unsent שָׁלוֹם question'
        assert 'draft' in dialogs[-1].lower()
        accept[0]=True
        page.get_by_role('button',name='Try a source-based Torah study').click()
        assert 'Genesis 1:1' in field.input_value()
        # A same-page link handoff must not overwrite draft or change URL on decline.
        field.fill('Keep this other draft')
        # Ordinary open/focus navigation carries no replacement question.
        page.locator('.ln-chavruta').click()
        assert field.input_value()=='Keep this other draft'
        old_url=page.url
        accept[0]=False
        # The live name explorer is a same-page context handoff.
        page.locator('#name-explorer').fill('TestName')
        page.get_by_role('button',name='Explore my name').click()
        assert field.input_value()=='Keep this other draft' and mode.input_value()=='source-library'
        accept[0]=True
        page.get_by_role('button',name='Explore my name').click()
        assert mode.input_value()=='name-study' and 'TestName' in field.input_value()
        mode.select_option('source-library');field.fill('Keep this other draft')
        accept[0]=False
        # A local link fixture exercises the public same-page link contract.
        page.evaluate("""() => {const a=document.createElement('a');a.id='draft-handoff-fixture';a.href='/?chavrutaMode=hebrew-classroom#chavruta';a.textContent='Fixture lesson handoff';document.querySelector('#chavruta').prepend(a)}""")
        # Close the on-screen keyboard before following the synthetic handoff.
        # The injected link must be centered below the fixed site header.
        keyboard=page.get_by_role('button',name='Close Hebrew keyboard')
        if keyboard.is_visible(): keyboard.click()
        link=page.locator('#draft-handoff-fixture')
        link.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
        link.click()
        assert field.input_value()=='Keep this other draft' and page.url==old_url
        assert mode.input_value()=='source-library'
        accept[0]=True
        link.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
        link.click()
        page.wait_for_function("document.querySelector('#chavruta-mode').value==='hebrew-classroom' && document.querySelector('#chavruta-question').value===''")
        assert page.url.endswith('?chavrutaMode=hebrew-classroom#chavruta')
        field.fill('What does שָׁלוֹם mean?')
        before=len(asks);assert before==initial_asks;field.press('Enter')
        page.get_by_role('log',name='Chavruta study conversation').get_by_text('Synthetic fixture answer.').wait_for()
        assert len(asks)==before+1
        assert asks[-1]['mode']=='hebrew-classroom' and asks[-1]['question']=='What does שָׁלוֹם mean?'
        field.fill('Another draft')
        page.keyboard.press('Escape')
        accept[0]=False;page.get_by_role('button',name='Start a new study').click()
        assert field.input_value()=='Another draft'
        accept[0]=True;page.get_by_role('button',name='Start a new study').click()
        assert field.input_value()=='' and page.get_by_role('log',name='Chavruta study conversation').count()==0
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        print(f'{width}px: draft kept on mode change, stale lesson dismissed, replace declined/accepted, no unintended submission.',flush=True)
    browser.close()
server.shutdown()
