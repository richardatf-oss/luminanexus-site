"""Synthetic local browser fixtures, not corpus or statistical validation."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import os,json
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    page=browser.new_page(has_touch=True)
    page.set_default_timeout(8000)
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base) else route.abort())
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/torah-engine.html')
    page.wait_for_function("document.querySelector('#archive-count').textContent.includes('shown')")
    page.evaluate("""async()=>{
      const api=await import('/torah-corpus-integrity.js');
      const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('luminanexus-torah-engine');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
      await new Promise((resolve,reject)=>{
        const t=db.transaction(['verses','chapters'],'readwrite');
        const source={title:'Synthetic test edition',language:'he',chapterHash:'fixture'};
        const dataset=api.corpusKey('Torah',api.MAM_VERSION);
        const text='אָבגדהוזחטיכלמנסעפצקרשת';
        t.objectStore('verses').put({id:dataset+'|Fixture|1|1',dataset,book:'Fixture',chapter:1,verse:1,ref:'Fixture 1:1',order:1,text,letters:api.normalizeWithOffsets(text).letters,source,gematria:1495});
        t.objectStore('chapters').put({id:'coverage|'+dataset,complete:false});
        t.oncomplete=resolve;t.onerror=()=>reject(t.error);
      });db.close();
    }""")
    for width in (320,390,1366):
        page.set_viewport_size(dict(width=width,height=850))
        page.reload()
        page.wait_for_function("document.querySelector('#index-status').textContent.includes('1 verses')")
        form=page.locator('#els-form')
        out=page.locator('#els-results')
        def run(phrase,direction,skip=2):
            page.locator('#els-phrase').fill(phrase)
            page.locator('#els-direction').select_option(direction)
            page.locator('#els-max-skip').fill(str(skip))
            form.get_by_role('button',name='Run experiment').click()
            page.wait_for_function("document.querySelector('#els-results').textContent.includes('hypotheses tested')")
        run('אג','backward')
        assert out.locator('article').count()==0,'Backward-only incorrectly included forward match'
        run('אג','forward')
        assert out.locator('article').count()==1
        assert 'forward' in out.locator('article').inner_text()
        assert 'positions: 1, 3' in out.locator('article').inner_text()
        run('גא','backward')
        assert out.locator('article').count()==1
        assert 'positions: 3, 1' in out.locator('article').inner_text()
        run('אג','both')
        assert '2 skip/direction hypotheses tested' in out.inner_text()
        assert out.locator('article').count()==1
        out.get_by_role('button',name='Save full ELS experiment').click()
        page.wait_for_function("document.querySelector('#archive-count').textContent.includes('1 saved')")
        with page.expect_download() as dl: page.locator('#export-archive').click()
        saved=json.loads(dl.value.path().read_text(encoding='utf-8'))['entries'][0]
        assert saved['comparisonCount']==2 and saved['result']['direction']=='both'
        assert len(saved['result']['hypotheses'])==2 and saved['scope'].startswith('te-corpus-v4::Torah::')
        page.locator('#archive-list article').get_by_role('button',name='Delete').click()
        page.wait_for_function("document.querySelector('#archive-count').textContent.includes('0 saved')")
        # Cancel via dataset change in first yield; old run must not replace new panel.
        page.evaluate("""()=>{document.querySelector('#els-max-skip').value=20;document.querySelector('#els-form').requestSubmit();document.querySelector('#scope').value='tanakh';document.querySelector('#scope').dispatchEvent(new Event('change'));}""")
        page.wait_for_function("document.querySelector('#index-status').textContent.includes('No index loaded')")
        page.wait_for_timeout(150)
        assert 'Select or build' in out.inner_text()
        assert out.locator('article').count()==0
        page.locator('#scope').select_option('torah')
        page.wait_for_function("document.querySelector('#index-status').textContent.includes('1 verses')")
        # Explicit cancel, then new experiment succeeds.
        page.evaluate("""()=>{document.querySelector('#els-max-skip').value=20;document.querySelector('#els-form').requestSubmit();document.querySelector('#els-cancel').click()}""")
        assert 'cancelled' in out.inner_text().lower()
        page.wait_for_timeout(100)
        assert 'cancelled' in out.inner_text().lower()
        run('אג','forward')
        assert out.locator('article').count()==1
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print(width,'px: direction, counts, archive, scope cancellation and restart passed')
    assert not errors,errors
    browser.close()
server.shutdown()
