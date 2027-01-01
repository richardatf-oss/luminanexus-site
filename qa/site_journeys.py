"""Private/CI regression test through the actual built site, no live API calls."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import os,json

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

root=Path('dist')
assert (root/'index.html').is_file()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'

with sync_playwright() as engine:
    browser=engine.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    page=browser.new_page(viewport={'width':390,'height':850},has_touch=True)
    page.set_default_timeout(8000)
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    def route(r):
        if not r.request.url.startswith(base): r.abort()
        elif '/.netlify/functions/' in r.request.url: r.fulfill(status=503,json={'error':'Controlled offline fixture'})
        else: r.continue_()
    page.route('**/*',route)
    def goto(path):
        response=page.goto(base+path)
        assert response is None or response.ok, path
        page.locator('h1').first.wait_for(state='visible')
    # Menu is grouped and usable by touch and keyboard; all tools are reachable.
    for width in (320,390,1080,1081,1366):
        page.set_viewport_size({'width':width,'height':850})
        goto('/')
        toggle=page.locator('.ln-toggle')
        if toggle.is_visible(): toggle.click()
        discover=page.locator('.ln-group summary',has_text='Discover')
        discover.click()
        assert page.get_by_role('link',name='Hebrew Root Explorer',exact=True).first.is_visible()
        page.keyboard.press('Escape')
        assert not discover.locator('..').evaluate('(e)=>e.open')
        if toggle.is_visible():
            page.keyboard.press('Escape')
            assert toggle.get_attribute('aria-expanded')=='false'
            toggle.click()
        discover.click()
        page.get_by_role('link',name='Torah Engine',exact=True).first.click()
        page.locator('#gate-heatmap button').first.wait_for()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        assert page.locator('#gate-heatmap button').count()==484
        page.locator('#gate-heatmap button').first.click()
        assert page.get_by_role('button',name='Save gate counts').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
    print('Navigation and 484-cell Torah Engine at five widths passed.')
    # Last four lessons of every track should keep exact saved place and resume.
    page.set_viewport_size({'width':390,'height':850})
    for track,last in [('Aleph',40),('Bet',36),('Gimel',36)]:
        for lesson in range(last-3,last+1):
            path=f'/{track.lower()}-track.html#lesson-{lesson}'
            goto(path)
            # A lesson behind the prerequisite gate has not been opened yet.
            # Study the foundation through the real control before checking bookmarks.
            if page.locator(".journey-foundation-complete").is_visible():
                page.locator(".journey-foundation-complete").click()
            assert page.locator(f"#lesson-{lesson}").is_visible()
            page.wait_for_function(f"JSON.parse(localStorage.getItem('luminanexus-learning-place-v1')||'{{}}').lesson==={lesson} && JSON.parse(localStorage.getItem('luminanexus-learning-place-v1')||'{{}}').track==='{track}'")
            goto('/')
            link=page.get_by_role('link',name='Continue learning',exact=True)
            assert link.get_attribute('href')==path
            assert link.is_visible()
            assert link.bounding_box()['y']<300
            link.click()
            assert page.url.endswith(path)
    print('12 late-lesson resume journeys passed.')
    # Exercise real runtime, wrong stone, reversed word, reload, undo and replay.
    goto('/bridge-of-letters.html')
    page.locator('[data-action=start]').click()
    page.locator('[data-action=chooseStone][data-id=ayin]').click()
    for item in ('aleph','cholam','resh'):
        page.locator(f'[data-action=chooseStone][data-id={item}]').click()
    slots=page.locator('.word-slot').evaluate_all('(slots)=>slots.map(s=>({x:s.offsetLeft,y:s.offsetTop}))')
    assert len({s['y'] for s in slots})==1 and slots[0]['x']>slots[1]['x']>slots[2]['x'], slots
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.locator('[data-action=placeStone][data-id=resh]').click()
    page.reload()
    assert page.locator('[data-action=placeStone][data-id=resh]').count()==0
    page.locator('[data-action=undo]').click()
    assert page.locator('[data-action=placeStone][data-id=resh]').count()==1
    for item in ('resh','cholam','aleph'):
        page.locator(f'[data-action=placeStone][data-id={item}]').click()
    page.locator('[data-action=checkWord]').click()
    assert page.locator('#stage-title').inner_text()=='Build the word'
    page.locator('[data-action=resetWord]').click()
    for item in ('aleph','cholam','resh'):
        page.locator(f'[data-action=placeStone][data-id={item}]').click()
    page.locator('[data-action=checkWord]').click()
    page.locator('[data-action=chooseMeaning][data-meaning=Peace]').click()
    page.locator('[data-action=chooseMeaning][data-meaning=Light]').click()
    assert page.locator('.is-restored').count()==1
    page.reload()
    assert page.locator('.is-restored').count()==1
    page.locator('[data-action=replay]').click()
    for item in ('aleph','cholam','resh'):
        page.locator(f'[data-action=chooseStone][data-id={item}]').click()
    assert page.locator('[data-action=placeStone]').count()==3
    # Campaign uses four slots for shalom, still on one right-to-left line.
    for name,clusters,answer,story in [('shalom',['שָׁ','ל','וֹ','ם'],1,0),('bayit',['בַּ','יִ','ת'],2,0)]:
        goto('/bridge-campaign.html?adventure='+name)
        page.locator('[data-action=start]').click()
        for item in clusters:
            page.locator(f'[data-action=choose][data-id="{item}"]').click()
        slots=page.locator('.word-slot').evaluate_all('(slots)=>slots.map(s=>({x:s.offsetLeft,y:s.offsetTop}))')
        assert len(slots)==len(clusters) and len({s['y'] for s in slots})==1 and slots[0]['x']>slots[-1]['x'], slots
        for item in clusters: page.locator(f'[data-action=place][data-id="{item}"]').click()
        page.locator('[data-action=check]').click()
        page.locator(f'[data-action=chooseMeaning][data-index="{answer}"]').click()
        page.locator(f'[data-action=chooseStoryAction][data-index="{story}"]').click()
        assert page.locator('#stage-title').inner_text()=='Adventure complete'
    goto('/bridge-campaign.html')
    assert page.locator('.trail-status',has_text='Adventure complete').count()==3
    print('Full three-adventure campaign passed, including right-to-left shalom.')
    # Word Garden: match actual canonical vocabulary, check score and replay.
    data=json.loads((root/'word-garden-data.json').read_text())
    goto('/word-garden.html')
    page.locator('#start-round').wait_for()
    page.locator('#lesson-range option').first.wait_for(state='attached')
    stage=data['stages'][-1]
    page.locator('#lesson-range').select_option(str(stage['throughLesson']))
    page.locator('#start-round').click()
    for _ in range(5):
        word=page.locator('#hebrew-word').inner_text()
        shown=page.locator('#answer-choices button').all_text_contents()
        meaning=next(c['meaning'] for c in stage['cards'] if c['hebrew']==word and c['meaning'] in shown)
        page.locator('#answer-choices').get_by_role('button',name=meaning,exact=True).click()
        assert 'That is right' in page.locator('#answer-feedback').inner_text()
        page.locator('#next-word').click()
    assert '5 of 5' in page.locator('#final-score').inner_text()
    page.locator('#play-again').click()
    assert 'Card 1 of 5' in page.locator('#round-counter').inner_text()
    print('Word Garden full round and replay passed.')
    assert not errors, errors
    print('Lantern Bridge incorrect answer, reload, undo, completion and replay passed.')
    browser.close()
server.shutdown()
