"""Shared classroom: switching learner context cannot retain a prior transcript.
Browser uses real lesson and Chavruta links. All answer requests are fixtures."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, Error

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--disable-gpu'])
    for width in (320,390,1366):
        context=browser.new_context(viewport={'width':width,'height':850},has_touch=True)
        page=context.new_page()
        page.set_default_timeout(8000)
        asks=[]; held=[]; errors=[]; confirmations=[]; accept=[True]
        page.on('pageerror',lambda e:errors.append(str(e)))
        def confirm(dialog):
            confirmations.append(dialog.message)
            dialog.accept() if accept[0] else dialog.dismiss()
        page.on('dialog',confirm)
        def answer(route):
            if route.request.url.endswith('/.netlify/functions/chavruta'):
                payload=route.request.post_data_json; asks.append(payload)
                if payload['question']=='Hold this answer':
                    held.append(route)
                else:
                    route.fulfill(json={'answer':f'Synthetic answer {len(asks)}.'})
            elif route.request.url.startswith(base):route.continue_()
            else:route.abort()
        page.route('**/*',answer)
        # Use the real contextual lesson handoff, not a synthetic URL.
        page.goto(base+'/bet-track.html#lesson-12')
        page.get_by_role('link',name='Ask Chavruta about Bet lesson 12').click()
        field=page.locator('#chavruta-question')
        aside=page.get_by_role('complementary',name='Current lesson')
        aside.wait_for()
        assert 'Bet Track' in aside.inner_text()
        page.locator('.chavruta-profile summary').click()
        grade=page.locator('#grade-band'); track=page.locator('#track')
        skill=page.locator('#current-skill')
        log=page.get_by_role('log',name='Chavruta study conversation')
        grade.select_option('Adult / Teacher')
        field.fill('Previous learner fixture question')
        field.press('Enter')
        log.get_by_text('Synthetic answer 1.').wait_for()
        assert asks[-1]['profile']['track']=='Bet'
        field.fill('Current unsent draft שָׁלוֹם')
        accept[0]=False
        track.select_option('Aleph')
        assert track.input_value()=='Bet' and aside.count()==1 and log.count()==1
        assert 'draft will stay' in confirmations[-1]
        accept[0]=True
        track.select_option('Aleph')
        assert aside.count()==0, 'stale Bet lesson still shown with Aleph profile'
        assert log.count()==0, 'prior learner transcript remains visible'
        assert field.input_value()=='Current unsent draft שָׁלוֹם'
        grade.select_option('K-2')
        skill.fill('Aleph and Ayin')
        field.press('Enter')
        log.get_by_text('Synthetic answer 2.').wait_for()
        assert asks[-1]['history']==[], 'prior transcript submitted in changed context'
        assert asks[-1]['profile']=={'gradeBand':'K-2','track':'Aleph','currentSkill':'Aleph and Ayin'}
        # Changes during a pending answer must cancel it and keep the draft.
        field.fill('Hold this answer'); field.press('Enter')
        page.get_by_role('button',name='Cancel request').wait_for()
        page.wait_for_function('document.querySelector("#chavruta-question").disabled')
        # Ensure the synthetic request has actually started.
        for _ in range(30):
            if held:break
            page.wait_for_timeout(30)
        assert held
        grade.select_option('6-8')
        assert not field.is_disabled(), 'old request kept the form unavailable'
        assert field.input_value()=='Hold this answer'
        assert log.count()==0
        try: held.pop().fulfill(json={'answer':'Stale synthetic response.'})
        except Error: pass # browser may already have aborted the old request
        page.wait_for_timeout(120)
        assert log.count()==0
        field.fill('Fresh question'); field.press('Enter')
        log.get_by_text('Synthetic answer 4.').wait_for()
        assert asks[-1]['history']==[] and asks[-1]['profile']['gradeBand']=='6-8'
        # Nickname is local only, but switching learners must also isolate history.
        page.locator('#student-name').fill('Different learner')
        assert log.count()==0 and 'displayName' not in asks[-1]['profile']
        field.fill('Draft stays')
        page.get_by_role('button',name='Clear Profile').click()
        assert field.input_value()=='Draft stays' and log.count()==0
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert not errors,errors
        print(f'{width}px PASS: real Bet lesson handoff, profile isolation, pending cancellation, draft retained, no old history sent, no overflow',flush=True)
        context.close()
    browser.close()
server.shutdown()
