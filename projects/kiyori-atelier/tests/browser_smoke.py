"""Run real Chromium on both browser-only and server-backed variants."""
import os, sys, tempfile, threading, functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
import app
def check(browser,url,static,width):
 ctx=browser.new_context(viewport={'width':width,'height':900});p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url+'?lang=en');p.locator('.slot').first.wait_for()
 h=p.locator('h1').inner_text()
 for lang in ['ja','de','fr','zh','ko','es','en']:
  p.locator('#lang').select_option(lang);assert p.locator('html').get_attribute('lang')==lang;assert p.locator('h1').inner_text()!=(h if lang!='en' else '')
  assert all(p.locator('[data-t]').evaluate_all('(els)=>els.map(e=>e.textContent.trim().length>0)'))
  assert p.evaluate('document.documentElement.scrollWidth<=window.innerWidth'),lang
 p.locator('#lang').select_option('ja');p.reload();assert p.locator('html').get_attribute('lang')=='ja';p.locator('#lang').select_option('en')
 p.locator('#experience').select_option('clay');p.locator('#guests').select_option('2');p.locator('.slot').first.click();p.locator('#guestName').fill('Visitor');p.locator('#bookingForm button[type=submit]').click()
 p.locator('#bookingStatus').get_by_text('Booking saved',exact=False).wait_for() if False else p.wait_for_function("document.querySelector('#bookingStatus').textContent.includes('Booking saved')")
 ref=p.locator('#cancelForm input[name=reference]').input_value();key=p.locator('#cancelForm input[name=key]').input_value();assert ref and key
 p.locator('#staff details summary').click()
 if not static:p.locator('#staffForm input').fill(app.PASSWORD)
 p.locator('#staffForm button').click();p.locator('.staff-record').first.wait_for();assert ref in p.locator('#staffRows').inner_text()
 p.locator('#cancelForm button').click();p.wait_for_function("document.querySelector('#cancelStatus').textContent.includes('Booking cancelled')")
 p.locator('#staffForm button').click();p.wait_for_function("document.querySelector('#staffRows').textContent.includes('Cancelled')")
 p.reload();p.locator('#staff details summary').click()
 if not static:p.locator('#staffForm input').fill(app.PASSWORD)
 p.locator('#staffForm button').click();p.wait_for_function("document.querySelector('#staffRows').textContent.includes('Cancelled')")
 assert p.evaluate('Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)'), 'missing image'
 assert p.evaluate('document.documentElement.scrollWidth<=window.innerWidth'), 'overflow';assert not errors,errors
 if os.environ.get('KIYORI_SCREENSHOT'):
  p.locator('#top').scroll_into_view_if_needed();p.screenshot(path=str(ROOT.parent/('kiyori-mobile.png' if width<500 else 'kiyori-desktop.png')),full_page=True)
 ctx.close();print(('browser-local' if static else 'SQLite')+' '+str(width)+'px: seven languages, persistence, reserve, cancel, staff, images PASS')
with tempfile.TemporaryDirectory() as tmp:
 app.DB=Path(tmp)/'db.sqlite3';app.setup();a=ThreadingHTTPServer(('127.0.0.1',0),app.Handler);b=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(ROOT/'public')))
 for s in (a,b):threading.Thread(target=s.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
   check(browser,'http://127.0.0.1:'+str(a.server_port),False,1440)
   check(browser,'http://127.0.0.1:'+str(b.server_port),True,390)
   browser.close()
 finally:
  for s in (a,b):s.shutdown();s.server_close()
