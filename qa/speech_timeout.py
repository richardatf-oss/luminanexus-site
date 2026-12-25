"""Use a local browser clock and entirely synthetic audio responses, never a provider."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import os

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
assert Path('dist/index.html').is_file()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
mock="""(() => {
 window.requests=[]; window.played=[];
 const realFetch=window.fetch.bind(window);
 window.fetch=(url,opt)=>{
   if(!String(url).endsWith('/.netlify/functions/speech'))return realFetch(url,opt);
   const call={body:JSON.parse(opt.body),signal:opt.signal};
   window.requests.push(call);
   return new Promise(resolve=>{
     call.resolve=()=>resolve(new Response(new Blob(['test'],{type:'audio/mpeg'}),{headers:{'Content-Type':'audio/mpeg'}}));
     call.headersOnly=()=>resolve({ok:true,headers:new Headers({'Content-Type':'audio/mpeg'}),blob:()=>new Promise(done=>{call.resolveBody=()=>done(new Blob(['test'],{type:'audio/mpeg'}));})});
   });
 };
 const sources=new WeakMap();
 Object.defineProperty(HTMLMediaElement.prototype,'src',{configurable:true,get(){return sources.get(this)||''},set(value){sources.set(this,value)}});
 const remove=Element.prototype.removeAttribute;
 HTMLMediaElement.prototype.removeAttribute=function(name){if(name==='src')sources.delete(this);return remove.call(this,name)};
 HTMLMediaElement.prototype.play=function(){window.played.push(this.src);this.onplaying?.();return Promise.resolve()};
 HTMLMediaElement.prototype.pause=function(){};
 HTMLMediaElement.prototype.load=function(){};
})();"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
    for width in ([390] if os.environ.get('BASELINE') else [320,390,1366]):
        c=b.new_context(viewport={'width':width,'height':900},has_touch=width<500)
        c.add_init_script(mock)
        c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
        page=c.new_page(); page.set_default_timeout(8000)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.clock.install()
        page.goto(base+'/letter-lab.html?letter=Chet&vowel=patach')
        page.locator('#hear-pattern').click()
        page.wait_for_function('requests.length===1')
        assert page.evaluate('requests[0].body.letter')=='ח'
        page.clock.fast_forward(56000)
        if os.environ.get('BASELINE'):
            assert not page.evaluate('requests[0].signal.aborted')
            expect(page.locator('#speech-status')).to_contain_text('Preparing')
            print('BEFORE: at 56 seconds, hung audio request still preparing with no timeout.')
            c.close();continue
        expect(page.locator('#speech-status')).to_contain_text('took too long')
        assert page.evaluate('requests[0].signal.aborted')
        expect(page.locator('#stop-speech')).to_be_disabled()
        expect(page.locator('#hear-pattern')).to_be_enabled()
        # Retry the same current selection; late original data is not accepted.
        page.locator('#hear-pattern').click()
        page.wait_for_function('requests.length===2')
        page.evaluate('requests[0].resolve()')
        assert page.evaluate('played.length')==0
        page.evaluate('requests[1].resolve()')
        page.wait_for_function('played.length===1')
        expect(page.locator('#speech-status')).to_contain_text('Playing')
        page.locator('#stop-speech').click()
        # Response headers can arrive but audio data can still hang. Timeout covers both.
        page.locator('#letters [aria-label=Lamed]').click()
        page.locator('#hear-pattern').click()
        page.wait_for_function('requests.length===3')
        page.evaluate('requests[2].headersOnly()')
        page.wait_for_function('!!requests[2].resolveBody')
        page.clock.fast_forward(56000)
        expect(page.locator('#speech-status')).to_contain_text('took too long')
        assert page.evaluate('requests[2].signal.aborted')
        page.evaluate('requests[2].resolveBody()')
        assert page.evaluate('played.length')==1
        # Switching selection aborts and clears its timer. It cannot time out a newer queue.
        page.locator('#hear-pattern').click()
        page.wait_for_function('requests.length===4')
        page.clock.fast_forward(54000)
        page.locator('#letters [aria-label=Mem]').click()
        page.locator('#hear-pattern').click()
        page.wait_for_function('requests.length===5')
        assert page.evaluate('requests[3].signal.aborted')
        page.clock.fast_forward(2000)
        expect(page.locator('#speech-status')).to_contain_text('Preparing')
        assert not page.evaluate('requests[4].signal.aborted')
        page.evaluate('requests[4].resolve()')
        page.wait_for_function('played.length===2')
        page.clock.fast_forward(60000)
        expect(page.locator('#speech-status')).to_contain_text('Playing')
        page.locator('#stop-speech').click()
        # Page reader shares timeout but independent reader ownership is cleared too.
        page.goto(base+'/root-explorer.html')
        reader=page.locator('.ln-reader');reader.locator('summary').click()
        reader.locator('[data-section]').select_option(label='Writing')
        reader.locator('[data-read]').click();page.wait_for_function('requests.length===1')
        page.clock.fast_forward(56000)
        expect(reader.locator('[role=status]')).to_contain_text('took too long')
        expect(reader.locator('[data-stop]')).to_be_disabled()
        reader.locator('[data-read]').click();page.wait_for_function('requests.length===2')
        page.evaluate('requests[1].resolve()');page.wait_for_function('played.length===1')
        reader.locator('[data-stop]').click()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors,errors
        print(f'{width}px: preparation and body timeouts, explicit retry, stale completion rejection, selection isolation, reader recovery and reflow passed.')
        c.close()
    b.close()
server.shutdown()
