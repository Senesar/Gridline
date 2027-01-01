"""Loopback Chromium layout checks and diagnostic samples. No external tile traffic."""
import json
from pathlib import Path

SIZES = [(390,844), (844,390), (820,1180), (1440,900)]


def audit(browser, url):
    samples = []
    for width, height in SIZES:
        page = browser.new_page(viewport=dict(width=width,height=height), service_workers='block')
        try:
            page.route('https://**/*', lambda route: route.abort())
            page.goto(url, wait_until='load')
            page.evaluate('demo()')
            sample = page.evaluate("""() => {
              const menu=document.querySelector('#gun'), first=menu.firstChild;
              const timings=[];
              for(let i=0;i<15;i++){
                const start=performance.now();
                update();
                timings.push(performance.now()-start)
              }
              return {load_ms:Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd),
                update_median_ms:timings.sort((a,b)=>a-b)[7], reused_options:first===menu.firstChild,
                transfer_bytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0),
                storage_chars:Object.values(localStorage).join('').length}
            }""")
            samples.append(dict(width=width,height=height,**sample))
            for scale in (100,125):
                issues = page.evaluate("""scale => {
                  document.documentElement.style.fontSize=scale+'%';
                  const bad=[], map=document.querySelector('#mapPanel').getBoundingClientRect();
                  if(document.documentElement.scrollWidth>innerWidth+1) bad.push('horizontal overflow');
                  if(map.width<100||map.height<100||Math.min(map.bottom,innerHeight)-Math.max(0,map.top)<100) bad.push('map bounds');
                  const boxes=[];
                  for(const el of document.querySelectorAll('#appHeader button')){
                    const r=el.getBoundingClientRect();
                    if(!r.width||!r.height||getComputedStyle(el).visibility==='hidden')continue;
                    if(r.top<0||r.bottom>innerHeight||r.width>innerWidth)bad.push(el.id+' clipped');
                    if(innerWidth<=850&&r.height<43.9)bad.push(el.id+' touch height');
                    if(boxes.some(b=>Math.min(b.right,r.right)-Math.max(b.left,r.left)>1 &&
                      Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>1))bad.push(el.id+' overlap');
                    boxes.push(r);
                  }
                  return bad
                }""", scale)
                if issues:
                    target = Path('.gridline-cache') / f'audit-{width}-{height}-{scale}.png'
                    target.parent.mkdir(exist_ok=True)
                    page.screenshot(path=target)
                    raise AssertionError((target, issues))
        finally:
            page.close()
    print(json.dumps(samples))
    return samples
