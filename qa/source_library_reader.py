"""Local Source Library browser exercises, synthetic text responses."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
from urllib.parse import parse_qs,urlparse
import os
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--single-process'] if os.environ.get('CHROMIUM_EXECUTABLE') else [])
    page=browser.new_page(has_touch=True)
    page.set_default_timeout(8000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    state={'kind':'wrong'}
    def route(r):
        if not r.request.url.startswith(base):r.abort();return
        if '/.netlify/functions/sefaria' not in r.request.url:r.continue_();return
        ref=parse_qs(urlparse(r.request.url).query)['ref'][0]
        data=dict(ref=ref,returnedRef='Genesis 2:1-3' if state['kind']=='wrong' else ref,he=['אָב','בֵּן','שָׁלוֹם'],en=['Synthetic father','Synthetic son','Synthetic peace'],sections=['1','1'],toSections=['1','3'],warnings=[],heEdition=dict(title='Synthetic Hebrew edition',source='https://example.invalid/he',license='CC-BY-SA'),enEdition=dict(title='Synthetic English edition',source='https://example.invalid/en',license='CC-BY'))
        if state['kind']=='missing':data.update(en='',enEdition=None)
        if state['kind']=='partial':data.update(he=['אָב','','שָׁלוֹם'])
        if state['kind']=='license':data.update(enEdition=dict(title='Unclear license fixture',source='https://example.invalid/en',license='unknown'))
        if state['kind']=='short':data.update(he=['אָב','בֵּן'])
        if state['kind']=='warning':data['warnings']=[{'message':'fixture warning'}]
        r.fulfill(status=200,json=data)
    page.route('**/*',route)
    for width in (320,390,1366):
        page.set_viewport_size(dict(width=width,height=850))
        page.goto(base+'/sources.html')
        select=page.locator('#reader-reference')
        status=page.locator('#reader-status')
        body=page.locator('#reader-text')
        state['kind']='wrong'
        page.locator('#reader-form button').click()
        page.wait_for_function("document.querySelector('#reader-form').getAttribute('aria-busy')==='false'")
        assert body.is_hidden(), 'Reader rendered mismatched source under requested reference'
        assert 'reference' in status.inner_text().lower()
        state['kind']='good'
        page.locator('#reader-form button').click()
        body.wait_for()
        assert page.locator('#reader-title').inner_text()=='Genesis 1:1-3'
        assert 'Synthetic Hebrew edition' in page.locator('#reader-he-edition').inner_text()
        assert 'CC-BY' in page.locator('#reader-en-edition').inner_text()
        assert page.locator('#reader-hebrew .reader-segment p').first.get_attribute('dir')=='rtl'
        assert page.locator('#reader-hebrew .reader-segment p').all_text_contents()==['אָב','בֵּן','שָׁלוֹם']
        assert page.locator('#reader-he-edition a').get_attribute('href')=='https://example.invalid/he'
        state['kind']='partial'
        page.locator('#reader-form button').click()
        body.wait_for()
        assert page.locator('#reader-hebrew .reader-segment').nth(1).locator('.reader-coordinate').inner_text()=='Genesis 1:2'
        assert page.locator('#reader-hebrew .reader-segment').nth(1).locator('p').inner_text()=='Text missing in this edition.'
        assert 'partial' in status.inner_text().lower()
        state['kind']='missing'
        page.locator('#reader-form button').click()
        body.wait_for()
        assert 'No English translation' in page.locator('#reader-english').inner_text()
        state['kind']='license'
        page.locator('#reader-form button').click()
        body.wait_for()
        assert 'no clearly reusable license' in page.locator('#reader-english').inner_text()
        assert 'Synthetic peace' not in page.locator('#reader-english').inner_text()
        state['kind']='short'
        page.locator('#reader-form button').click()
        body.wait_for()
        assert 'segment structure' in page.locator('#reader-hebrew').inner_text()
        state['kind']='warning'
        page.locator('#reader-form button').click()
        page.wait_for_function("document.querySelector('#reader-form').getAttribute('aria-busy')==='false'")
        assert body.is_hidden() and 'warning' in status.inner_text().lower()
        search=page.locator('#library-search')
        search.fill('שלום')
        visible=page.locator('.source-card:visible')
        assert visible.count()>=1
        assert page.locator('[data-study-id=shalom]').is_visible()
        pointed=visible.evaluate_all('nodes=>nodes.map(n=>n.dataset.studyId)')
        search.fill('שָׁלוֹם')
        assert visible.evaluate_all('nodes=>nodes.map(n=>n.dataset.studyId)')==pointed
        search.fill('ּ')
        assert visible.count()==0
        search.fill('light')
        assert page.locator('[data-study-id=creation-light]').is_visible()
        search.fill('')
        assert visible.count()==10
        keyboard=page.get_by_role('region',name='On-screen Hebrew keyboard')
        if keyboard.is_visible():keyboard.get_by_role('button',name='Close Hebrew keyboard').click()
        state['kind']='good'
        page.locator('[data-study-id=creation-light]').get_by_role('button',name='Read a passage here').click()
        body.wait_for()
        assert page.locator('#reader-title').inner_text()=='Genesis 1:1-3'
        assert page.locator('#reader-heading').evaluate('(n)=>n===document.activeElement')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print(width,'px: citation mismatch refused, edition labels, partial/missing text, Hebrew/Latin search passed')
    assert not errors,errors
    browser.close()
server.shutdown()
