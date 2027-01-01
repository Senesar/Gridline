"""Run real browser checks against a loopback-only server and an extracted offline ZIP."""
import functools
import re
import secrets
import subprocess
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def check_pinch(page):
    # Elevation loading can legitimately replace the demo height mid-gesture.
    page.evaluate("""async () => {
        const deadline = performance.now()+15000;
        while (terrainPending.has(epoch) && performance.now()<deadline) await new Promise(requestAnimationFrame);
        if (terrainPending.has(epoch)) throw Error("Terrain still loading");
        document.getElementById('noGrid').click();
    }""")
    box = page.locator('#c').bounding_box()
    x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
    state = 'JSON.stringify([point(0),point(1),targets.length])'
    before, start = page.evaluate(state), page.evaluate('zoom')
    session = page.context.new_cdp_session(page)
    def touch(kind, offsets):
        points = [dict(id=i+1, x=x+dx, y=y) for i, dx in enumerate(offsets)]
        session.send('Input.dispatchTouchEvent', dict(type=kind,touchPoints=points))
    try:
        touch('touchStart', [-32,32])
        touch('touchMove', [-68,68])
        touch('touchCancel', [])
        assert page.evaluate('zoom') > start
        assert page.evaluate('!drag && !pinch && !fingers.size')
        after = page.evaluate(state)
        assert after == before, (before, after)
    finally:
        session.detach()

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
            page.select_option('#map',value='22')
            expect(page.locator('#terrain')).to_contain_text('marnivka.png',timeout=60000)
            assert not page.locator('#roomOpen').count()
        page.evaluate('demo()')
        if not offline and width==820:
            # Verify the actual worker loads its dependencies and finishes a tiny scan.
            assert page.evaluate('''() => new Promise((resolve,reject)=>{
              const worker=new Worker('coverage.js');
              const timer=setTimeout(()=>{worker.terminate();reject(Error('Coverage worker timed out'))},15000);
              worker.onerror=e=>{clearTimeout(timer);worker.terminate();reject(Error(e.message))};
              worker.onmessage=({data})=>{
                if(data.done){clearTimeout(timer);worker.terminate();resolve(true)}
              };
              worker.postMessage({item:gun(),w:W(),weather:{speed:0,from:0},map:M,
                view:{x:0,y:20,s:1,width:20,height:20,step:10},
                terrain:{n:2,step:Math.max(M[3],M[4]),lo:0,hi:10,nodes:[0,0,0,0]}})
            })''')
        if offline:
            page.check('#pinHeight1')
            page.fill('#f5','-4.25')
            page.press('#f5','Tab')
            expect(page.locator('#heightStatus1')).to_have_text('Manual')
            expect(page.locator('#f5')).to_have_value('-4.25')
            expect(page.locator('#f2')).not_to_be_editable()
            page.uncheck('#pinHeight1')
            expect(page.locator('#f5')).not_to_be_editable()
            expect(page.locator('#heightStatus1')).to_have_text('Terrain')
        assert page.locator('#c').bounding_box()['height']>100
        if width<1000 and browser.browser_type.name=='chromium':
            check_pinch(page)
        if width<=850:
            controls = page.locator('#toggleControls')
            assert controls.bounding_box()['height'] >= 44
            controls.tap()
            expect(page.locator('#closeControls')).to_be_focused()
            for selector in ['#mapPanel', '#appHeader']:
                assert page.locator(selector).evaluate('el => el.inert')
            page.keyboard.press('Escape')
            expect(controls).to_be_focused()
            expect(page.locator('#sidebar')).to_be_hidden()
            for selector in ['#mapPanel', '#appHeader']:
                assert not page.locator(selector).evaluate('el => el.inert')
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
        if not offline:
            # The selected gun starts a deferred coverage scan. Verify a real result
            # before navigation can cancel the worker's script requests.
            expect(page.locator('#coverage')).to_have_text(
                re.compile('Sampling terrain|Sample spacing'),timeout=30000)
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

