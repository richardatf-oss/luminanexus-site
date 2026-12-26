"""Browser regression for mobile navigation's overlapping floating Listen control."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
base=os.getenv('LN_BASE','http://127.0.0.1:8851/')
with sync_playwright() as p:
 for width in (320,390,1366):
  b=p.chromium.launch(executable_path=os.getenv('LN_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--single-process'])
  page=b.new_page(viewport={'width':width,'height':500},has_touch=width<1081)
  page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
  errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
  page.goto(base+'root-explorer.html',wait_until='networkidle')
  reader=page.locator('.ln-reader');reader.wait_for()
  if width<1081:
   toggle=page.locator('.ln-toggle')
   # A reader disclosure can be open beforehand; no playback is triggered.
   reader.locator('summary').tap();assert reader.evaluate('e=>e.open')
   toggle.tap();assert toggle.get_attribute('aria-expanded')=='true'
   assert reader.is_hidden() and not reader.evaluate('e=>e.open')
   page.locator('.ln-group').last.locator('summary').tap()
   menu=page.locator('.ln-links')
   menu.evaluate('e=>e.scrollTop=e.scrollHeight')
   support=page.locator('.ln-dropdown a',has_text='Support the work')
   # Before: lower-right portion of this visible link hit floating Listen.
   assert support.evaluate("""e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.right-15,r.bottom-4))}""")
   assert menu.evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight+1')
   # Keyboard Escape restores each disclosure's trigger.
   support.focus();support.press('Escape')
   assert page.locator('.ln-group').last.locator('summary').evaluate('e=>document.activeElement===e')
   page.keyboard.press('Escape');assert toggle.get_attribute('aria-expanded')=='false'
   assert toggle.evaluate('e=>document.activeElement===e') and reader.is_visible()
   # An enlarged brand wraps the header; actual menu budget must shrink.
   page.locator('.ln-brand').evaluate("e=>{e.style.fontSize='1.65rem';e.style.maxWidth='95%'}")
   toggle.tap();page.wait_for_timeout(100)
   assert menu.evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight+1')
   page.locator('.ln-group').last.locator('summary').tap();menu.evaluate('e=>e.scrollTop=e.scrollHeight')
   support.tap();page.wait_for_url('**/about.html#support')
   assert page.locator('.ln-reader').is_visible()
  else:
   assert reader.is_visible()
   discover=page.locator('.ln-group').filter(has=page.get_by_text('Discover',exact=True)).locator('summary')
   discover.focus();discover.press('Enter')
   root=page.locator('.ln-dropdown a',has_text='Hebrew Root Explorer')
   root.focus();root.press('Escape')
   assert discover.evaluate('e=>document.activeElement===e')
   assert reader.is_visible()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),width
  assert not errors,errors
  print(f'PASS {width}×500: mobile Listen overlap removed; menu stays within viewport with wrapped header; Escape focus and link navigation; desktop reader remains available' if width<1081 else f'PASS {width}×500: desktop dropdown keyboard Escape/focus and reader available',flush=True)
  b.close()
