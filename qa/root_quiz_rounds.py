"""Root Explorer practice regression using actual built site and curated data."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from pathlib import Path
import os,json,unicodedata
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
assert Path('dist/index.html').exists()
raw=Path('public/root-explorer-data.js').read_text()
families=json.loads(raw.split('export const families = ',1)[1].strip().removesuffix(';'))
root_by_word={unicodedata.normalize('NFC',w[0]):f['root'] for f in families for w in f['words']}
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--single-process','--disable-gpu','--disable-vulkan','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page=b.new_page(has_touch=True)
    page.set_default_timeout(15000)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    for width in (320,390,1366):
        page.set_viewport_size({'width':width,'height':850})
        page.goto(base)
        page.get_by_role('link',name='Open Root Study').click()
        progress=page.locator('#quiz-progress')
        score=page.locator('#quiz-score')
        feedback=page.locator('#quiz-feedback')
        word=page.locator('#quiz-word')
        next_btn=page.locator('#quiz-next')
        review=page.locator('#quiz-review')
        another=page.locator('#quiz-next-round')
        def choose_correct():
            root=root_by_word[unicodedata.normalize('NFC',word.inner_text())]
            page.locator(f'#quiz-answers button[data-root="{root}"]').click()
            assert 'Correct!' in feedback.inner_text()
            assert page.evaluate("document.activeElement.id==='quiz-next'")
        page.wait_for_function("document.querySelector('#quiz-progress').textContent.includes('Round 1 of 15 · Word 1 of 10')")
        assert page.locator('#quiz-answers button[lang="he"][dir="rtl"]').count()==3
        first=word.inner_text()
        first_root=root_by_word[unicodedata.normalize('NFC',first)]
        page.locator(f'#quiz-answers button:not([data-root="{first_root}"])').first.click()
        assert 'Not quite' in feedback.inner_text() and '0 of 10 solved' in score.inner_text()
        choose_correct()
        assert next_btn.inner_text()=='Next word'
        next_btn.press('Enter')
        assert page.evaluate("document.activeElement.id==='quiz-word'")
        second=word.inner_text()
        assert root_by_word[unicodedata.normalize('NFC',second)]!=first_root
        assert next_btn.inner_text()=='Skip word'
        next_btn.click()
        assert '1 of 10 solved · 2 completed · 1 skipped' in score.inner_text()
        for i in range(8):
            choose_correct()
            next_btn.click()
        assert 'Complete' in progress.inner_text()
        assert '9 of 10 solved · 10 completed · 1 skipped' in score.inner_text()
        assert next_btn.is_hidden() and page.locator('#quiz-answers').is_hidden()
        assert review.inner_text()=='Review 2 missed or skipped words'
        review.press('Enter')
        assert 'Review missed words · Round 1 of 15 · Word 1 of 2' in progress.inner_text()
        assert word.inner_text()==first
        choose_correct(); next_btn.click()
        assert word.inner_text()==second
        choose_correct(); next_btn.click()
        assert '2 of 2 solved · 2 completed · 0 skipped' in score.inner_text()
        assert review.is_hidden() and another.is_visible()
        another.click()
        assert 'Round 2 of 15 · Word 1 of 10' in progress.inner_text()
        assert '0 of 10 solved' in score.inner_text()
        # Verify finite final round and all remaining 135 actual rendered words once.
        # Programmatic click is the real page handler, only to speed through the long local regression.
        after=[]
        for r in range(2,16):
            size=5 if r==15 else 10
            for i in range(size):
                after.append(unicodedata.normalize('NFC',word.inner_text()))
                assert f'Round {r} of 15 · Word {i+1} of {size}' in progress.inner_text()
                next_btn.evaluate('(button)=>button.click()')
            assert 'Complete' in progress.inner_text()
            assert f'0 of {size} solved · {size} completed · {size} skipped' in score.inner_text()
            if r<15:another.evaluate('(button)=>button.click()')
        assert len(after)==135 and len(set(after))==135
        assert another.inner_text()=='Start again from round 1'
        assert next_btn.is_hidden()
        another.click()
        assert word.inner_text()==first and '0 of 10 solved' in score.inner_text()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors,errors
        print(f'{width}px: home→Root Explorer; mixed families, wrong/retry, keyboard, skip, 9/10 distinct score, two missed review, explicit next, all remaining 135 unique, final five stops, restart resets, no overflow/errors',flush=True)
    b.close()
server.shutdown()
