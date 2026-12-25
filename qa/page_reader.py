"""Local browser checks for context-safe page narration; all audio is mocked."""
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
 window.played=[]; window.requests=[]; window.ended=[];
 const realFetch=window.fetch.bind(window);
 window.fetch=(url,opt)=>{
  if(!String(url).endsWith('/.netlify/functions/speech'))return realFetch(url,opt);
  const call={body:JSON.parse(opt.body),signal:opt.signal};
  window.requests.push(call);
  return new Promise(resolve=>{call.resolve=()=>resolve(new Response(new Blob(['test'],{type:'audio/mpeg'}),{headers:{'Content-Type':'audio/mpeg'}}));});
 };
 HTMLMediaElement.prototype.play=function(){if(window.blockNextPlay){window.blockNextPlay=false;return Promise.reject(Object.assign(new Error('Blocked'),{name:'NotAllowedError'}));}window.played.push(this.src);window.ended.push(this.onended);this.onplaying?.();return Promise.resolve()};
 HTMLMediaElement.prototype.pause=function(){};
 HTMLMediaElement.prototype.load=function(){};
 const sources=new WeakMap();
 Object.defineProperty(HTMLMediaElement.prototype,'src',{configurable:true,get(){return sources.get(this)||''},set(value){sources.set(this,value)}});
 const remove=Element.prototype.removeAttribute;
 HTMLMediaElement.prototype.removeAttribute=function(name){if(name==='src')sources.delete(this);return remove.call(this,name)};
})();"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
    for width in ([390] if os.environ.get('BASELINE') else [320,390,1366]):
        ctx=b.new_context(viewport={'width':width,'height':900},has_touch=width<500)
        ctx.add_init_script(mock)
        ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
        page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(base+'/root-explorer.html')
        reader=page.locator('.ln-reader');reader.locator('summary').click()
        select=reader.locator('[data-section]')
        select.select_option(label='Writing')
        reader.locator('[data-read]').click()
        page.wait_for_function('requests.length===1')
        assert page.evaluate('requests[0].body.text')=='Writing'
        page.locator('#root-choices button').nth(1).click()
        if os.environ.get('BASELINE'):
            page.evaluate('requests[0].resolve()')
            page.wait_for_function('played.length===1')
            print('BEFORE: after switching root families, obsolete Writing speech still plays.')
            ctx.close();continue
        page.wait_for_function('requests[0].signal.aborted')
        page.evaluate('requests[0].resolve()')
        page.wait_for_timeout(100)
        assert page.evaluate('played.length')==0
        if not reader.evaluate('e=>e.open'):reader.locator('summary').click()
        expect(reader.locator('[role=status]')).to_contain_text('Reading changed')
        new_label=page.locator('#root-theme').inner_text()
        select.select_option(label=new_label)
        reader.locator('[data-read]').click()
        page.wait_for_function('requests.length===2')
        assert page.evaluate('requests[1].body.text')==new_label
        page.evaluate('window.blockNextPlay=true;requests[1].resolve()')
        expect(reader.locator('[data-resume]')).to_be_visible()
        reader.locator('[data-resume]').click()
        page.wait_for_function('played.length===1')
        # Unrelated status changes outside the selected reading do not cancel it.
        page.evaluate("document.querySelector('#root-count').textContent='Test live status'")
        expect(reader.locator('[data-stop]')).to_be_enabled()
        # Change section while a clip plays, then invoke its retired callback.
        select.select_option(label='What is a root?')
        expect(reader.locator('[role=status]')).to_contain_text('Reading changed')
        page.evaluate('ended[0]?.()')
        page.wait_for_timeout(100)
        assert page.evaluate('requests.length')==2
        reader.locator('[data-read]').click()
        page.wait_for_function('requests.length===3')
        page.evaluate('requests[2].resolve()')
        page.wait_for_function('played.length===2')
        reader.locator('[data-stop]').click()
        expect(reader.locator('[role=status]')).to_contain_text('Stopped.')
        # Anchor navigation changes lesson even though every lesson remains in DOM.
        page.goto(base+'/aleph-track.html#lesson-1')
        reader.locator('summary').click()
        reader.locator('[data-read]').click()
        page.wait_for_function('requests.length===1')
        page.evaluate("location.hash='#lesson-2'")
        page.wait_for_function('requests[0].signal.aborted')
        page.evaluate('requests[0].resolve()')
        page.wait_for_timeout(100)
        assert page.evaluate('played.length')==0
        # Switching to an independent lab pronunciation must relinquish page-reader ownership.
        page.goto(base+'/letter-lab.html')
        reader.locator('summary').click()
        reader.locator('[data-read]').click()
        page.wait_for_function('requests.length===1')
        page.locator('#hear-pattern').click()
        page.wait_for_function('requests.length===2')
        assert page.evaluate('requests[0].signal.aborted')
        assert page.evaluate('requests[1].body.kind')=='pattern'
        if not reader.evaluate('e=>e.open'):reader.locator('summary').click()
        expect(reader.locator('[data-stop]')).to_be_disabled()
        expect(reader.locator('[role=status]')).to_contain_text('Another audio tool')
        select.select_option(index=1)
        assert not page.evaluate('requests[1].signal.aborted')
        page.evaluate('requests[1].resolve()')
        page.wait_for_function('played.length===1')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        # Use the actual page reader with synthetic teaching content. Check the
        # exact text sent to the existing speech endpoint, not mock visibility.
        page.goto(base+'/root-explorer.html')
        page.evaluate("""() => {
          const section=document.createElement('section');
          section.innerHTML='<h2>Speech boundary fixture</h2><p>Read <span aria-hidden="true">DECORATIVE</span><span>the </span><span inert>INACTIVE</span><span style="display:none">CSS HIDDEN</span><span>pointed word <b>מִ</b></span><span data-speech-ignore>INTERNAL</span><br>now.</p><p id="long-hebrew"></p>';
          section.querySelector('#long-hebrew').textContent='א'.repeat(449)+'שָׁ👩‍🔬';
          document.querySelector('main').append(section);
        }""")
        reader.locator('summary').click()
        select.select_option(label='Speech boundary fixture')
        reader.locator('[data-read]').click()
        page.wait_for_function('requests.length===1')
        assert page.evaluate('requests[0].body.text')=='Speech boundary fixture'
        page.evaluate('requests[0].resolve()')
        page.wait_for_function('played.length===1')
        page.evaluate('ended[0]()')
        page.wait_for_function('requests.length===2')
        assert page.evaluate('requests[1].body.text')=='Read the pointed word מִ now.'
        # Changing ignored inline content must not cancel a visible reading.
        page.evaluate("document.querySelector('section:has(#long-hebrew) [aria-hidden]').textContent='CHANGED DECORATION'")
        assert not page.evaluate('requests[1].signal.aborted')
        page.evaluate('requests[1].resolve()')
        page.wait_for_function('played.length===2')
        page.evaluate('ended[1]()')
        page.wait_for_function('requests.length===3')
        assert page.evaluate('requests[2].body.text')=='א'*449
        page.evaluate('requests[2].resolve()')
        page.wait_for_function('played.length===3')
        page.evaluate('ended[2]()')
        page.wait_for_function('requests.length===4')
        assert page.evaluate('requests[3].body.text')=='שָׁ👩‍🔬'
        # A visible span changing to hidden must cancel the still-pending audio.
        page.evaluate("document.querySelector('section:has(#long-hebrew) b').setAttribute('aria-hidden','true')")
        page.wait_for_function('requests[3].signal.aborted')
        page.evaluate('requests[3].resolve()')
        page.wait_for_timeout(100)
        assert page.evaluate('played.length')==3
        assert not errors,errors
        print(f'{width}px root changes, explicit selection, blocked autoplay resume, stale callbacks, lesson navigation, independent pronunciation, hidden inline text, intact Hebrew speech chunks and reflow passed.')
        ctx.close()
    b.close()
server.shutdown()
