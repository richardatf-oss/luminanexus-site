"""Local browser regression; synthetic IndexedDB data, not a live corpus audit."""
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
    page.wait_for_function("document.querySelector('#archive-count').textContent.includes('saved')")
    page.evaluate("""async()=>{
      const api=await import('/torah-corpus-integrity.js');
      const dataset=api.corpusKey('Torah',api.MAM_VERSION);
      const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('luminanexus-torah-engine');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
      await new Promise((resolve,reject)=>{
        const t=db.transaction(['verses','chapters'],'readwrite');
        const source={title:'Synthetic test edition',language:'he',chapterHash:'fixture-chapter-hash'};
        const text='אָב־'+Array(12).fill('בֵּן').join('־')+'׃';
        [{text,gematria:627},{text:'בֵּן׃',gematria:52}].forEach((v,i)=>t.objectStore('verses').put({...v,id:dataset+'|Fixture|1|'+(i+1),dataset,book:'Fixture',chapter:1,verse:i+1,ref:'Fixture 1:'+(i+1),order:i,letters:api.normalizeWithOffsets(v.text).letters,source}));
        t.objectStore('chapters').put({id:'coverage|'+dataset,complete:false});
        t.oncomplete=resolve;t.onerror=()=>reject(t.error);
      });db.close();
    }""")
    for width in (320,390,1366):
        page.set_viewport_size(dict(width=width,height=850))
        page.reload()
        page.wait_for_function("document.querySelector('#index-status').textContent.includes('2 verses')")
        page.locator('#gematria-value').fill('52')
        page.locator('#gematria-mode').select_option('word')
        page.locator('#gematria-limit').fill('10')
        page.locator('#gematria-form button[type=submit]').click()
        cards=page.locator('#gematria-results article')
        assert cards.count()==10, cards.count()
        assert '13 exact value matches' in page.locator('#gematria-results').inner_text()
        assert 'showing first 10' in page.locator('#gematria-results').inner_text()
        assert cards.first.locator('.te-hebrew').inner_text()=='בֵּן'
        assert '[4, 8)' in cards.first.inner_text()
        page.locator('#gematria-value').fill('3')
        cards.first.get_by_role('button',name='Save gematria finding').click()
        page.wait_for_function("document.querySelector('#archive-list').textContent.includes('gematria · 52')")
        entry=page.locator('#archive-list article').filter(has_text='gematria · 52').first
        assert 'בֵּן' in entry.inner_text()
        if width==320:
            with page.expect_download() as dl:
                page.locator('#export-archive').click()
            saved=json.loads(dl.value.path().read_text(encoding='utf-8'))['entries'][0]
            assert saved['query']=='52' and saved['result']['value']==52
            assert saved['result']['verseText'][saved['result']['start']:saved['result']['end']]=='בֵּן'
            assert saved['source']['chapterHash']=='fixture-chapter-hash'
            assert saved['scope'].startswith('te-corpus-v4::Torah::')
            assert saved['corpusHash'] is None
        entry.get_by_role('button',name='Delete').click()
        page.wait_for_function("!document.querySelector('#archive-list').textContent.includes('gematria · 52')")
        field=page.locator('#text-query')
        field.fill('אָב')
        page.locator('#text-search-form button[type=submit]').click()
        assert 'Normalized consonant' in page.locator('#text-results').inner_text()
        field.fill('מֶלֶךְ')
        page.locator('#text-results article').first.get_by_role('button',name='Save text search finding').click()
        page.wait_for_function("document.querySelector('#archive-list').textContent.includes('text search · אָב')")
        page.locator('#archive-list article').filter(has_text='text search · אָב').first.get_by_role('button',name='Delete').click()
        page.wait_for_function("!document.querySelector('#archive-list').textContent.includes('text search · אָב')")
        field.fill('Fixture 1:2')
        page.locator('#text-search-form button[type=submit]').click()
        assert page.locator('#text-results article').count()==1
        assert page.locator('#text-results article').first.locator('a').inner_text()=='Fixture 1:2'
        field.fill('52')
        page.locator('#text-search-form button[type=submit]').click()
        assert '14 exact value matches' in page.locator('#text-results').inner_text()
        assert page.locator('#text-results article').count()==14
        # Whole-verse vs individual word are separate evidence units.
        assert page.locator('#text-results article').filter(has_text='whole verse').count()==1
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print(width,'px: maqaf, exact Hebrew, cap, saved query, numeric shortcut, RTL passed')
    assert not errors,errors
    browser.close()
server.shutdown()
