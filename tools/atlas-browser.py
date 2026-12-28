import argparse
import functools
import http.server
import json
import statistics
import threading
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

repo = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--web', type=Path)
parser.add_argument('--bundle', type=Path)
parser.add_argument('--out', type=Path, required=True)
parser.add_argument('--mode', choices=['all', 'screens', 'video', 'motion'], default='all')
args = parser.parse_args()
web = args.web or repo / ('game' if args.bundle else 'dist/web')
assert (web / 'index.html').is_file()
dest = args.out
dest.mkdir(exist_ok=True, parents=True)
errors = []
results = {}

class Host(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        if args.bundle and self.path.split('?')[0] == '/game.js':
            blob = args.bundle.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript')
            self.send_header('Content-Length', str(len(blob)))
            self.end_headers()
            self.wfile.write(blob)
        else:
            try:
                super().do_GET()
            except (ConnectionResetError, BrokenPipeError):
                return

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Host, directory=str(web)))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%s/' % server.server_port

def verify(condition, note):
    if not condition:
        print('FAIL', note, flush=True)
        errors.append(note)

def start(page, still=False, big=False, cold=False, reserve=False, zone=None):
    page.set_default_timeout(30000)
    page.on('pageerror', lambda e: verify(False, 'pageerror ' + str(e)))
    prefs = json.dumps(dict(still=still, sound=False, big=big))
    page.add_init_script("localStorage.setItem('shangnanze.2030.pref.1'," + json.dumps(prefs) + ")")
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_selector('.titlebox')
    page.evaluate('''([cold,reserve,zone])=>{
      let s=W.create(2030,cold?'ice':'start')
      if(!cold){
        for(const item of ['bag','tool','cup'])s=W.step(s,'take',item).s
        s=W.step(s,'leave').s
      }
      if(zone!==null)s.loc=zone
      if(reserve){
        s.subs.jobs={tier:2,until:s.t+W.D}
        for(const j of W.orders(s)){
          if(j.from===s.loc||j.pro)continue
          const result=W.step(s,'reserve',j.id,'remote')
          if(result.s.job){s=result.s;break}
        }
      }
      if(!W.validSave(s))throw Error('Invalid QA fixture')
      localStorage.setItem('shangnanze.2030.game.2',JSON.stringify(s))
    }''', [cold, reserve, zone])
    page.reload(wait_until='domcontentloaded')
    page.locator('[data-go=continue]').click()
    page.wait_for_selector('.atlas.board')
    page.wait_for_timeout(650)

def inspect(page, name):
    info = page.evaluate('''()=>{
      const buttons=[...document.querySelectorAll('#scene:not([inert]) button')].filter(n=>n.offsetWidth&&n.offsetHeight)
      const missing=buttons.flatMap(e=>{
        const a=e.getBoundingClientRect(),x=(a.left+a.right)*.5,y=(a.top+a.bottom)*.5
        const at=document.elementFromPoint(x,y)
        return e.contains(at)&&a.left>=-1&&a.right<=innerWidth+1&&a.top>=-1&&a.bottom<=innerHeight+1?[]:
          [[e.dataset.go||e.dataset.layer||e.dataset.camera,Math.round(x),Math.round(y),at?.closest('button')?.dataset?.go]]
      })
      return {pins:buttons.filter(n=>n.matches('.pin')).map(n=>+n.dataset.zone),buttons:buttons.length,missing,
        active:document.activeElement?.dataset?.go,warning:!!document.querySelector('.incident-btn'),target:!!document.querySelector('[data-camera=target]')}
    }''')
    verify(not info['missing'] and len(info['pins']) > 0, name + ' ' + str(info))
    results[name] = info
    return info

def street(page, name):
    info = page.evaluate('''()=>{
      const lot=document.querySelector('.ds-street').getBoundingClientRect()
      const choices=document.querySelector('.site-grid').getBoundingClientRect()
      const doors=[...document.querySelectorAll('.av-road button')]
      const frame=document.querySelector('.sheet').getBoundingClientRect()
      return {doors:doors.length,visible:doors.filter(e=>{
        const box=e.getBoundingClientRect()
        return e.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))
      }).length,overlap:lot.bottom-choices.top,within:choices.bottom<=frame.bottom}
    }''')
    verify(info['doors'] == 6 and info['visible'] == 6 and info['overlap'] < 1, name + ' ' + str(info))
    results[name] = info

