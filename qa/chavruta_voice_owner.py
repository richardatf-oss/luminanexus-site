"""Actual homepage Chavruta / page-reader ownership regression, all media mocked."""
from playwright.sync_api import sync_playwright,expect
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
mock="""(()=>{
 window.requests=[];window.plays=[];const real=window.fetch.bind(window);
 window.fetch=(url,opt)=>String(url).endsWith('/.netlify/functions/speech')?
   new Promise(resolve=>{requests.push({signal:opt.signal,body:JSON.parse(opt.body),ready:()=>resolve(new Response(new Blob(['fixture'],{type:'audio/mpeg'}),{headers:{'Content-Type':'audio/mpeg'}}))});}):real(url,opt);
 const sources=new WeakMap();
 Object.defineProperty(HTMLMediaElement.prototype,'src',{configurable:true,get(){return sources.get(this)||''},set(v){sources.set(this,v)}});
 const remove=Element.prototype.removeAttribute;
 HTMLMediaElement.prototype.removeAttribute=function(n){if(n==='src')sources.delete(this);return remove.call(this,n)};
 HTMLMediaElement.prototype.play=function(){plays.push(this.src);this.onplaying?.();return Promise.resolve()};
 HTMLMediaElement.prototype.pause=function(){};
 HTMLMediaElement.prototype.load=function(){};
})();"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--single-process','--disable-gpu','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':390,'height':850},has_touch=True)
 page.add_init_script(mock)
 calls=[];errors=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 def route(r):
  if r.request.url.startswith(base+'/.netlify/functions/chavruta'):
   calls.append(r.request.post_data_json)
   r.fulfill(status=200,json={'answer':f'Fixture answer {len(calls)}: Study שָׁלוֹם.'})
  elif r.request.url.startswith(base):r.continue_()
  else:r.abort()
 page.route('**/*',route)
 for width in (320,390,1366):
  calls.clear();page.set_viewport_size({'width':width,'height':850})
  page.goto(base+f'/?voice-owner={width}#chavruta',wait_until='networkidle')
  field=page.locator('#chavruta-question')
  submit=page.locator('#chavruta form button[type=submit]')
  def ask(q,n):
   field.fill(q);field.press('Escape');submit.click()
   expect(page.get_by_role('log',name='Chavruta study conversation')).to_contain_text(f'Fixture answer {n}:')
  ask('First question',1)
  reader=page.locator('.ln-reader');reader.locator('summary').click()
  reader.locator('[data-read]').click();page.wait_for_function('requests.length===1')
  stop=page.get_by_role('button',name='Stop voice',exact=True)
  expect(stop).to_be_disabled()
  expect(page.get_by_role('log')).to_contain_text('Another audio tool is playing.')
  reader.locator('summary').click()
  ask('Another question',2)
  assert page.evaluate('!requests[0].signal.aborted && requests.length===1')
  panel=page.locator('.chavruta-voice-panel');panel.locator('summary').click()
  panel.get_by_role('checkbox').check()
  ask('With auto-read enabled',3)
  assert page.evaluate('!requests[0].signal.aborted && requests.length===1')
  expect(stop).to_be_disabled()
  panel.get_by_role('checkbox').uncheck()
  assert page.evaluate('!requests[0].signal.aborted')
  # Explicit Hear is a conscious takeover of the single shared player.
  page.get_by_role('button',name='Hear latest response').click()
  page.wait_for_function('requests.length===2 && requests[0].signal.aborted')
  expect(stop).to_be_enabled()
  page.evaluate('requests[0].ready()');page.wait_for_timeout(100)
  assert page.evaluate('plays.length===0')
  page.evaluate('requests[1].ready()');page.wait_for_function('plays.length===1')
  expect(page.get_by_role('log')).to_contain_text('Playing AI voice.')
  stop.click();expect(stop).to_be_disabled()
  expect(page.get_by_role('log')).to_contain_text('Stopped.')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  assert not errors,errors
  print(f'PASS {width}px: other reader preserved during follow-up and auto-read; owner-specific stop; explicit Hear cancels old reader; late audio ignored; no overflow/errors',flush=True)
 b.close()
server.shutdown()
