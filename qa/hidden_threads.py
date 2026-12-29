"""Regression through the LuminaNexus web entry point; no live answer calls."""
import os,json
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path('dist')
records=json.loads((root/'hidden-threads/gems.json').read_text())
ids={x['id'] for x in records}
assert len(ids)==len(records)>=32
assert all(g['blocks'] and all(x in ids for x in g['related']) for g in records)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--single-process'] if os.environ.get('CHROMIUM_EXECUTABLE') else [])
    page=browser.new_page(viewport={'width':390,'height':850},has_touch=True,accept_downloads=True)
    page.set_default_timeout(8000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        if not r.request.url.startswith(base):r.abort()
        elif '/.netlify/functions/' in r.request.url:r.fulfill(status=503,json={'error':'fixture'})
        else:r.continue_()
    page.route('**/*',route)
    def wait_home():page.wait_for_function(f"document.querySelectorAll('.gem-card').length==={len(records)}")
    for width in (320,390,768,1366):
        page.set_viewport_size({'width':width,'height':850})
        page.goto(base+'/',wait_until='networkidle')
        if width<1081:page.locator('.ln-toggle').click()
        page.locator('.ln-group summary',has_text='Discover').click()
        page.locator('.ln-dropdown a',has_text='Hidden Threads of Torah').click()
        wait_home()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        page.locator('#search').fill('תודה')
        assert 'Thanksgiving for the whole earth' in page.locator('.gem-card h3').all_text_contents()
        page.locator('#clear-filters').click()
        for q,id in [('קסת הספר','29'),('מִי','30'),('מַה־הוּא','31'),('מראה','32'),('mirar','32'),('אִיּוֹב','33'),('אויב','33'),('Iyov','33'),('oyev','33'),('שֹׁפְטִים','34'),('שופטים','34'),('sufetes','34'),('סריס','35'),('BM 114789','35')]:
            page.locator('#search').fill(q)
            page.locator(f'.gem-card a[href="#gem-{id}"]').wait_for()
            page.locator('#clear-filters').click()
        page.locator('#kind-filter').select_option('Documentary')
        assert page.locator('.gem-card').count()==sum(x['kind']=='Documentary' for x in records)
        page.locator('#clear-filters').click()
        page.locator('#paths button',has_text='The Letters That Speak').click()
        assert page.locator('.gem-card').count()==sum(x['theme']=='The Letters That Speak' for x in records)
        page.locator('#clear-filters').click()
        page.locator('#paths button',has_text='Letters That Changed the Story').click()
        assert page.locator('.gem-card').count()==1
        page.locator('#clear-filters').click()
        page.locator('[data-nav=lab]').click()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        page.locator('.lab-toggle').nth(1).click()
        assert 'Qamatz gives the meaning there' in page.locator('.lab-result').inner_text()
        page.locator('#lab-options button',has_text='Vision / appearance / mirrors').click()
        for n,word in enumerate(['מַרְאָה','מַרְאֶה','מַרְאֹת']):
            page.locator('.lab-toggle').nth(n).click()
            assert page.locator('.lab-result .big').inner_text()==word
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        assert 'Genesis 46:2 and Exodus 38:8' in page.locator('.lab-result').inner_text()
        page.locator('.lab-result a').click()
        page.locator('#detail-title',has_text='The Mirrors of Prophecy').wait_for()
        assert 'phonetic and semantic coincidence' in page.locator('.reader-body').inner_text()
        page.locator('[data-nav=lab]').click()
        page.locator('#lab-options button',has_text='Job / enemy').click()
        page.locator('.lab-toggle').nth(1).click()
        assert page.locator('.lab-result .big').inner_text()=='אוֹיֵב'
        page.locator('.lab-result a').click()
        page.locator('#detail-title',has_text='When Job Became the Enemy').wait_for()
        assert page.locator('.reader-body a[href="https://www.sefaria.org/Bava_Batra.16a.8?lang=bi"]').count()==1
        page.locator('[data-nav=lab]').click()
        page.locator('#lab-options button',has_text='Fire / ash').click()
        page.locator('.lab-toggle').nth(1).click()
        assert 'Experimental revocalization' in page.locator('.lab-result').inner_text()
        page.locator('.lab-result a').click()
        page.locator('#detail-title',has_text='Fire and ash').wait_for()
        assert page.locator('#detail-title').inner_text()=='Fire and ash'
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        print(f'{width}px: list/search/path/evidence filters, word lab, detail and document fit passed.')
    # A bookmark and local reflection survive reload and appear in the notebook.
    page.locator('#article .bookmark').click()
    page.locator('#personal-note').fill('Synthetic regression reflection.')
    page.get_by_role('button',name='Save reflection').click()
    page.get_by_role('button',name='Mark as explored').click()
    page.locator('[data-nav=notebook]').click()
    page.locator('#notebook-content',has_text='Synthetic regression reflection.').wait_for()
    page.reload()
    page.locator('#notebook-content',has_text='Synthetic regression reflection.').wait_for()
    with page.expect_download() as info:page.locator('#export').click()
    downloaded=json.loads(Path(info.value.path()).read_text())
    assert downloaded['format']=='hidden-threads-notebook-v1' and '02' in downloaded['saved'] and downloaded['notes']['02']=='Synthetic regression reflection.'
    page.locator('#import').set_input_files({'name':'import.json','mimeType':'application/json','buffer':json.dumps({'format':'hidden-threads-notebook-v1','saved':['06'],'read':[],'notes':{'02':'Should not overwrite existing reflection.','06':'Imported fixture.'}}).encode()})
    page.wait_for_function("document.querySelector('#notebook-content').textContent.includes('Imported fixture.')")
    assert 'Synthetic regression reflection.' in page.locator('#notebook-content').inner_text()
    assert '1 distinct alternate reflection(s) preserved' in page.locator('#notebook-status').inner_text()
    page.get_by_text('1 alternate reflection preserved',exact=True).click()
    assert 'Should not overwrite existing reflection.' in page.locator('.alternate-reflection').inner_text()
    page.reload()
    page.locator('.alternate-reflections').wait_for()
    page.locator('.alternate-reflections summary').click()
    assert 'Should not overwrite existing reflection.' in page.locator('.alternate-reflection').inner_text()
    with page.expect_download() as info:page.locator('#export').click()
    downloaded=json.loads(Path(info.value.path()).read_text())
    assert downloaded['notes']['02']=='Synthetic regression reflection.' and downloaded['alternates']['02']==['Should not overwrite existing reflection.']
    # Malformed imported reflection rejected, and current notebook continues unchanged.
    page.locator('#import').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':json.dumps({'format':'hidden-threads-notebook-v1','saved':['99'],'read':[],'notes':{'99':'x'*4001}}).encode()})
    page.wait_for_function("document.querySelector('#notebook-status').textContent.includes('4,000 characters')")
    assert 'Synthetic regression reflection.' in page.locator('#notebook-content').inner_text()
    print('Notebook persisted, exported and imported; conflicting reflection retained, invalid merge rejected.')
    # New discovery source cards contain the exact selected text; old notes survive.
    for id in ['29','30','31','32','33','34','35']:
        page.goto(base+'/hidden-threads.html#gem-'+id)
        gem=next(x for x in records if x['id']==id)
        page.locator('#detail-title',has_text=gem['title']).wait_for()
        assert page.locator('.article-head .word').inner_text()==gem['word']
        page.get_by_text('Download a source study card',exact=True).click()
        with page.expect_download() as info: page.get_by_role('button',name='Download JSON').click()
        card=json.loads(Path(info.value.path()).read_text())
        assert card['discovery']['id']==id and card['discovery']['displayedWord']['exactDisplay']==gem['word']
        assert card['discovery']['evidenceClassification']['label']==gem['kind']
        assert 'Synthetic regression reflection.' not in json.dumps(card)
        assert page.locator('.reader-body a[target=_blank]').count()>0
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.locator('#article .bookmark').click()
    page.locator('#personal-note').fill('New mirrors fixture.')
    page.get_by_role('button',name='Save reflection').click()
    page.locator('[data-nav=notebook]').click()
    # Hash navigation is dispatched asynchronously. The previous notebook
    # remains in the DOM until the new route redraws; wait for the new note
    # to be present and visible rather than inspecting stale content.
    page.locator('#notebook-content',has_text='New mirrors fixture.').wait_for()
    assert 'Synthetic regression reflection.' in page.locator('#notebook-content').inner_text()
    assert 'New mirrors fixture.' in page.locator('#notebook-content').inner_text()
    page.reload()
    page.locator('#notebook-content',has_text='New mirrors fixture.').wait_for()
    assert 'Synthetic regression reflection.' in page.locator('#notebook-content').inner_text()
    print('New source cards, exact classification, and old/new notebook persistence passed.')
    # Open a real source-based question without submitting it.
    page.goto(base+'/hidden-threads.html#gem-27')
    page.locator('#detail-title',has_text='The two serpents').wait_for()
    page.get_by_role('link',name='Prepare a question for Chavruta').click()
    page.locator('#chavruta-question').wait_for()
    page.wait_for_function("document.querySelector('#chavruta-question').value.includes('Isaiah 27:1')")
    assert page.locator('#chavruta-mode').input_value()=='source-library'
    print('Prepared precise Chavruta question, no submission.')
    page.goto(base+'/hidden-threads.html#study')
    correct=[0,1,1,2,1,0,1,2,0,1,1,0,2]
    for i,n in enumerate(correct):
        page.locator('.quiz-option').nth(n).click()
        page.locator('.quiz-feedback',has_text='Correct.').wait_for()
        if i==0:
            page.locator('.quiz-feedback a').click()
            page.locator('[data-nav=study]').click()
            assert 'Correct.' in page.locator('.quiz-feedback').inner_text()
        page.get_by_role('button',name='Next question').click()
    assert '13 of 13' in page.locator('#quiz').inner_text()
    page.get_by_role('button',name='Practice again').click()
    assert 'Question 1 of 13' in page.locator('.quiz-progress').inner_text()
    assert not errors,errors
    print('Thirteen-question study trail, return from sources, and restart passed.')
    browser.close()
server.shutdown()