def map_control(page, key):
    if page.locator('.map-more').is_visible():
        page.locator('.map-more').click()
        page.locator(f'[data-go="map:{key}"]').click()
    elif key.startswith('layer:'):
        page.locator(f'[data-layer="{key.split(":")[1]}"]').click()
    else:
        page.locator(f'[data-camera="{key}"]').click()

def screens(browser):
    for kind in ['regular', 'cold', 'large']:
        page = browser.new_page(viewport={'width': 1280, 'height': 800}, reduced_motion='reduce' if kind == 'large' else 'no-preference')
        start(page, still=kind == 'large', big=kind == 'large', cold=kind == 'cold', reserve=kind == 'large')
        for w, h in [(320,568),(360,640),(390,844),(412,915),(640,400),(667,375),(768,1024),(960,610),(1024,768),(1080,682),(1280,800),(1536,864)]:
            name = kind + '-' + str(w)
            page.set_viewport_size({'width': w, 'height': h})
            map_control(page, 'home')
            page.wait_for_timeout(100)
            info = inspect(page, name)
            if kind == 'large':
                verify(info['target'], name+' missing target')
                map_control(page, 'target')
                verify(page.locator('.pin.target').count()==1,name+' hidden target')
                map_control(page, 'home')
            if w in [320,390,640,1024,1280] or info['missing']:
                page.screenshot(path=dest / (name + '.png'))
            if w in [320,640,960,1280]:
                map_control(page, 'layer:1')
                inspect(page, name + '-jobs')
                map_control(page, 'layer:0')
                page.locator('.dockbtn').first.click()
                page.wait_for_timeout(380)
                street(page, name + '-street')
                if kind == 'large':
                    running = page.evaluate("()=>document.getAnimations().filter(e=>e.effect?.target?.closest('.atlas,.av-road')).map(e=>e.animationName)")
                    verify(not running, name + ' motion ' + str(running))
                page.screenshot(path=dest / (name + '-street.png'))
                page.locator('.sheet [data-go=close]').click()
            print(name, len(info['pins']), info['warning'], info['target'], flush=True)
        if kind == 'regular':
            for w,h in [(320,568),(640,400),(1280,800)]:
                page.set_viewport_size({'width':w,'height':h})
                page.evaluate('''()=>{
                    const s=JSON.parse(localStorage.getItem('shangnanze.2030.game.2'))
                    const name=W.zones[s.loc][0]
                    try{
                      W.zones[s.loc][0]='Northbank Industrial Estate'
                      document.querySelector('.atlas').outerHTML=Atlas.view(s)
                      Atlas.mount(s)
                    }finally{W.zones[s.loc][0]=name}
                }''')
                map_control(page, 'home')
                page.wait_for_timeout(160)
                inspect(page,'latin-'+str(w))
                verify('Northbank Industrial Estate' in page.locator('.pin.here').get_attribute('aria-label'),'Latin name accessible')
                page.screenshot(path=dest / ('latin-'+str(w)+'.png'))
        page.close()

sampler = '''()=>{
  window.trace=[]
  window.part='idle'
  function frame(t){
    const pin=document.querySelector('.atlas .pin.here')
    const pawn=document.querySelector('.av-pawn')
    const road=pawn?.parentNode?.getBoundingClientRect()
    const box=pawn?.getBoundingClientRect()
    const position=box?(box.x+box.width*.5-road.x)/road.width:null
    const tr=new DOMMatrixReadOnly(getComputedStyle(document.querySelector('#art')).transform)
    trace.push([part,Math.round(t),tr.e,tr.f,tr.a,position,pin?.getBoundingClientRect().x??null])
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}'''

def summarize(trace, tag):
    result = {}
    for mark, col, sign, minimum in [('drag', 2, -1, 32),('out',5,1,.5),('back',5,-1,.5)]:
        frames = [r for r in trace if r[0] == mark and r[col] is not None]
        ts = [b[1]-a[1] for a,b in zip(frames,frames[1:])]
        delta = [(b[col]-a[col])*sign for a,b in zip(frames,frames[1:])]
        verify(len(ts) > 3 and min(delta) > -.002 and sum(delta) > minimum, tag + ' ' + mark + ' trajectory ' + str(delta[:16]))
        if ts:
            result[mark] = {'frames':len(frames), 'medianMs':statistics.median(ts), 'maxMs':max(ts),
                            'distance':round(sum(delta),3),'maxStep':round(max(delta),3)}
    results[tag] = result
    print(tag, result, flush=True)

