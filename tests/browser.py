"""Run real browser checks against a loopback-only server and an extracted offline ZIP."""
import functools
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def check(browser, url, width, height, offline=False):
    context = browser.new_context(viewport={'width':width,'height':height},
                                  has_touch=width<1000, service_workers='block')
    page = context.new_page()
    errors = []
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.set_default_timeout(20000)
    try:
        if offline:
            context.set_offline(True)
        else:
            # The web test must not depend on a third-party tile server.
            page.route('https://**/*',lambda route: route.abort())
        page.goto(url, wait_until='domcontentloaded',timeout=90000)
        page.locator('#map option').first.wait_for(state='attached')
        if offline:
            expect(page.locator('#terrain')).to_contain_text('Estimated terrain',timeout=90000)
            assert page.evaluate('preview.some(([image])=>image.naturalWidth>0)')
            page.select_option('#map',index=22)
            expect(page.locator('#terrain')).to_contain_text('marnivka.png',timeout=60000)
            assert not page.locator('#roomOpen').count()
        page.evaluate('demo()')
        assert page.locator('#c').bounding_box()['height']>100
        button=page.locator('#findMarkers')
        if width<1000:
            button.tap()
        else:
            button.click()
        page.fill('#markerFilter','G1')
        assert page.locator('#markerRows button').count()==1
        page.select_option('#labelMode',index=1)
        page.press('#markerFilter','Enter')
        assert not page.locator('#markerList').is_visible()
        assert page.evaluate('zoom>=4')
        page.click('#shareMap')
        assert page.input_value('#shareBlock').startswith('GL1.')
        page.keyboard.press('Escape')
        if not offline:
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('#labelMode')).to_have_value('Large text')
        assert not errors, errors
        print(browser.browser_type.name, width, height, 'offline' if offline else 'web', 'passed')
    finally:
        context.close()

if __name__=='__main__':
    handler=functools.partial(Quiet,directory='public')
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server, TemporaryDirectory() as temp, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with ZipFile('Gridline-24-Offline.zip') as archive:
                archive.extractall(temp)
            for engine in [pw.chromium,pw.firefox,pw.webkit]:
                browser=engine.launch()
                try:
                    for w,h in [(390,844),(820,1180),(1440,900)]:
                        check(browser,f'http://127.0.0.1:{server.server_port}/',w,h)
                    if engine.name=='chromium':
                        check(browser,Path(temp,'Gridline-24.html').as_uri(),1280,800,True)
                finally:
                    browser.close()
        finally:
            server.shutdown()
