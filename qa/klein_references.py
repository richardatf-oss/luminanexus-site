"""Klein reference regression through the real site pages, with a metadata fixture.
No external lookups are made from CI. Live Sefaria API is checked separately."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from urllib.parse import unquote,urlsplit,parse_qs
import os,unicodedata
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
def nfd(s):return unicodedata.normalize('NFD',s)
def record(word):return {'parent_lexicon':'Klein Dictionary','headword':word,'content':{'senses':[{'definition':'<script>NEVER RENDER THIS</script>'}]}}
exact='אֵשׁ';experimental='אַשׁ';ash='אֵפֶר'
calls=[]
with sync_playwright() as pw:
    executable=os.getenv('CHROMIUM_EXECUTABLE')
    browser=pw.chromium.launch(executable_path=executable,args=['--no-sandbox','--disable-dev-shm-usage','--single-process'] if executable else [])
    page=browser.new_page(has_touch=True)
    page.set_default_timeout(10000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        url=r.request.url
        if url.startswith(base+'/.netlify/functions/klein?'):
            w=nfd(parse_qs(urlsplit(url).query)['word'][0]);calls.append(w)
            if w==nfd('כשל'):r.fulfill(status=429,json={'error':'rate limit'},headers={'Access-Control-Allow-Origin':'*'});return
            if w in map(nfd,[exact,experimental,'אש']):
                data=[record(exact),{'parent_lexicon':'Other Dictionary','headword':experimental}]
            elif w==nfd(ash):data=[record('אָפֹר'),record('אֵֽפֶר')]
            elif w==nfd('זזזזזזז'):data=[]
            else:data=[record('כתב')]
            r.fulfill(status=200,json={'headwords':[entry['headword'] for entry in data if entry['parent_lexicon']=='Klein Dictionary'],'truncated':False});return
        if url.startswith(base) and '/.netlify/functions/' not in url:r.continue_()
        elif url.startswith(base):r.fulfill(status=503,json={'error':'fixture'})
        else:r.abort()
    page.route('**/*',route)
    def fit():
        overflow=page.evaluate('''()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,items:[...document.querySelectorAll('body *')].map(x=>({tag:x.tagName,id:x.id,cls:String(x.className),r:x.getBoundingClientRect().right,l:x.getBoundingClientRect().left})).filter(x=>x.r>innerWidth+1 || x.l< -1).slice(0,25)})''')
        if overflow['scroll']>overflow['width']:
            page.screenshot(path='/tmp/klein-overflow.png');print(overflow);raise AssertionError('overflow')
    def close_keyboard():
        k=page.get_by_role('region',name='On-screen Hebrew keyboard')
        if k.count() and k.is_visible():k.get_by_role('button',name='Close Hebrew keyboard').click()
    def search(word):
        page.locator('#klein-query').fill(word);close_keyboard();page.get_by_role('button',name='Look up in Klein',exact=True).click()
    for width in (320,390,1366):
        page.set_viewport_size({'width':width,'height':850})
        before=len(calls);page.goto(base+'/sources.html#klein-dictionary')
        assert len(calls)==before
        page.locator('[data-klein-example="אֵשׁ"]').click()
        page.locator('.klein-result').wait_for()
        assert page.locator('.klein-match').inner_text()=='Matching pointing'
        assert page.locator('.klein-result a').get_attribute('target')=='_blank'
        assert 'noopener' in page.locator('.klein-result a').get_attribute('rel')
        href=unquote(page.locator('.klein-result a').get_attribute('href'))
        assert href=='https://www.sefaria.org/Klein_Dictionary,_'+exact
        assert 'NEVER RENDER THIS' not in page.locator('#klein-dictionary').inner_text()
        page.locator('[data-klein-example="אַשׁ"]').click()
        page.locator('.klein-result').wait_for()
        assert 'No exact pointed Klein headword' in page.locator('#klein-status').inner_text()
        assert page.locator('.klein-match').inner_text()=='Other pointing or unpointed headword'
        page.locator('[data-klein-example="אֵפֶר"]').click()
        page.locator('.klein-result').first.wait_for()
        assert page.locator('.klein-match').first.inner_text()=='Matching pointing'
        assert 'אֵֽפֶר' in page.locator('.klein-headword').first.inner_text()
        search('זזזזזזז');page.get_by_text('No Klein entry was returned',exact=False).wait_for()
        search('כשל');page.get_by_text('The live dictionary could not be reached',exact=False).wait_for()
        assert page.locator('#klein-query').input_value()=='כשל'
        before=len(calls);search('bad');assert len(calls)==before
        assert 'Enter one Hebrew word' in page.locator('#klein-status').inner_text()
        fit()
        # Actual source card vocabulary link and normal completion still exist.
        card=page.locator('.source-card[data-study-id="creation-light"]')
        card.locator('summary').click()
        link=card.locator('.klein-inline-link').first
        link.wait_for()
        assert '/sources.html?klein=' in link.get_attribute('href')
        assert card.locator('.completion-toggle').is_visible()
        # Root Explorer: the study links are visible and not part of the quiz.
        page.goto(base+'/root-explorer.html')
        l=page.locator('.root-klein-link').first;l.wait_for();l.click()
        page.locator('.klein-result').first.wait_for()
        assert page.locator('#klein-query').input_value()
        fit()
        # Gem #2: direct source links plus preserved experimental lookup.
        page.goto(base+'/hidden-threads.html#gem-02')
        page.locator('#detail-title',has_text='Fire and ash').wait_for()
        assert page.locator('.reader-body a',has_text='Klein’s entry for fire').count()==1
        assert page.locator('.reader-body .klein-word-link').count()==3
        page.get_by_role('link',name='Look up '+nfd(experimental)+' in Klein Dictionary').click()
        page.locator('.klein-result').wait_for()
        assert nfd(page.locator('#klein-query').input_value())==nfd(experimental)
        assert 'No exact pointed Klein headword' in page.locator('#klein-status').inner_text()
        fit()
        page.goto(base+'/hidden-threads.html#lab')
        page.locator('#lab-options button',has_text='Fire / ash').click()
        page.locator('.lab-toggle').nth(1).click()
        assert 'Experimental revocalization' in page.locator('.lab-result').inner_text()
        page.locator('#lab-panel .klein-word-link').click()
        page.locator('.klein-result').wait_for()
        assert 'No exact pointed Klein headword' in page.locator('#klein-status').inner_text()
        fit()
        print(f'{width}px: exact/variant/no-match/error/invalid, source card, root and Gem #2 links, Word Lab; no overflow.')
    assert not errors,errors
    browser.close()
server.shutdown()
