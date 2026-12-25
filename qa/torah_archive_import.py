"""Synthetic local archive backup import regression; no actual user records."""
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
row=dict(id='fixture-1',created='2026-12-24T00:00:00.000Z',type='text search',query='אָב',scope='fixture',method='Test fixture',result=dict(ref='Genesis 1:1',text='אָב',spans=[]),source=dict(title='Synthetic test edition'))
changed={**row,'query':'בֵּן','result':dict(ref='Genesis 1:1',text='בֵּן',spans=[])}
invalid={**row,'id':'fixture-invalid','created':123}
def upload(page,rows,format='lumina-torah-engine-archive-v1'):
    data=json.dumps(dict(format=format,entries=rows),ensure_ascii=False).encode()
    page.locator('#import-archive').set_input_files(dict(name='fixture.json',mimeType='application/json',buffer=data))
def count(page,n):
    page.wait_for_function(f"document.querySelector('#archive-count').textContent.includes('{n} saved')")
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    for width in (320,390,1366):
        page=browser.new_page(viewport=dict(width=width,height=850),has_touch=True)
        page.set_default_timeout(8000)
        page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base) else route.abort())
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(base+'/torah-engine.html')
        page.wait_for_function("document.querySelector('#archive-count').textContent.includes('0 shown')")
        upload(page,[row]);count(page,1)
        assert 'אָב' in page.locator('#archive-list').inner_text()
        upload(page,[changed])
        # Old importer overwrites the original by ID.
        page.wait_for_function("document.querySelector('#archive-list').textContent.includes('בֵּן')")
        assert 'אָב' in page.locator('#archive-list').inner_text(), 'original archive record was overwritten'
        count(page,2)
        assert 'Imported backup · not independently verified' in page.locator('#archive-list').inner_text()
        assert '1 conflict copy' in page.locator('#archive-import-status').inner_text()
        upload(page,[row,changed])
        page.wait_for_function("document.querySelector('#archive-import-status').textContent.includes('2 already present')")
        count(page,2)
        # Reject the whole batch: a valid preceding row cannot be partially written.
        upload(page,[{**row,'id':'fixture-new'},invalid])
        page.wait_for_function("document.querySelector('#archive-import-status').textContent.includes('No entries changed')")
        count(page,2)
        upload(page,[{**row,'id':'fixture-new'}],format='unknown')
        page.wait_for_function("document.querySelector('#archive-import-status').textContent.includes('Unsupported archive format')")
        count(page,2)
        with page.expect_download() as dl: page.locator('#export-archive').click()
        exported=json.loads(dl.value.path().read_text(encoding='utf-8'))['entries']
        assert set(x['query'] for x in exported)=={'בֵּן','אָב'}
        assert len({x['id'] for x in exported})==2
        assert all(x['archiveImport']['originId']=='fixture-1' for x in exported)
        page.reload();count(page,2)
        upload(page,exported)
        page.wait_for_function("document.querySelector('#archive-import-status').textContent.includes('2 already present')")
        count(page,2)
        if width==320:
            # A legacy malformed row written by the old importer remains
            # exportable and does not block initialization or valid records.
            page.evaluate('''async()=>{const db=await new Promise(resolve=>{const r=indexedDB.open('luminanexus-torah-engine');r.onsuccess=()=>resolve(r.result)});await new Promise(resolve=>{const t=db.transaction('archive','readwrite');t.objectStore('archive').put({id:'legacy',type:'text search',created:42,result:{ref:123}});t.oncomplete=resolve});db.close()}''')
            page.reload();count(page,3)
            assert 'Unrecognized legacy archive record' in page.locator('#archive-list').inner_text()
            with page.expect_download() as dl: page.locator('#export-archive').click()
            legacy=json.loads(dl.value.path().read_text(encoding='utf-8'))['entries']
            assert any(x['id']=='legacy' and x['created']==42 for x in legacy)
            page.get_by_role('button',name='Delete legacy record').click();count(page,2)
            # Native keyboard-focusable import button opens the file chooser.
            page.locator('#choose-archive-import').focus()
            with page.expect_file_chooser() as chooser: page.keyboard.press('Enter')
            assert chooser.value.element.get_attribute('id')=='import-archive'
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors,errors
        print(width,'px: conflict copy, dedupe, atomic rejection, export and reload passed')
        page.close()
    browser.close()
server.shutdown()
