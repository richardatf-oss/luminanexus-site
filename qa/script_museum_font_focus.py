"""Real homepage→museum, held font completion and error; no remote requests."""
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from pathlib import Path
import os
from urllib.parse import urlparse,parse_qs
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
assert Path('dist/index.html').is_file()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--single-process','--disable-gpu','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':390,'height':850},has_touch=True)
 held=[];errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  if not r.request.url.startswith(base):r.abort()
  elif 'ShlomoStam.ttf' in r.request.url:held.append(r)
  else:r.continue_()
 page.route('**/*',route)
 for width in (320,390,1366):
  page.set_viewport_size({'width':width,'height':850})
  for success in (True,False):
   held.clear()
   page.goto(base+'/',wait_until='domcontentloaded')
   if width<1081:page.locator('.ln-toggle').click()
   page.locator('.ln-group summary',has_text='Discover').click()
   page.locator('.ln-dropdown a',has_text='Historical Script Museum').click(no_wait_after=True)
   page.locator('#word-letters button').first.wait_for()
   # Real controls: choose a final form in letter comparison, then a
   # different word and unpointed display while the font is still held.
   page.get_by_role('button',name='Final Mem',exact=True).click()
   page.locator('#museum-word').select_option('king')
   page.locator('#show-vowels').uncheck()
   final=page.get_by_role('button',name='Inspect Final Kaf',exact=True)
   final.focus()
   assert final.evaluate('e=>document.activeElement===e')
   assert held
   assert page.locator('#sacred').is_hidden() and page.locator('#word-sacred-card').is_hidden()
   modern=page.locator('#word-modern').inner_text()
   handoff=page.locator('#ivritcode-word-link').get_attribute('href')
   page.evaluate('window.savedButton=document.activeElement')
   for r in held:r.continue_() if success else r.abort()
   message='Shlomo Stam loaded' if success else 'could not be loaded'
   page.wait_for_function("message=>document.querySelector('#font-note').textContent.includes(message)",arg=message)
   assert page.evaluate('window.savedButton.isConnected && document.activeElement===window.savedButton')
   assert page.locator('#word-modern').inner_text()==modern
   assert page.locator('#ivritcode-word-link').get_attribute('href')==handoff
   assert parse_qs(urlparse(handoff).query)['source']==[modern]
   assert page.locator('#modern').inner_text()=='ם'
   if success:
    assert page.locator('#sacred').is_visible() and page.locator('#sacred').inner_text()=='ם'
    assert page.locator('#word-sacred').inner_text()==modern
   else:
    assert page.locator('#sacred').is_hidden() and page.locator('#word-sacred-card').is_hidden()
   # Natural keyboard continuation after completion, no focus loss.
   final.press('Enter')
   assert page.locator('#letter-name').inner_text()=='Final Kaf'
   assert page.locator('#picker button[aria-pressed=true]').evaluate('e=>e===document.activeElement')
   assert page.locator('#modern').inner_text()=='ך'
   assert page.locator('#ancient').inner_text()=='𐤊'
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   assert not errors,errors
  print(f'PASS {width}px: delayed-font load and failure preserve exact focused word button, current letter, word/vowel mode and IvritCode link; keyboard continues to exact final form; no overflow/errors',flush=True)
 b.close()
server.shutdown()
