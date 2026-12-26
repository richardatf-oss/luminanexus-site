"""Real homepage -> 231 Gates search and keyboard regression."""
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from pathlib import Path
import os
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
assert Path('dist/index.html').exists()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--single-process','--disable-gpu','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':390,'height':850},has_touch=True)
 page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 for width in (320,390,1366):
  page.set_viewport_size({'width':width,'height':850})
  page.goto(base+'/',wait_until='networkidle')
  page.evaluate("localStorage.removeItem('luminanexus-231-gates-v1')")
  if width<1081:page.locator('.ln-toggle').click()
  page.locator('.ln-group summary',has_text='Discover').click()
  page.locator('.ln-dropdown a',has_text='The 231 Gates').click()
  buttons=page.locator('#gate-grid button')
  buttons.first.wait_for()
  assert buttons.count()==231
  assert buttons.evaluate_all('es=>es.filter(e=>e.tabIndex===0).length')==1
  buttons.first.focus()
  page.keyboard.press('ArrowDown')
  expected=6 if width<761 else 8
  assert page.evaluate('Number(document.activeElement.dataset.id)')==expected
  assert buttons.first.get_attribute('aria-pressed')=='true'
  page.keyboard.press('Enter')
  assert page.locator('#pair-number').inner_text()==f'Gate {expected} of 231'
  page.keyboard.press('End')
  assert page.evaluate('document.activeElement.dataset.id')=='231'
  page.keyboard.press('Home')
  assert page.evaluate('document.activeElement.dataset.id')=='1'
  page.keyboard.press('Tab')
  assert page.evaluate('!document.activeElement.closest("#gate-grid")')
  search=page.locator('#gate-search')
  def find(query):
   search.fill(query)
   if page.locator('#hebrew-keyboard-panel').is_visible():search.press('Escape')
   assert search.input_value()==query,(query,search.input_value())
  for query in ('אָב','ב־א','בּ · אָ'):
   find(query)
   assert buttons.count()==1,(query,buttons.count(),page.locator('#gate-count').inner_text())
   assert buttons.first.get_attribute('data-id')=='1'
  find('ךם')
  assert buttons.count()==1
  buttons.first.click()
  assert page.locator('#pair-display').inner_text()=='כ · מ'
  find('אא');assert buttons.count()==0
  find('Aleph');assert buttons.count()==21
  assert buttons.evaluate_all('es=>es.filter(e=>e.tabIndex===0).length')==1
  find('')
  for button in buttons.all():
   button.click()
   note=page.locator('#gate-root-note').inner_text()
   if 'No root' in note:
    assert '41 teaching families' in note and '$' not in note
    break
  else:raise AssertionError('No unmatched root pair encountered')
  page.locator('#save-gate').click()
  page.locator('#show-saved').click();assert buttons.count()==1
  assert buttons.first.evaluate('e=>e.tabIndex')==0
  page.locator('#save-gate').click();assert buttons.count()==0
  page.locator('#show-saved').click();assert buttons.count()==231
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  assert not errors,errors
  print(f'PASS {width}px: actual homepage→231 Gates, one tab stop, responsive arrow movement, select/Tab exit, pointed reverse/final-form pairs, names, no-root actual count, saved gate filtering; no overflow/errors',flush=True)
 b.close()
server.shutdown()
