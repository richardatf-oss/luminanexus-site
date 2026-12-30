"""Browser QA of the mounted mnemonic teaching foundation, all tracks and actual user entrypoints."""
import json,os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'));Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
tracks={t:json.loads(Path(f'docs/curriculum/{t}-track.json').read_text())['lessons'] for t in ('aleph','bet','gimel')}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROMIUM_EXECUTABLE'],args=['--no-sandbox','--single-process','--disable-gpu','--disable-vulkan','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(has_touch=True);page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort());errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 for width in (320,390,1366):
  page.set_viewport_size({'width':width,'height':900});page.goto(base+'/')
  if width<1081:page.locator('.ln-toggle').click()
  group=page.locator('.ln-group').filter(has=page.locator('summary',has_text='Learn Hebrew'));group.locator('summary').click();group.get_by_role('link',name='Letters & vowel foundations').click();page.wait_for_load_state('load')
  assert page.locator('.mnemonic-card').count()==13
  assert page.get_by_role('heading',name='Three ways to learn the vowels · 30 minutes').is_visible()
  assert 'AY as in brake' in page.locator('.mnemonic-card').filter(has=page.get_by_role('heading',name='ay vowel (the brake)',exact=True)).inner_text()
  assert 'OOO' in page.locator('.mnemonic-card').filter(has=page.get_by_role('heading',name='ooo vowel (the ball)',exact=True)).inner_text()
  assert not page.locator('details').filter(has_text='Teacher and advanced reference').evaluate('e=>e.open')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  if width==390:page.locator('#vowels-title').scroll_into_view_if_needed();page.screenshot(path='../curriculum-foundation-mobile.png')
  for track,anchor in [('aleph',37),('bet',5),('gimel',35)]:
   page.goto(base+'/'+track+'-track.html#lesson-'+str(anchor));button=page.locator('.journey-foundation-complete');
   if button.is_visible():button.click()
   page.locator('#lesson-'+str(anchor)).wait_for(state='visible')
   for l in tracks[track]:
    lesson=page.locator('#lesson-'+str(l['id']));assert lesson.count()==1,(track,l['id'])
    assert lesson.locator('.vowel-recall').count()==(1 if l['vowel_recall'] else 0),(track,l['id'])
   target=page.locator('#lesson-'+str(anchor));assert 'Vowel warm-up' in target.inner_text()
   if track in ('aleph','bet'):assert 'ay vowel (the brake)' in target.inner_text()
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(width,track)
   assert target.locator('.vowel-recall a:visible').count()>=1
  page.goto(base+'/letter-lab.html?letter=Chet&vowel=patach');assert 'ahh vowel (the stick)' in page.locator('#vowel-description').inner_text();assert page.locator('#vowel-shape').inner_text()=='חַ';assert page.locator('#vowels [data-vowel-id=patach]').inner_text()=='ahh vowel (the stick)';page.locator('#lab-formal-names').check();assert 'Patach' in page.locator('#vowels [data-vowel-id=patach]').inner_text();page.locator('#lab-formal-names').uncheck();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  page.goto(base+'/hebrew-challenges.html');page.locator('#challenge-start').click();assert page.locator('#challenge-prompt').inner_text()=='Find Aleph with the ahh vowel (the stick has a handle).';assert 'doctor' not in page.locator('#challenge-prompt').inner_text()
  print(f'{width}px PASS home→foundation, all 13 original mnemonic cards, all 112 lessons/94 recall panels, visible Aleph37 Bet5 Gimel35, guided lab and scored challenge no positional giveaway, no overflow',flush=True)
 assert not errors,errors
 b.close()
server.shutdown()
