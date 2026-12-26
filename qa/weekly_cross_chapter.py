"""Offline browser proof: exact Torah structural boundaries, not historical-calendar assertions."""
from datetime import datetime
from zoneinfo import ZoneInfo
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from pathlib import Path
from urllib.parse import urlparse, parse_qs
import os
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

assert Path('dist/index.html').is_file(), 'Run pnpm build first.'
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as engine:
    for width in (320,390,1366):
        browser=engine.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--disable-gpu','--disable-vulkan','--use-gl=angle','--use-angle=swiftshader'])
        context=browser.new_context(viewport={'width':width,'height':850},has_touch=width<700,timezone_id='America/Phoenix')
        page=context.new_page()
        page.set_default_timeout(15000)
        page.clock.install(time=datetime(2026,11,30,12,0,tzinfo=ZoneInfo('America/Phoenix')))
        state={'mode':'truncate-first','ref':'Genesis 37:35-38:2'}
        requests=[]
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        def serve(route):
            parsed=urlparse(route.request.url)
            if not route.request.url.startswith(base): route.abort(); return
            if parsed.path.endswith('/weekly-portion'):
                query=parse_qs(parsed.query)
                route.fulfill(json={'date':'2026-11-30','shabbat':'2026-12-05','studyDay':2,
                    'diaspora':query['diaspora'][0],'timezone':query['timezone'][0],
                    'name':'Synthetic fixture','ref':state['ref'],'readings':[state['ref']],'description':'Offline fixture only'})
            elif parsed.path.endswith('/sefaria'):
                reference=parse_qs(parsed.query)['ref'][0]
                requests.append(reference)
                mode=state['mode']
                if reference=='Genesis 37:35-38:2':
                    first=['א'] if mode=='truncate-first' else ['א','ב']
                    first_en=['First'] if mode=='truncate-first' else ['First','Second']
                    data={'ref':reference,'he':[first,['ג','ד']],'en':[first_en,['Third','Fourth']],'sections':[37,35],'toSections':[38,2]}
                elif reference=='Genesis 37:36-39:1':
                    data={'ref':reference,'he':[['א'],['ב']*(29 if mode=='truncate-middle' else 30),['ג']],'en':[],
                        'sections':[37,36],'toSections':[39,1]}
                else: raise AssertionError('A request was made for impossible coordinates')
                route.fulfill(json=data)
            else: route.continue_()
        page.route('**/*',serve)
        page.goto(base)
        page.get_by_role('link',name='Open weekly reading').click()
        page.locator('#retry-weekly-passage').wait_for(state='visible')
        assert page.locator('#weekly-passage').is_hidden()
        assert page.locator('.weekly-verse-pair').count()==0
        assert 'Verified for Shabbat 2026-12-05' in page.locator('#portion-status').inner_text()
        state['mode']='exact'
        page.locator('#retry-weekly-passage').click()
        page.locator('#weekly-passage').wait_for(state='visible')
        assert page.locator('.weekly-verse-number').all_text_contents()==['Verse 37:35','Verse 37:36','Verse 38:1','Verse 38:2']
        assert page.locator('#weekly-reading-day').input_value()==state['ref']
        state.update(mode='truncate-middle',ref='Genesis 37:36-39:1')
        page.locator('#refresh-weekly-portion').click()
        page.locator('#retry-weekly-passage').wait_for(state='visible')
        assert page.locator('#weekly-passage').is_hidden()
        state['mode']='exact'
        page.locator('#retry-weekly-passage').click()
        page.locator('#weekly-passage').wait_for(state='visible')
        rows=page.locator('.weekly-verse-number').all_text_contents()
        assert len(rows)==32 and rows[0]=='Verse 37:36' and rows[-2:] == ['Verse 38:30','Verse 39:1']
        assert page.locator('.weekly-verse-english .is-missing').count()==32
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        last_count=len(requests)
        state['ref']='Genesis 37:37'
        page.locator('#refresh-weekly-portion').click()
        page.wait_for_function("document.querySelector('#portion-status').textContent.includes('could not be verified')")
        assert page.locator('#weekly-study').is_hidden()
        assert len(requests)==last_count
        assert not errors,errors
        print(f'{width}px: home→weekly reader; equal truncation rejected, retry 4 exact rows, middle truncation rejected, retry 32 exact rows including 32 missing-English labels, impossible calendar coordinates withheld before source request, no overflow/errors',flush=True)
        browser.close()
server.shutdown()
