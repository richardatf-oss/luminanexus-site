"""Actual built-site learner journey; no learner identity or persisted score."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import os,json,unicodedata
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
data=json.load(open('dist/word-garden-data.json'))
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    page=browser.new_page(has_touch=True)
    page.set_default_timeout(8000)
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base) else route.abort())
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    for width in (320,390,1366):
        page.set_viewport_size(dict(width=width,height=850))
        page.goto(base+'/word-garden.html')
        page.locator('#start-round').wait_for()
        page.wait_for_function("!document.querySelector('#start-round').disabled")
        select=page.locator('#lesson-range')
        assert select.locator('option').evaluate_all('nodes=>nodes.map(n=>+n.value)')==list(range(2,37)), 'Cannot select exact completed lesson 2–36'
        select.select_option('2')
        stage=next(s for s in data['stages'] if s['throughLesson']==2)
        page.locator('#start-round').click()
        seen=[];missed=[]
        def card_for_word():
            text=page.locator('#hebrew-word').inner_text()
            return next(c for c in stage['cards'] if c['hebrew']==text)
        for i in range(5):
            card=card_for_word();seen.append(card['hebrew'])
            assert card['lessonId']<=2
            assert page.locator('#hebrew-word').evaluate('(n)=>n===document.activeElement')
            options=page.locator('#answer-choices button')
            assert all(t in [c['meaning'] for c in stage['cards']] for t in options.all_text_contents())
            if i in (0,2):
                options.filter(has_not_text=card['meaning']).first.click()
                missed.append(card)
                assert 'Keep practicing' in page.locator('#answer-feedback').inner_text()
            else: options.get_by_text(card['meaning'],exact=True).click()
            page.locator('#next-word').click()
        assert len(set(seen))==5
        assert '3 of 5' in page.locator('#final-score').inner_text()
        review=page.locator('#practice-review')
        assert review.locator('li').count()==2
        for c in missed:
            li=review.locator('li').filter(has_text=c['hebrew'])
            assert c['meaning'] in li.inner_text()
            assert li.locator('a').get_attribute('href')==f"/bet-track.html#lesson-{c['lessonId']}"
        page.locator('#retry-missed').click()
        assert '1 of 2' in page.locator('#round-counter').inner_text()
        assert page.locator('#round-progress').get_attribute('aria-valuemax')=='2'
        retried=[]
        for i in range(2):
            card=card_for_word();retried.append(card['hebrew'])
            page.locator('#answer-choices').get_by_role('button',name=card['meaning'],exact=True).click()
            page.locator('#next-word').click()
        assert set(retried)=={c['hebrew'] for c in missed}
        assert '2 of 2' in page.locator('#final-score').inner_text()
        assert page.locator('#retry-missed').is_hidden()
        page.locator('#change-lesson-range').click()
        assert select.is_visible() and select.input_value()=='2'
        assert select.evaluate('(n)=>n===document.activeElement')
        stage=next(s for s in data['stages'] if s['throughLesson']==36)
        page.evaluate('Math.random=()=>0.6') # deterministically includes connected-reading cards
        select.select_option('36')
        page.locator('#start-round').click()
        passage_seen=False
        for i in range(5):
            card=card_for_word()
            if ' ' in card['hebrew']:
                passage_seen=True
                assert 'is-passage' in page.locator('#hebrew-word').get_attribute('class')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.locator('#answer-choices').get_by_role('button',name=card['meaning'],exact=True).click()
            page.locator('#next-word').click()
        assert passage_seen
        assert '5 of 5' in page.locator('#final-score').inner_text()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.locator('#play-again').click()
        assert '1 of 5' in page.locator('#round-counter').inner_text()
        assert page.evaluate("Object.keys(localStorage).filter(k=>k.includes('word-garden')).length===0")
        print(width,'px: exact lesson 2, wrong answers, focused prompt, retry and new range passed')
    assert not errors,errors
    browser.close()
server.shutdown()
