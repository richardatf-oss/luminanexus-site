"""Local production browser QA for Hebrew Challenge Lab, Word Garden and existing story games."""
import os,re,json
from functools import partial
from threading import Thread
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROMIUM_EXECUTABLE'],args=['--no-sandbox','--single-process','--disable-gpu','--disable-vulkan','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(has_touch=True)
 page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def open_play(width,name):
  page.goto(base+'/')
  if width<1081:page.locator('.ln-toggle').click()
  group=page.locator('.ln-group').filter(has=page.locator('summary',has_text='Play'))
  group.locator('summary').click();group.get_by_role('link',name=name,exact=True).click();page.wait_for_load_state('load')
 def start(mode='identify',formal=False):
  page.locator('#challenge-mode').select_option(mode)
  page.locator('#challenge-formal').set_checked(formal)
  page.locator('#challenge-start').click()
 def options():return page.locator('#challenge-choices button')
 for width in (320,390,1366):
  page.set_viewport_size({'width':width,'height':850})
  open_play(width,'Hebrew Challenge Lab')
  start()
  assert page.locator('#challenge-prompt').inner_text()=='Find Aleph with the ahh vowel (the stick has a handle).'
  assert options().count()==4
  assert all(len(x.strip())<=3 for x in options().all_inner_texts())
  assert options().filter(has_text='אָ').count()==1
  assert not page.locator('#challenge-choices .challenge-name').count()
  for attr in options().evaluate_all('es=>es.map(e=>e.getAttribute("aria-label"))'):
   assert not re.search('Aleph|Qamatz|Patach|Segol|Tsere|Hiriq|above|below|beneath|under|inside|belly',attr,re.I),attr
  page.locator('#challenge-hint').click()
  assert page.locator('#challenge-feedback').inner_text()=='Compare the entire patterns carefully. This is practice rather than an unaided point.'
  options().filter(has_text='אָ').click()
  assert 'unaided 0' in page.locator('#challenge-progress').inner_text()
  assert 'Hint used' in page.locator('#challenge-feedback').inner_text()
  assert page.locator('#challenge-next').evaluate('e=>document.activeElement===e')
  page.locator('#challenge-exit').click();start(formal=True)
  assert page.locator('#challenge-prompt').inner_text()=='Find Aleph with Qamatz.'
  options().filter(has_text='אָ').focus();page.keyboard.press('Enter')
  assert 'unaided 1' in page.locator('#challenge-progress').inner_text()
  assert 'Qamatz' in page.locator('#challenge-feedback').inner_text()
  page.locator('#challenge-exit').click();start('study')
  assert page.locator('#challenge-choices .challenge-name').count()==4
  assert 'doctor' in options().filter(has_text='אָ').inner_text()
  options().filter(has_text='אָ').click()
  assert 'not scored' in page.locator('#challenge-progress').inner_text()
  page.locator('#challenge-exit').click();start('expert')
  assert 'of 16' in page.locator('#challenge-progress').inner_text()
  for i in range(16):
   assert options().count() in (5,6)
   options().first.click()
   page.locator('#challenge-next').click()
  assert page.locator('#challenge-results').is_visible()
  assert 'of 16' in page.locator('#challenge-summary').inner_text()
  assert page.locator('#challenge-results-title').evaluate('e=>document.activeElement===e')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  print(width,'Challenge Lab: exact formal Aleph Qamatz optional, sound-first default, no labels, accessible shape descriptions, guided no score, hint unaided accounting, expert full round',flush=True)
  if width==390:
   page.locator('#challenge-change').click();start();page.screenshot(path='../hebrew-game-390.png',full_page=True)
  open_play(width,'Word Garden')
  page.locator('#lesson-range').select_option('36')
  page.locator('#garden-mode').select_option('reverse')
  page.locator('#start-round').click()
  assert 'of 10' in page.locator('#round-counter').inner_text()
  assert page.locator('#hebrew-word').get_attribute('lang')=='en'
  assert page.locator('#answer-choices button[lang=he][dir=rtl]').count()==4
  assert page.locator('#answer-choices button .wg-name').count()==0
  for i in range(10):
   page.locator('#answer-choices button').first.click();page.locator('#next-word').click()
  assert 'of 10 cards matched' in page.locator('#final-score').inner_text()
  page.locator('#change-lesson-range').click();page.locator('#lesson-range').select_option('36');page.locator('#garden-mode').select_option('mixed');page.locator('#start-round').click()
  assert 'of 15' in page.locator('#round-counter').inner_text()
  assert page.locator('#hebrew-word').get_attribute('lang')=='he'
  page.locator('#answer-choices button').first.click();page.locator('#next-word').click()
  assert page.locator('#hebrew-word').get_attribute('lang')=='en'
  assert page.locator('#answer-choices button[lang=he]').count()==5
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  print(width,'Word Garden reverse 10 and mixed 15 with Hebrew-only answer glyphs, no overflow',flush=True)
  page.evaluate('localStorage.clear()')
  page.goto(base+'/bridge-campaign.html?adventure=shalom')
  page.locator('[data-action=start]').click()
  target=page.locator('.target-prompt')
  assert target.inner_text()=='Shin with the ahh vowel (the stick has a handle)'
  for a in page.locator('.stone-button').evaluate_all('es=>es.map(e=>[e.innerText,e.getAttribute("aria-label")])'):
   assert not re.search('Shin|Qamatz|Vav with|Lamed',a[0]+a[1],re.I),a
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  page.goto(base+'/bridge-of-letters.html')
  page.locator('[data-action=start]').click()
  for a in page.locator('.stone-button').evaluate_all('es=>es.map(e=>[e.innerText,e.getAttribute("aria-label")])'):
   assert not re.search('Aleph|Ayin|Cholam|Shuruk|Resh|Dalet',a[0]+a[1],re.I),a
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  page.locator('[data-action=chooseStone][data-id=aleph]').click()
  assert page.locator('.target-prompt').inner_text()=='Vav with the oh vowel (Vav carries the dot)'
  print(width,'story games: simple mnemonic names without positional answers',flush=True)
 assert not errors,errors
 b.close()
server.shutdown()
