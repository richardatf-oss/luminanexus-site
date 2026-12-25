"""Synthetic local browser exercise for dictionary and corpus evidence."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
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
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    for width in (320,390,1366):
        p=b.new_page(viewport={'width':width,'height':850},has_touch=width<500)
        p.set_default_timeout(8000)
        pending=[]; errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.route('**/*',lambda r: r.continue_() if r.request.url.startswith(base) else pending.append(r) if '/api/words/' in r.request.url else r.abort())
        p.goto(base+'/torah-engine.html')
        p.wait_for_function("document.querySelector('#archive-count').textContent.includes('saved')")
        p.evaluate("""async()=>{
          const api=await import('/torah-corpus-integrity.js');
          const dataset=api.corpusKey('Torah',api.MAM_VERSION);
          const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('luminanexus-torah-engine');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
          await new Promise((resolve,reject)=>{
            const t=db.transaction(['verses','chapters'],'readwrite'),text='אָב־בֵּן־בֵּן׃';
            t.objectStore('verses').put({id:dataset+'|Fixture|1|1',dataset,book:'Fixture',chapter:1,verse:1,ref:'Fixture 1:1',order:0,text,letters:api.normalizeWithOffsets(text).letters,source:{title:'Synthetic test edition',language:'he',chapterHash:'fixture'}});
            t.objectStore('chapters').put({id:'coverage|'+dataset,complete:false});
            t.oncomplete=resolve;t.onerror=()=>reject(t.error);
          });db.close();
        }""")
        p.reload()
        p.wait_for_function("document.querySelector('#index-status').textContent.includes('1 verses')")
        def analyze(word):
            p.locator('#root-word').fill(word)
            p.locator('#root-form button[type=submit]').click()
            p.wait_for_timeout(100)
        def reply(route,label):
            route.fulfill(json=[{'headword':label,'parent_lexicon':'Synthetic dictionary','content':{'definition':label}}],headers={'access-control-allow-origin':'*'})
        analyze('אָב');analyze('בֵּן')
        assert len(pending)==2,len(pending)
        reply(pending[1],'NEW')
        p.wait_for_function("document.querySelector('#root-results').textContent.includes('NEW')")
        try:reply(pending[0],'OLD')
        except Exception: pass # cancellation may already close this route
        p.wait_for_timeout(100)
        result=p.locator('#root-results').inner_text()
        assert 'OLD' not in result and 'NEW' in result,result
        assert '2 normalized whole-word atom matches' in result,result
        assert p.locator('#root-results article').filter(has_text='corpus spelling match').count()==2
        p.locator('#root-word').fill('ספר')
        p.locator('#root-results').get_by_role('button',name='Save root analysis').click()
        p.wait_for_function("document.querySelector('#archive-list').textContent.includes('root · בֵּן')")
        with p.expect_download() as dl:p.locator('#export-archive').click()
        saved=json.loads(dl.value.path().read_text(encoding='utf-8'))['entries'][0]
        assert saved['query']=='בֵּן' and saved['scope'].startswith('te-corpus-v4::Torah::')
        assert saved['result']['matches'][0]['headword']=='NEW' and saved['result']['corpusMatches']==2
        for atom in saved['result']['corpusEvidence']:
            assert atom['verseText'][atom['start']:atom['end']]=='בֵּן'
        analyze('אב־בן')
        assert 'Enter one Hebrew word' in p.locator('#root-results').inner_text()
        assert len(pending)==2
        analyze('בן')
        assert len(pending)==3
        p.locator('#scope').select_option('tanakh')
        p.wait_for_timeout(200)
        try:reply(pending[2],'WRONG SCOPE')
        except Exception:pass
        p.wait_for_timeout(100)
        assert 'WRONG SCOPE' not in p.locator('#root-results').inner_text()
        analyze('מֶלֶךְ')
        assert len(pending)==4
        pending[3].fulfill(json={'unexpected':True},headers={'access-control-allow-origin':'*'})
        p.wait_for_function("document.querySelector('#root-results').textContent.includes('Unexpected dictionary response')")
        assert p.locator('#root-results').get_by_role('button',name='Save root analysis').count()==0
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors,errors
        p.close()
        print(width,'px: stale response, scope switch, maqaf, exact archive, invalid query/response and reflow passed')
    b.close()
server.shutdown()
