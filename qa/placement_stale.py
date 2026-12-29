"""Classroom placement: edited responses invalidate stale submitted recommendation."""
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
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROMIUM_EXECUTABLE'],args=['--no-sandbox','--single-process','--disable-gpu','--disable-vulkan','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(has_touch=True)
 page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 for width in (320,390,1366):
  page.set_viewport_size({'width':width,'height':850});page.goto(base+'/')
  if width<1081:page.locator('.ln-toggle').click()
  menu=page.locator('.ln-group').filter(has=page.locator('a[href="/placement-quick-check.html"]'))
  menu.locator('summary').click();menu.get_by_role('link',name='Placement Quick-Check').click()
  page.wait_for_load_state('load')
  for name,value in [('direction','right'),('letters','most'),('reading','words')]:
   page.locator(f'input[name="{name}"][value="{value}"]').check()
  page.get_by_role('button',name='Suggest a starting doorway').click()
  result=page.locator('#placement-result')
  assert 'Gimel Track' in result.inner_text()
  page.locator('input[name="direction"][value="learning"]').check()
  assert 'Your answers have changed' in result.inner_text()
  assert result.get_by_role('link').count()==0
  assert page.locator('input[name="direction"][value="learning"]').evaluate('e=>document.activeElement===e')
  page.get_by_role('button',name='Suggest a starting doorway').click()
  assert 'Aleph Track' in result.inner_text()
  assert result.get_by_role('link',name='Open Aleph lessons').get_attribute('href')=='/aleph-track.html'
  assert result.get_by_role('link',name='Get the Aleph printable').get_attribute('href')=='/downloads/Aleph_Track_Printable.pdf'
  page.locator('input[name="direction"][value="right"]').check()
  page.locator('input[name="reading"][value="syllables"]').check()
  assert result.get_by_role('link').count()==0
  page.get_by_role('button',name='Suggest a starting doorway').click()
  assert 'Bet Track' in result.inner_text()
  assert result.get_by_role('link',name='Open Bet lessons').get_attribute('href')=='/bet-track.html'
  page.get_by_role('button',name='Clear my answers').click()
  assert result.is_hidden() and result.get_by_role('link').count()==0
  assert page.locator('input[type="radio"]:checked').count()==0
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  print(width,'PASS: teacher navigation, stale Gimel links removed, changed-radio focus retained, Aleph/Bet recomputation, reset and no overflow',flush=True)
 b.close()
server.shutdown()