def motion(browser, mobile, record):
    vp = {'width':390,'height':844} if mobile else {'width':1280,'height':800}
    tag = ('touch' if mobile else 'mouse') + ('-video' if record else '-live')
    opts = dict(viewport=vp, has_touch=mobile, is_mobile=mobile, device_scale_factor=(.75 if mobile else .5) if record else 1)
    if record:
        opts.update(record_video_dir=dest, record_video_size={'width':292,'height':632} if mobile else {'width':640,'height':400})
    context = browser.new_context(**opts)
    page = context.new_page()
    start(page)
    page.evaluate(sampler)
    def mark(name):
        page.evaluate('n=>{window.part=n;return new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))}',name)
    def wait_walk():
        page.evaluate('''async()=>{
          const animations=document.querySelector('.av-pawn').getAnimations()
          await Promise.allSettled(animations.map(a=>a.finished))
          await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
        }''')
    def press(selector):
        el=page.locator(selector).first
        if mobile:
            el.tap()
        else:
            el.click()
        page.wait_for_timeout(240)
    for layer in [1,2,3,4,0]:
        if mobile:
            press('.map-more')
            press('[data-go="map:layer:'+str(layer)+'"]')
        else:
            press('button[data-layer="'+str(layer)+'"]')
        inspect(page,tag+'-layer'+str(layer))
    page.screenshot(path=dest / (tag + '-before.png'))
    if mobile:
        cdp=context.new_cdp_session(page)
        def event(kind,*points):
            cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i+1} for i,(x,y) in enumerate(points)]})
    scale=lambda:page.evaluate("()=>new DOMMatrixReadOnly(getComputedStyle(document.querySelector('#art')).transform).a")
    k=scale()
    mark('zoom')
    if mobile:
        event('touchStart',(135,400),(255,400))
        for j in range(1,13):
            event('touchMove',(135-5*j,400),(255+5*j,400))
        event('touchEnd')
    else:
        page.mouse.move(534,380)
        page.mouse.wheel(0,-400)
    page.wait_for_timeout(380)
    verify(scale()>k,tag+' zoom')
    mark('drag')
    if mobile:
        event('touchStart',(295,404))
        for j in range(1,19):
            event('touchMove',(295-11*j,404-5*j))
        event('touchEnd')
    else:
        page.mouse.move(620,435)
        page.mouse.down()
        page.mouse.move(315,314,steps=26)
        page.mouse.up()
    page.wait_for_timeout(260)
    mark('return')
    verify(page.locator('.sheet').count()==0,tag+' drag opened sheet')
    if mobile:
        press('.map-more')
        press('[data-go="map:home"]')
    else:
        press('[data-camera=home]')
    if not mobile:
        page.locator('.pin.here').focus()
        for key in ['ArrowRight','ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home']:
            page.keyboard.press(key)
            page.wait_for_timeout(110)
            verify(page.evaluate("()=>document.activeElement.matches('.pin')"),tag+' '+key+' focus')
        page.keyboard.press('m')
        verify(page.locator('.am-list-row').count()==24,tag+' directory')
        page.keyboard.press('Escape')
    press('.pin.here')
    page.wait_for_timeout(720)
    press('.av-road [data-go="site:0"]')
    page.wait_for_timeout(430)
    wait_walk()
    mark('out')
    press('.av-road [data-go="site:5"]')
    wait_walk()
    mark('back')
    press('.av-road [data-go="site:0"]')
    wait_walk()
    mark('close')
    street(page,tag+'-venues')
    page.screenshot(path=dest / (tag + '-street.png'))
    press('.sheet [data-go=close]')
    page.wait_for_timeout(220)
    inspect(page,tag+'-closed')
    trace=page.evaluate('()=>window.trace')
    (dest / (tag+'.json')).write_text(json.dumps(trace))
    summarize(trace,tag)
    video=page.video if record else None
    context.close()
    if video:
        Path(video.path()).replace(dest / (tag+'.webm'))

if __name__ == "__main__":
    with sync_playwright() as runtime:
        browser=runtime.chromium.launch(executable_path=which('chromium'),args=['--disable-gpu'])
        try:
            if args.mode in ['screens','all']:
                screens(browser)
            for record in [False,True]:
                if args.mode in ['all', 'video' if record else 'motion']:
                    for mobile in [False,True]:
                        motion(browser,mobile,record)
        finally:
            browser.close()
            server.shutdown()
            (dest / 'report.json').write_text(json.dumps({'errors':errors,'checks':results},ensure_ascii=False,indent=2))
    assert not errors, errors