def check_reconnect(browser):
    """Two isolated browser profiles and the real portable room service."""
    with TemporaryDirectory() as db:
        command = """import {start} from './server/local.mjs';
const server=await start({port:0,dir:process.argv[1]});
console.log(server.address().port);"""
        server = subprocess.Popen(['node','--input-type=module','-e',command,db],
                                  stdout=subprocess.PIPE,text=True)
        clients=[]
        totals = dict(requests=0, sent=0, received=0)
        def count_room(request):
            if request.url.endswith('/api/rooms'):
                sizes = request.sizes()
                totals['requests'] += 1
                totals['sent'] += sizes['requestBodySize']
                totals['received'] += sizes['responseBodySize']
        try:
            url=f'http://127.0.0.1:{int(server.stdout.readline())}/'
            for name in ('Host','Editor'):
                page=browser.new_page(service_workers='block',viewport={'width':1440,'height':900})
                clients.append(page)
                page.on('requestfinished',count_room)
                page.route('https://**/*',lambda route: route.abort())
                page.goto(url,wait_until='domcontentloaded')
                if name=='Editor':
                    page.select_option('#map',value='1')
                page.evaluate('demo()')
                if name=="Host":
                    page.check("#pinHeight0")
                    page.fill("#f2","0")
                page.click('#roomOpen')
                page.fill('#playerName',name)
                page.fill('#playerPass',secrets.token_urlsafe(20))
                if name=='Host':
                    page.click('#createRoom')
                    page.locator('#editCode').wait_for()
                    invitation=page.input_value('#editCode')
                else:
                    page.fill('#roomCode',invitation)
                    page.click('#joinRoom')
                expect(page.locator('#roomActive')).to_be_visible()
                expect(page.locator('#playerPass')).to_have_value('')
                page.keyboard.press('Escape')
            host,editor=clients
            expect(editor.locator('#pinHeight0')).to_be_checked()
            assert editor.input_value('#map') == host.input_value('#map') == '4'
            assert editor.evaluate("""M===maps[4] && mapOrder.every((id,i)=>!i ||
                maps[mapOrder[i-1]][0].localeCompare(maps[id][0],'en',{numeric:true,sensitivity:'base'})<=0)""")
            assert host.evaluate("$('direction').closest('label').nextElementSibling.contains($('wind'))")
            editor.click('#obsTitle')
            editor.fill('#obsDistance','100')
            editor.fill('#obsHeight','0')
            editor.click('#obsApply')
            expect(editor.locator('#obsTitle')).to_contain_text('1 sample')
            expect(host.locator('#obsTitle')).not_to_contain_text('1 sample')
            editor.click('#obsTitle')
            host.click('#openSlots')
            host.fill('#slotName','Original')
            host.click('#slotSave')
            host.keyboard.press('Escape')
            editor.context.set_offline(True)
            expect(editor.locator('#webStatus')).to_contain_text('offline')
            editor.check('#pinHeight1')
            editor.fill('#f5','0')
            editor.click('#target')
            bounds = editor.locator('#c').bounding_box()
            editor.locator('#c').click(position=dict(x=bounds['width']/2+84,y=bounds['height']/2))
            expect(editor.locator('#obsTitle')).not_to_contain_text('1 sample')
            expect(editor.locator('#entryLabel')).to_contain_text('Review height')
            expect(editor.locator('#entryHeight')).to_have_value('0')
            editor.fill('#entryHeight','-12')
            editor.click('#saveHeight')
            expect(editor.locator('#heightEntry')).to_be_hidden()
            editor.fill('#pointName','Local edit')
            host.fill('#gunNameField','Remote edit')
            expect(host.locator('#webStatus')).to_contain_text('r2',timeout=15000)
            editor.context.set_offline(False)
            expect(editor.locator('#gunNameField')).to_have_value('Remote edit',timeout=25000)
            expect(host.locator('#pointName')).to_have_value('Local edit',timeout=25000)
            expect(host.locator('#f5')).to_have_value('-12')
            editor.reload(wait_until='domcontentloaded')
            editor.click('#roomOpen')
            editor.click('#resumeRoom')
            expect(editor.locator('#roomActive')).to_be_visible()
            editor.keyboard.press('Escape')
            expect(editor.locator('#pointName')).to_have_value('Local edit')
            expect(editor.locator('#gunNameField')).to_have_value('Remote edit')
            expect(editor.locator('#pinHeight1')).to_be_checked()
            expect(editor.locator('#f5')).to_have_value('-12')
            editor.uncheck('#pinHeight1')
            expect(host.locator('#pinHeight1')).not_to_be_checked(timeout=25000)
            host.click('#openSlots')
            host.click('#slotLoad')
            host.click('#actionSave')
            expect(host.locator('#workspaces')).not_to_be_visible()
            expect(editor.locator('#gunNameField')).to_have_value('',timeout=25000)
            expect(editor.locator('#pointName')).to_have_value('')
            expect(editor.locator('#f2')).to_have_value('0')
            host.click('#roomOpen')
            host.click('#endRoom')
            host.click('#actionSave')
            expect(editor.locator('#webStatus')).to_contain_text('Session ended',timeout=25000)
            print('Room body bytes and completed requests', totals)
            print('Two-browser room, offline conflict recovery, reload and closure passed')
            return totals
        finally:
            for page in clients:
                page.close()
            server.terminate()
            server.wait(timeout=10)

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
                        check_reconnect(browser)
                        check(browser,Path(temp,'Gridline-24.html').as_uri(),1280,800,True)
                finally:
                    browser.close()
        finally:
            server.shutdown()
