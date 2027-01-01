"""Check actual Challenge Lab review flow with no external network/provider calls."""
import os
from functools import partial
from threading import Thread
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  path=os.environ.get('CHROMIUM_EXECUTABLE')
  browser=p.chromium.launch(**({'executable_path':path} if path else {}),args=['--no-sandbox','--disable-dev-shm-usage'])
  for width in [320,390,1366]:
   page=browser.new_page(viewport={'width':width,'height':850},has_touch=True)
   errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
   page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
   page.goto(base+'/hebrew-challenges.html')
   # Produce exact independent reference deck from the production module's API,
   # then drive the actual DOM with the same seeded random function.
   def start(mode='identify'):
    expected=page.evaluate("""async mode=>{const {makeRound}=await import('/hebrew-challenge-model.js'); const stub=()=>{let x=9876;return()=>{x=(x*1664525+1013904223)>>>0;return x/2**32;};};const expected=makeRound(mode,stub()); Math.random=stub();return expected.map(q=>({answer:q.answer,prompt:q.prompt,glyph:q.promptGlyph||''}));}""",mode)
    page.locator('#challenge-mode').select_option(mode)
    page.locator('#challenge-start').click()
    return expected
   def buttons(): return page.locator('#challenge-choices button')
   def answer(id):page.locator(f'#challenge-choices button[data-option="{id}"]').click()
   def nextq():page.locator('#challenge-next').click()
   deck=start()
   assert page.locator('#challenge-prompt').inner_text()=='Find Aleph with the ahh vowel (the stick has a handle).'
   for i,q in enumerate(deck):
    if i==0: buttons().filter(has_not_text='אָ').first.click()
    elif i==1: page.locator('#challenge-hint').click();answer(q['answer'])
    else:answer(q['answer'])
    nextq()
   summary=page.locator('#challenge-summary')
   assert summary.inner_text()=='8 of 10 answered correctly without hints; 9 correct overall.'
   assert page.locator('#challenge-review li').count()==2
   practice=page.locator('#challenge-practice')
   assert practice.inner_text()=='Practice 2 patterns again'
   practice.hover()
   assert practice.evaluate('e=>getComputedStyle(e).backgroundColor')=='rgb(33, 77, 114)'
   if width==390:
    page.locator('#challenge-results').scroll_into_view_if_needed()
    page.screenshot(path='../lumina-challenge-practice-results.png')
   practice.click()
   assert page.locator('#challenge-progress').inner_text()=='Practice 1 of 2 · unaided 0'
   assert page.locator('.challenge-name').count()==0
   left=deck[:2]
   for i in range(2):
    prompt=page.locator('#challenge-prompt').inner_text()
    match=next(q for q in left if q['prompt']==prompt)
    left.remove(match)
    if i==0:page.locator('#challenge-hint').click()
    answer(match['answer']);nextq()
   assert 'Practice: 1 of 2 correct without hints. Original round: 8 of 10' in summary.inner_text()
   assert practice.inner_text()=='Practice 1 pattern again'
   practice.click()
   assert 'Practice 1 of 1' in page.locator('#challenge-progress').inner_text()
   prompt=page.locator('#challenge-prompt').inner_text()
   match=next(q for q in deck[:2] if q['prompt']==prompt)
   answer(match['answer']);nextq()
   assert 'Practice: 1 of 1 correct without hints. Original round: 8 of 10' in summary.inner_text()
   assert practice.is_hidden()
   assert page.locator('#challenge-review').is_hidden()
   assert page.locator('#challenge-results-title').evaluate('e=>document.activeElement===e')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   if width==390:
    page.locator('#challenge-results').scroll_into_view_if_needed()
    page.screenshot(path='../lumina-challenge-practice-complete.png')
   page.locator('#challenge-change').click()
   deck=start('study')
   for i,q in enumerate(deck):
    if i==0: page.locator('#challenge-hint').click()
    answer(q['answer']);nextq()
   assert 'Guided round complete' in summary.inner_text()
   practice.click()
   assert page.locator('.challenge-name').count()==0
   assert page.locator('#challenge-progress').inner_text()=='Practice 1 of 1 · unaided 0'
   answer(deck[0]['answer']);nextq()
   assert 'Original round: Guided round complete' in summary.inner_text()
   assert practice.is_hidden()
   assert not errors,errors
   print(f'{width}px: actual reviewed missed/hinted patterns, repeated practice, independent original score, no answer labels, guided retry, keyboard focus and layout passed.')
   page.close()
  browser.close()
finally:
 server.shutdown()
