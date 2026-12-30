"""Regression for shared Hebrew keyboard: no audio or external requests."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import os
from pathlib import Path
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
assert Path('dist/letter-lab.html').is_file(), 'Run pnpm run build first.'
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as engine:
    browser=engine.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--disable-dev-shm-usage','--no-sandbox','--single-process','--disable-gpu'])
    page=browser.new_page(has_touch=True)
    page.set_default_timeout(5000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base) else route.abort())
    for width in (320,340,375,390,1366):
        page.set_viewport_size(dict(width=width,height=740))
        page.goto(base+'/letter-lab.html')
        field=page.locator('#lab-hebrew-entry')
        field.click()
        keyboard=page.get_by_role('region',name='On-screen Hebrew keyboard')
        def key(name): keyboard.get_by_role('button',name=name,exact=True).click()
        key('Shin'); key('Shin dot'); key('Sin dot')
        assert field.input_value()=='שׂ',repr(field.input_value())
        key('ahh vowel (the stick)'); key('ay vowel (the brake)')
        assert field.input_value()=='שֵׂ',repr(field.input_value())
        key('Dagesh'); key('Dagesh')
        assert field.input_value()=='שֵּׂ',repr(field.input_value())
        key('Insert a space'); key('ahh vowel (the stick)')
        assert field.input_value()=='שֵּׂ ',repr(field.input_value())
        assert 'Place the cursor' in keyboard.get_by_role('status').inner_text()
        key('Bet'); key('Shin dot')
        assert field.input_value()=='שֵּׂ ב',repr(field.input_value())
        assert 'Shin and Sin dots belong' in keyboard.get_by_role('status').inner_text()
        key('Dagesh'); key('ahh vowel (the stick)')
        assert field.input_value()=='שֵּׂ בַּ'
        key('Delete before the cursor')
        assert field.input_value()=='שֵּׂ '
        key('Shin (right dot)'); key('Sin (left dot)')
        assert field.input_value()=='שֵּׂ שׁשׂ'
        # Edit a selected single letter including the marks, without replacing its base.
        field.evaluate("el => el.setSelectionRange(el.value.length-2, el.value.length)")
        key('Shin dot')
        assert field.input_value()=='שֵּׂ שׁשׁ'
        # Mark inside a Hebrew cluster updates the whole cluster rather than creating duplicates.
        field.evaluate("el => el.setSelectionRange(1,1)")
        key('ahh vowel (the stick has a handle)')
        assert field.input_value()=='שָּׂ שׁשׁ'
        # Preserve existing cantillation and untouched mixed text.
        field.fill('x שׁ֑ y')
        field.evaluate("el => el.setSelectionRange(3,3)")
        key('Sin dot')
        assert field.input_value()=='x שׂ֑ y'
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        key('Close Hebrew keyboard')
        assert keyboard.is_hidden() and page.evaluate("document.activeElement.id==='lab-hebrew-entry'")
        print(width,'passed shared Hebrew keyboard',flush=True)
    # Leaving a Hebrew field for ordinary page controls must dismiss the
    # fixed panel without stealing focus back to the field.
    for width, height in ((320,360),(390,740),(1366,740)):
        page.set_viewport_size(dict(width=width,height=height))
        page.goto(base+'/root-explorer.html')
        field=page.locator('#root-query')
        field.click()
        keyboard=page.get_by_role('region',name='On-screen Hebrew keyboard')
        trigger=page.locator('.hebrew-keyboard-trigger')
        assert keyboard.is_visible()
        field.press('Tab')
        assert trigger.evaluate('el => el === document.activeElement')
        page.keyboard.press('Tab')
        assert page.locator('#root-respect-marks').evaluate('el => el === document.activeElement')
        assert keyboard.is_hidden(), 'Keyboard obscures unrelated filter after Tab'
        page.keyboard.press('Tab')
        assert page.locator('#pattern-filter').evaluate('el => el === document.activeElement')
        assert trigger.get_attribute('aria-expanded')=='false'
        page.keyboard.press('Escape')
        assert page.locator('#pattern-filter').evaluate('el => el === document.activeElement')
        trigger.press('Enter')
        assert keyboard.is_visible()
        # Even deep in the panel, keep the close control visible.
        keyboard.evaluate('el => el.scrollTop = el.scrollHeight')
        assert keyboard.get_by_role('button',name='Close Hebrew keyboard').evaluate(
            'el => {const r=el.getBoundingClientRect(), p=el.closest("section").getBoundingClientRect(); return r.top >= p.top && r.bottom <= p.bottom}')
        # Clicking outside without focusing a control dismisses the panel.
        # Use an actual exposed, non-interactive point above the fixed panel.
        page.evaluate('window.scrollTo(0,0)')
        page.wait_for_timeout(400)
        assert page.evaluate('!document.elementFromPoint(2,2).closest("#hebrew-keyboard-panel, a, button, input, select, textarea")')
        page.mouse.click(2,2)
        assert keyboard.is_hidden()
        assert not field.evaluate('el => el === document.activeElement')
        print(width,height,'passed focus exit, sticky close and outside dismissal',flush=True)
    page.goto(base+'/#chavruta')
    field=page.locator('#chavruta-question'); field.click()
    field.press('Alt+ArrowDown')
    assert page.evaluate("document.activeElement.closest('#hebrew-keyboard-panel') !== null")
    keyboard=page.get_by_role('region',name='On-screen Hebrew keyboard')
    keyboard.get_by_role('button',name='Shin (right dot)',exact=True).press('Enter')
    assert field.input_value()=='שׁ'
    keyboard.get_by_role('button',name='Sin dot',exact=True).press('Enter')
    assert field.input_value()=='שׂ'
    keyboard.get_by_role('button',name='Close Hebrew keyboard').press('Escape')
    assert keyboard.is_hidden() and page.evaluate("document.activeElement.id==='chavruta-question'")
    field.press('Alt+ArrowDown')
    assert keyboard.is_visible() and keyboard.get_by_role('button',name='Aleph',exact=True).evaluate('el => el === document.activeElement')
    keyboard.get_by_role('button',name='Aleph',exact=True).press('Escape')
    assert keyboard.is_hidden() and field.evaluate('el => el === document.activeElement')
    print('Chavruta physical keyboard and React state passed',flush=True)
    assert not errors,errors
    browser.close()
server.shutdown()
