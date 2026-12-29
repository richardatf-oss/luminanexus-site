"""Week 1 teacher notes survive navigation before delayed save; clear cancels pending write."""
import os
from functools import partial
from threading import Thread
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROMIUM_EXECUTABLE'],args=['--no-sandbox','--single-process','--disable-gpu','--disable-vulkan','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(has_touch=True)
 page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 def open_packet(width):
  page.goto(base+'/')
  if width<1081:page.locator('.ln-toggle').click()
  menu=page.locator('.ln-group').filter(has=page.locator('a[href="/week-1-teaching-packet.html"]'))
  menu.locator('summary').click();menu.get_by_role('link',name='Week 1 Packet').click()
  page.wait_for_load_state('load');page.locator('#teacher-notes').wait_for()
 key='luminanexus-week1-teacher-notes'
 for width in (320,390,1366):
  page.set_viewport_size({'width':width,'height':850});open_packet(width)
  page.locator('#clear-notes').click()
  page.locator('#teacher-notes').evaluate("""(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.ln-brand').click()}""",f'Practice observation {width}')
  page.wait_for_url(base+'/')
  open_packet(width)
  assert page.locator('#teacher-notes').input_value()==f'Practice observation {width}'
  # A clean second tab must not overwrite another tab's newer notes when leaving.
  page.evaluate("(k)=>{localStorage.setItem(k,'Newer note from other tab');window.dispatchEvent(new Event('pagehide'))}",key)
  assert page.evaluate("(k)=>localStorage.getItem(k)",key)=='Newer note from other tab'
  note=page.locator('#teacher-notes')
  note.evaluate("""e=>{e.value='Pending draft';e.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#clear-notes').click()}""")
  page.wait_for_timeout(350)
  assert page.evaluate("(k)=>localStorage.getItem(k)",key) is None
  assert note.input_value()==''
  assert page.locator('#notes-status').inner_text()=='Notes cleared from this device.'
  assert note.evaluate("e=>document.activeElement===e")
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  print(width,'PASS: immediate home navigation retains typed notes, unchanged pagehide preserves newer stored copy, clear cancels pending save, focus/overflow',flush=True)
 b.close()
server.shutdown()
