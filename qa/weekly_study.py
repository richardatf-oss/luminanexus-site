"""Offline browser regression: calendar rollover, outages, citations, journal and Chavruta."""
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from pathlib import Path
from urllib.parse import urlparse, parse_qs
import os, re
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

assert Path('dist/index.html').is_file(), 'Run pnpm run build first.'
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
# Deliberately controlled fixtures, not assertions about the historical calendar.
# No generated answers or outside service calls.
with sync_playwright() as engine:
    browser=engine.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    for width, region, tz in [(320,'1','America/Phoenix'),(340,'0','Asia/Jerusalem'),
                              (375,'1','America/Phoenix'),(390,'0','Asia/Jerusalem')]:
        state={'now':datetime(2026,11,28,23,59,tzinfo=ZoneInfo(tz)),
               'offline':False,'fail_passage':False,'mismatch':False}
        context=browser.new_context(viewport={'width':width,'height':740},has_touch=True,timezone_id=tz)
        page=context.new_page()
        page.set_default_timeout(8000)
        page.clock.install(time=state['now'])
        requests=[]
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        def serve(route):
            parsed=urlparse(route.request.url)
            if not route.request.url.startswith(base):
                route.abort(); return
            if parsed.path.endswith('/weekly-portion'):
                query=parse_qs(parsed.query)
                chosen=query['diaspora'][0]
                assert query['timezone']==[tz],query
                today=state['now'].date()
                shabbat=today+timedelta(days=(5-today.weekday())%7)
                requests.append(('calendar',chosen,today.isoformat()))
                if state['offline']:
                    route.fulfill(status=503,json={'error':'Fixture outage'});return
                chapter=36 if today.day==28 else 37
                name='Vayishlach' if chapter==36 else 'Vayeshev'
                # Use seven small distinct ranges to exercise selection.
                readings=[f'Genesis {chapter}:{3*i+1}-{3*i+3}' for i in range(7)]
                route.fulfill(json={'date':today.isoformat(),'shabbat':shabbat.isoformat(),
                    'studyDay':(today.weekday()+1)%7+1,'diaspora':chosen,'timezone':tz,
                    'name':name,'ref':f'Genesis {chapter}:1-21','readings':readings,'description':'Test fixture only'})
            elif parsed.path.endswith('/sefaria'):
                ref=parse_qs(parsed.query)['ref'][0]
                requests.append(('passage',ref))
                if state['fail_passage']:
                    route.fulfill(status=503,json={'error':'Fixture outage'});return
                match=re.fullmatch(r'Genesis (\d+):(\d+)-(\d+)',ref)
                chapter,start,end=map(int,match.groups())
                if state['mismatch']:
                    chapter+=1
                route.fulfill(json={'ref':f'Genesis {chapter}:{start}-{end}', 'sections':[str(chapter),str(start)],
                    'toSections':[str(chapter),str(end)],'he':['א','','ג'],'en':['first fixture','','third fixture']})
            elif parsed.path.endswith('/chavruta'):
                requests.append(('ask',route.request.post_data_json))
                route.fulfill(json={'answer':'Local fixture response.'})
            else:
                route.continue_()
        page.route('**/*',serve)
        page.add_init_script(f"localStorage.setItem('luminanexus-reading-region',{region!r})")
        page.goto(base+'/noahide-parcha.html')
        page.locator('#weekly-passage').wait_for(state='visible')
        assert page.locator('#calendar-region').input_value()==region
        assert '2026-11-28' in page.locator('#portion-status').inner_text()
        assert page.locator('#weekly-reading-day').input_value()=='Genesis 36:19-21'
        assert page.locator('.weekly-verse-number').all_text_contents()==['Verse 36:19','Verse 36:20','Verse 36:21']
        assert page.locator('.weekly-verse-pair').nth(1).locator('.is-missing').count()==2
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
        # Saturday journal and a same-day chosen section survive a calendar outage.
        page.locator('#weekly-reading-day').select_option('Genesis 36:4-6')
        page.wait_for_function("document.querySelector('#weekly-passage-status').textContent.includes('Genesis 36:4-6 is ready')")
        page.locator('#journal-observation').fill('Saturday fixture journal')
        state['offline']=True
        page.locator('#refresh-weekly-portion').click()
        page.wait_for_function("document.querySelector('#portion-status').textContent.includes('could not be verified')")
        assert page.locator('#weekly-study').is_hidden()
        assert page.locator('#portion-text-link').get_attribute('href')=='https://www.sefaria.org/calendars'
        assert page.locator('#journal-observation').input_value()=='Saturday fixture journal'
        unverified=page.locator('.ln-chavruta').get_attribute('href')
        assert 'not verified' in parse_qs(urlparse(unverified).query)['chavrutaQuestion'][0]
        state['offline']=False
        page.evaluate("window.dispatchEvent(new Event('online'))")
        page.wait_for_function("document.querySelector('#weekly-passage-status').textContent.includes('Genesis 36:4-6 is ready')")
        # Switch region and back without mixing distinct region journals or context.
        other='0' if region=='1' else '1'
        other_name='Israel' if other=='0' else 'Diaspora'
        page.locator('#calendar-region').select_option(other)
        page.wait_for_function(f"document.querySelector('#portion-status').textContent.includes('Sefaria {other_name} calendar')")
        page.locator('#weekly-passage').wait_for(state='visible')
        assert page.locator('#journal-observation').input_value()==''
        q=parse_qs(urlparse(page.locator('#weekly-chavruta-link').get_attribute('href')).query)['chavrutaQuestion'][0]
        assert f'Selected calendar: Sefaria {other_name}.' in q
        page.locator('#calendar-region').select_option(region)
        page.wait_for_function("document.querySelector('#weekly-passage-status').textContent.includes('Genesis 36:4-6 is ready')")
        assert page.locator('#journal-observation').input_value()=='Saturday fixture journal'
        # Rollover to Sunday on the selected local calendar; fail then recover.
        state['offline']=True
        state['now']+=timedelta(minutes=2)
        page.clock.set_fixed_time(state['now'])
        page.evaluate("window.dispatchEvent(new Event('focus'))")
        page.wait_for_function("document.querySelector('#portion-status').textContent.includes('could not be verified')")
        assert page.locator('#weekly-study').is_hidden()
        assert '2026-11-28' in page.locator('#journal-portion').inner_text()
        state['offline']=False
        page.evaluate("window.dispatchEvent(new Event('online'))")
        page.wait_for_function("document.querySelector('#weekly-passage-status').textContent.includes('Genesis 37:1-3 is ready')")
        assert '2026-12-05' in page.locator('#portion-status').inner_text()
        assert page.locator('#journal-observation').input_value()==''
        assert page.evaluate("Object.entries(localStorage).some(([k,v])=>k.includes('2026-11-28')&&v.includes('Saturday fixture journal'))")
        # Passage outage / wrong passage both withhold display. Retry in-place.
        state['mismatch']=True
        page.locator('#weekly-reading-day').select_option('Genesis 37:4-6')
        page.locator('#retry-weekly-passage').wait_for(state='visible')
        assert page.locator('#weekly-passage').is_hidden()
        state['mismatch']=False
        state['fail_passage']=True
        page.locator('#retry-weekly-passage').click()
        page.locator('#retry-weekly-passage').wait_for(state='visible')
        state['fail_passage']=False
        page.locator('#retry-weekly-passage').click()
        page.wait_for_function("document.querySelector('#weekly-passage-status').textContent.includes('Genesis 37:4-6 is ready')")
        # Journal reference and draft survive reload; Chavruta both entry points retain context.
        page.locator('#weekly-use-passage').click()
        assert page.locator('#journal-reference').input_value()=='Genesis 37:4-6'
        assert page.evaluate("document.activeElement.id==='journal-reference'")
        page.locator('#journal-observation').fill('Sunday fixture journal')
        page.evaluate("window.dispatchEvent(new Event('pagehide'))")
        links=[page.locator('.ln-chavruta').get_attribute('href'),page.locator('#weekly-chavruta-link').get_attribute('href')]
        for link in links:
            question=parse_qs(urlparse(link).query)['chavrutaQuestion'][0]
            assert 'Genesis 37:4-6' in question and '2026-12-05' in question
            assert ('Diaspora' if region=='1' else 'Israel') in question
        page.reload()
        page.locator('#weekly-passage').wait_for(state='visible')
        assert page.locator('#journal-observation').input_value()=='Sunday fixture journal'
        assert page.locator('#journal-reference').input_value()=='Genesis 37:4-6'
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
        # Both actual destination URLs, no real Chavruta calls.
        for selector in ['.ln-chavruta','#weekly-chavruta-link']:
            page.goto(base+'/noahide-parcha.html')
            page.locator('#weekly-passage').wait_for(state='visible')
            page.locator('#weekly-reading-day').select_option('Genesis 37:4-6')
            page.wait_for_function("document.querySelector('#weekly-passage-status').textContent.includes('Genesis 37:4-6 is ready')")
            page.locator(selector).click()
            field=page.locator('#chavruta-question')
            page.wait_for_function("document.querySelector('#chavruta-question')?.value.includes('Genesis 37:4-6')")
            assert 'Genesis 37:4-6' in field.input_value()
            before=len([r for r in requests if r[0]=='ask'])
            field.press('Enter')
            page.get_by_role('log',name='Chavruta study conversation').get_by_text('Local fixture response.').wait_for()
            assert len([r for r in requests if r[0]=='ask'])==before+1
            ask=[r[1] for r in requests if r[0]=='ask'][-1]
            assert 'Genesis 37:4-6' in ask['question'] and ask['calendar']['diaspora']==region
        assert not errors,errors
        print(f'{width}px {tz} region={region}: rollover, outages, citation, journal, both Chavruta entry points passed',flush=True)
        context.close()
    browser.close()
server.shutdown()
