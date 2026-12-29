"""Local production browser regression for keyboard focus during synthetic installation."""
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
 page=b.new_page()
 page.add_init_script("window.addEventListener('beforeinstallprompt',e=>{if(e.isTrusted){e.preventDefault();e.stopImmediatePropagation()}},true)")
 page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 for width in (320,390,1366):
  page.set_viewport_size({'width':width,'height':850});page.goto(base+'/')
  page.get_by_role('contentinfo').get_by_role('link',name='Install the app').click()
  page.wait_for_load_state("load")
  page.wait_for_function("document.querySelector('#install-status').textContent.includes('Use the browser instructions')")
  page.evaluate("""()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{};e.userChoice=new Promise(r=>window.finishInstall=r);window.dispatchEvent(e)}""")
  button=page.locator('#install-native');button.focus();button.press('Enter')
  page.wait_for_timeout(100)
  assert page.locator('#install-status').evaluate('e=>document.activeElement===e')
  assert button.is_hidden()
  print(width,'pending focus retained at install status',flush=True)
  page.evaluate("window.finishInstall({outcome:'dismissed'})")
  page.wait_for_function("document.querySelector('#install-status').textContent.includes('dismissed')")
  assert page.locator('#install-status').evaluate('e=>document.activeElement===e')
  # Later background notification must leave a different focused control alone.
  link=page.locator('.ln-brand');link.focus();page.evaluate("window.dispatchEvent(new Event('appinstalled'))")
  assert link.evaluate('e=>document.activeElement===e')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  print(width,'dismissal retained status; background appinstalled did not steal focus; no horizontal overflow',flush=True)
 b.close()
server.shutdown()
