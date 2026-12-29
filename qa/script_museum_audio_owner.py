"""Real Chromium Museum audio ownership; delayed fixture transport, no live AI voice."""
from playwright.sync_api import sync_playwright, expect
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from pathlib import Path
import os

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

assert Path('dist/script-museum.html').is_file()
server = ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
mock = """(()=>{
 window.requests=[];window.plays=[];const real=window.fetch.bind(window);
 window.fetch=(url,opt)=>String(url).endsWith('/.netlify/functions/speech')?
   new Promise(resolve=>{requests.push({signal:opt.signal,body:JSON.parse(opt.body),ready:()=>resolve(new Response(new Blob(['fixture'],{type:'audio/mpeg'}),{headers:{'Content-Type':'audio/mpeg'}}))});}):real(url,opt);
 const sources=new WeakMap();
 Object.defineProperty(HTMLMediaElement.prototype,'src',{configurable:true,get(){return sources.get(this)||''},set(v){sources.set(this,v)}});
 const remove=Element.prototype.removeAttribute;
 HTMLMediaElement.prototype.removeAttribute=function(n){if(n==='src')sources.delete(this);return remove.call(this,n)};
 HTMLMediaElement.prototype.play=function(){plays.push(this.src);this.onplaying?.();return Promise.resolve()};
 HTMLMediaElement.prototype.pause=function(){};HTMLMediaElement.prototype.load=function(){};
})();"""
baseline = os.environ.get('MUSEUM_BASELINE') == '1'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE','/tmp/chromium'),args=['--no-sandbox','--single-process','--disable-gpu','--disable-dev-shm-usage'])
    page=b.new_page(viewport={'width':390,'height':850},has_touch=True)
    page.add_init_script(mock)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    for width in (320,390,1366):
        page.set_viewport_size({'width':width,'height':850})
        page.goto(base+'/script-museum.html',wait_until='networkidle')
        # Narrate a stable section independent of the comparison and word desk.
        reader=page.locator('.ln-reader');reader.locator('summary').click()
        reader.locator('[data-section]').select_option(label='More writing traditions')
        reader.locator('[data-read]').click();page.wait_for_function('requests.length===1')
        reader.locator('summary').click()
        both_stops_enabled=page.locator('#stop-letter').is_enabled() and page.locator('#stop-word').is_enabled()
        page.get_by_role('button',name='Bet',exact=True).click()
        aborted=page.evaluate('requests[0].signal.aborted')
        if baseline:
            assert both_stops_enabled and aborted
            print(f'BASELINE {width}px: both Museum Stop controls falsely enabled; selecting Bet aborts unrelated narration',flush=True)
            continue
        assert not both_stops_enabled and not aborted
        expect(page.locator('#stop-letter')).to_be_disabled()
        expect(page.locator('#stop-word')).to_be_disabled()
        page.locator('#museum-word').select_option('peace')
        page.locator('#show-vowels').uncheck()
        page.get_by_role('button',name='Inspect Final Mem').click()
        assert page.evaluate('!requests[0].signal.aborted')
        assert page.locator('#modern').inner_text()=='ם'
        # Word playback explicitly replaces the previous reader. Late reader bytes cannot play.
        page.locator('#hear-word').click();page.wait_for_function('requests.length===2')
        assert page.evaluate('requests[0].signal.aborted && requests[1].body.kind==="text"')
        assert page.evaluate('requests[1].body.text.normalize("NFD")==="שָׁלוֹם".normalize("NFD")')
        expect(page.locator('#stop-word')).to_be_enabled()
        expect(page.locator('#stop-letter')).to_be_disabled()
        page.get_by_role('button',name='Chet',exact=True).click()
        assert page.evaluate('!requests[1].signal.aborted')
        page.evaluate('requests[0].ready()');page.wait_for_timeout(80)
        assert page.evaluate('plays.length===0')
        # Explicit new letter replaces word; subsequent word selection must not cancel it.
        page.locator('#hear-letter').click();page.wait_for_function('requests.length===3')
        assert page.evaluate('requests[1].signal.aborted && requests[2].body.text.normalize("NFD")==="חֵית".normalize("NFD")')
        expect(page.locator('#stop-word')).to_be_disabled()
        expect(page.locator('#stop-letter')).to_be_enabled()
        page.locator('#museum-word').select_option('king')
        assert page.evaluate('!requests[2].signal.aborted')
        page.evaluate('requests[1].ready()');page.wait_for_timeout(80)
        assert page.evaluate('plays.length===0')
        page.evaluate('requests[2].ready()');page.wait_for_function('plays.length===1')
        expect(page.locator('#letter-voice-status')).to_contain_text('Playing')
        assert page.locator('#word-voice-status').inner_text()==''
        page.locator('#stop-letter').click()
        expect(page.locator('#letter-voice-status')).to_contain_text('Stopped')
        assert page.locator('body > audio.ln-audio-playback').evaluate('el=>el.hidden')
        # Changing the very word whose pronunciation is pending cancels its own audio.
        page.locator('#hear-word').click();page.wait_for_function('requests.length===4')
        page.locator('#museum-word').select_option('light')
        assert page.evaluate('requests[3].signal.aborted')
        page.evaluate('requests[3].ready()');page.wait_for_timeout(80)
        assert page.evaluate('plays.length===1')
        # Changing the inspected letter cancels its own pending pronunciation too.
        page.locator('#hear-letter').click() # Chet cached, can play immediately
        page.wait_for_function('plays.length===2')
        page.get_by_role('button',name='Lamed',exact=True).click()
        expect(page.locator('#stop-letter')).to_be_disabled()
        assert page.locator('body > audio.ln-audio-playback').evaluate('el=>el.hidden')
        # The reader can explicitly replace Museum playback as well.
        page.locator('#hear-word').click();page.wait_for_function('requests.length===5')
        reader.locator('summary').click();reader.locator('[data-read]').click()
        page.wait_for_function('requests.length===6')
        assert page.evaluate('requests[4].signal.aborted')
        expect(page.locator('#stop-word')).to_be_disabled()
        expect(page.locator('#stop-letter')).to_be_disabled()
        reader.locator('[data-stop]').click()
        assert page.evaluate('requests[5].signal.aborted')
        page.evaluate('requests[4].ready()');page.wait_for_timeout(80)
        assert page.evaluate('plays.length===2')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert not errors,errors
        print(f'PASS {width}px: independent reading survives inspection, owner-specific controls, explicit replacement, late bytes ignored, same-context changes retire own playback',flush=True)
    b.close()
server.shutdown()
