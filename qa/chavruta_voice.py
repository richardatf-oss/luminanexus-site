from playwright.sync_api import sync_playwright, expect
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
import os
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
assert Path("dist/index.html").is_file(), "Run pnpm run build first."
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory="dist"))
Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}/"
# Browser recognition is stubbed: no microphone, voice provider or real speech
# service is accessed in these tests. Fixture exercises browser events and UI.
mock="""
(() => {
 window.sessions = [];
 class Recognition {
  constructor(){window.sessions.push(this);}
  start(){this.started=true;this.onstart?.();}
  stop(){this.stopped=true;}
  abort(){this.aborted=true;}
  result(text,final=false){this.onresult?.({results:[Object.assign([{transcript:text}],{isFinal:final})]});}
  end(){this.onend?.();}
  error(code){this.onerror?.({error:code});}
 }
 window.SpeechRecognition=Recognition;
 HTMLMediaElement.prototype.play=function(){this.onplaying?.();return Promise.resolve();};
 HTMLMediaElement.prototype.pause=function(){};
 HTMLMediaElement.prototype.load=function(){};
 const sources=new WeakMap();
 Object.defineProperty(HTMLMediaElement.prototype,'src',{configurable:true,get(){return sources.get(this)||''},set(value){sources.set(this,value)}});
 const remove=Element.prototype.removeAttribute;
 HTMLMediaElement.prototype.removeAttribute=function(name){if(name==='src')sources.delete(this);return remove.call(this,name)};
})();
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage","--single-process"] if os.environ.get("CHROMIUM_EXECUTABLE") else [])
 page=b.new_page(viewport={"width":390,"height":920})
 page.add_init_script(mock)
 calls=[];errors=[]
 page.on("pageerror",lambda e:errors.append(str(e)))
 def route(r):
  url=r.request.url
  if url.startswith(base+".netlify/functions/chavruta"):
   data=r.request.post_data_json;calls.append(("question",data["question"]))
   r.fulfill(status=200,json={"answer":"Study the word שָׁלוֹם with your teacher."})
  elif url.startswith(base+".netlify/functions/speech"):
   calls.append(("speech",r.request.post_data_json["text"]))
   # Inert mocked bytes; browser playback methods are also stubbed. No
   # generated spoken audio or provider requests are made by this test.
   r.fulfill(status=200,content_type="audio/mpeg",body=b"test-audio-placeholder")
  elif url.startswith(base):r.continue_()
  else:r.abort()
 page.route("**/*",route)
 for width in (320,390,1366):
  calls.clear();page.set_viewport_size({"width":width,"height":920})
  page.goto(base+f"?width={width}#chavruta",wait_until="networkidle")
  panel=page.locator(".chavruta-voice-panel")
  assert not panel.evaluate("e=>e.open")
  assert page.evaluate("window.sessions.length")==0
  panel.locator("summary").click()
  draft=page.locator("#chavruta-question")
  page.get_by_role("button",name="Start listening",exact=False).wait_for()
  draft.fill("Study")
  panel.locator("#dictation-language").select_option("he-IL")
  panel.get_by_role("button",name="Start listening",exact=False).click()
  assert page.evaluate("window.sessions.at(-1).lang")=="he-IL"
  expect(panel.get_by_role("button",name="Finish listening")).to_be_enabled()
  expect(page.locator("form[aria-busy] button[type=submit]")).to_be_disabled()
  page.evaluate("window.sessions.at(-1).result('שָׁלוֹם',false)")
  expect(panel).to_contain_text("שָׁלוֹם")
  assert draft.input_value()=="Study"
  page.evaluate("window.sessions.at(-1).result('שלום',true)")
  panel.get_by_role("button",name="Finish listening").click()
  page.evaluate("window.sessions.at(-1).end()")
  expect(draft).to_have_value("Study שלום")
  assert calls==[]
  # Explicit cancellation preserves the typed question; stale recognition is ignored.
  panel.locator("#dictation-language").select_option("en-US")
  panel.get_by_role("button",name="Start listening",exact=False).click()
  page.evaluate("window.sessions.at(-1).result('stale text',true)")
  panel.get_by_role("button",name="Cancel listening").click()
  page.evaluate("window.sessions.at(-1).end()")
  expect(draft).to_have_value("Study שלום")
  panel.get_by_role("button",name="Start listening",exact=False).click()
  page.evaluate("window.sessions.at(-1).error('not-allowed')")
  expect(panel.get_by_role("status")).to_contain_text("permission was denied")
  expect(draft).to_have_value("Study שלום")
  expect(panel.get_by_role("checkbox")).not_to_be_checked()
  panel.get_by_role("checkbox").check()
  page.locator("form[aria-busy] button[type=submit]").click()
  page.get_by_text("Study the word",exact=False).wait_for()
  expect(page.get_by_role("log",name="Chavruta study conversation").get_by_text("Playing AI voice.",exact=True)).to_be_visible(timeout=10000)
  assert any(t=="question" and data=="Study שלום" for t,data in calls)
  assert len([t for t,_ in calls if t=="speech"])>=1
  page.get_by_role("button",name="Stop voice").click()
  # No accidental microphone permission changes, no automatic submit.
  before=len(calls);panel.get_by_role("button",name="Start listening",exact=False).click()
  page.evaluate("window.sessions.at(-1).result('new question',true);window.sessions.at(-1).end()")
  expect(draft).to_have_value("new question"); assert len(calls)==before
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
  assert not errors,errors
  print(f"PASS {width}px: opt-in English/Hebrew dictation, review before send, cancellation/permission error, editable draft, optional spoken answer and stop; mocked browser and speech API",flush=True)
 # Unsupported browsers retain normal typing.
 fallback=b.new_page(viewport={"width":390,"height":920})
 fallback.add_init_script("Object.defineProperty(window,'SpeechRecognition',{value:undefined});Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined});")
 fallback.route("**/*",route)
 fallback.goto(base+"?unsupported=1#chavruta",wait_until="networkidle")
 fallback.locator(".chavruta-voice-panel summary").click()
 expect(fallback.get_by_role("button",name="Start listening",exact=False)).to_be_disabled()
 assert "Microphone dictation is unavailable" in fallback.locator(".chavruta-voice-panel").inner_text()
 fallback.locator("#chavruta-question").fill("Typed fallback")
 assert fallback.locator("#chavruta-question").input_value()=="Typed fallback"
 print("PASS unsupported recognition fallback",flush=True)
 b.close()

server.shutdown()
