"""Actual homepage to Letter Lab cross-owner audio regression; all audio mocked."""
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
 page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 for width in (320,390,1366):
  page.set_viewport_size({'width':width,'height':850})
  page.goto(base+'/',wait_until='networkidle')
  if width<1081:page.locator('.ln-toggle').click()
  page.locator('.ln-group summary',has_text='Discover').click()
  page.locator('.ln-dropdown a',has_text='Letter & Vowel Laboratory').click()
  reader=page.locator('.ln-reader');reader.locator('summary').click()
  reader.locator('[data-section]').select_option(label='3. Try a final-form match')
  reader.locator('[data-read]').click();page.wait_for_function('requests.length===1')
  assert page.evaluate('requests[0].body.text')=='3. Try a final-form match'
  assert page.locator('body > audio.ln-audio-playback').count()==1
  expect(page.locator('#stop-speech')).to_be_disabled()
  expect(page.locator('#speech-status')).to_contain_text('Another audio tool')
  reader.locator('summary').click()
  page.get_by_role('button',name='Chet',exact=True).click()
  page.get_by_role('button',name='Patach',exact=True).click()
  assert page.locator('#vowel-shape').inner_text()=='חַ'
  assert page.evaluate('!requests[0].signal.aborted')
  # A deliberate Hear request can replace narration; old response cannot play.
  page.locator('#hear-pattern').click();page.wait_for_function('requests.length===2')
  assert page.evaluate('requests[0].signal.aborted')
  assert page.evaluate("requests[1].body.letter==='ח' && requests[1].body.vowel==='patach'")
  assert page.locator('#lab-audio audio').count()==1
  page.evaluate('requests[0].ready()');page.wait_for_timeout(100);assert page.evaluate('plays.length===0')
  page.evaluate('requests[1].ready()');page.wait_for_function('plays.length===1')
  expect(page.locator('#stop-speech')).to_be_enabled()
  # Current sound retires on letter change; new sound uses correct pattern.
  page.get_by_role('button',name='Lamed',exact=True).click()
  assert page.locator('#vowel-shape').inner_text()=='לַ'
  assert page.locator('#lab-audio audio').evaluate('e=>e.hidden')
  page.locator('#hear-pattern').click();page.wait_for_function('requests.length===3')
  assert page.evaluate("requests[2].body.letter==='ל'")
  # Page reader explicitly takes over and native controls return to body.
  reader.locator('summary').click();reader.locator('[data-read]').click();page.wait_for_function('requests.length===4')
  assert page.evaluate('requests[2].signal.aborted')
  assert page.locator('body > audio.ln-audio-playback').count()==1
  expect(page.locator('#stop-speech')).to_be_disabled()
  reader.locator('[data-stop]').click()
  assert page.evaluate('requests[3].signal.aborted')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  assert not errors,errors
  print(f'PASS {width}px: real home→Lab, unrelated quiz narration survives Chet/Patach; explicit Hear takes over, late bytes ignored, Lamed selection retires own sound; Stop/resume ownership and native controls correct; no overflow/errors',flush=True)
 b.close()
server.shutdown()
