import argparse
from art_module import mount
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--out', type=Path, required=True)
parser.add_argument('--mode', choices=['all', 'frames', 'video', 'quick', 'live', 'film'], default='all')
parser.add_argument('--chromium', type=str)
args = parser.parse_args()
dest=args.out.resolve()
dest.mkdir(parents=True,exist_ok=True)
game=Path(__file__).resolve().parent.parent/'game'
dur=4320
states = [0,260,660,960,1160,1320,1410,1600,1760,1870,2070,2190,2300,2430,2540,2630,2890,3180,3490,3800,3920,4070,4320]

def prepare(page):
    page.route('http://127.0.0.1/',lambda r:r.fulfill(content_type='text/html',body='<meta charset="UTF-8"><main id="scene"></main>'))
    page.route('http://127.0.0.1/fonts/*.woff2',lambda r:r.fulfill(path=game/'fonts'/r.request.url.split('/')[-1]))
    page.goto('http://127.0.0.1/')
    page.add_style_tag(path=str(game/'base.css'))
    page.add_style_tag(path=str(game/'eviction.css'))
    mount(page, 'eviction')
    page.evaluate("()=>document.fonts.load('16px \"Fusion Pixel SC\"')")

def fixture(page,items,stop):
    page.evaluate('''([items,stop])=>{
      const s={items}
      const before=JSON.stringify(s)
      document.getElementById('scene').innerHTML=Eviction.view(s)
      if(JSON.stringify(s)!==before)throw Error('scene wrote state')
      if(stop)for(const a of document.getAnimations()){a.pause();a.currentTime=0}
    }''',[items,stop])
    assert bool(page.locator('.ev-cup').count())==items.get('cup',False)
    assert bool(page.locator('.ev-glove').count())==items.get('gloves',False)
    assert bool(page.locator('.ev-form').count())!=items.get('gloves',False)
    assert bool(page.locator('.ev-tape').count())!=items.get('cup',False)

def probe(page,t):
    return page.evaluate('''ms=>{
      for(const a of document.getAnimations())a.currentTime=ms
      const el=document.querySelector('.ev-cast').firstElementChild
      const record={}
      for(const name of ['hero','parcel','notice','cup','tape','glove','form']){
        const item=el.querySelector('.ev-'+name)
        if(!item)continue
        const point=item.getScreenCTM()
        const pos=el.getScreenCTM().inverse().multiply(point)
        record[name]=[+pos.e.toFixed(1),+pos.f.toFixed(1),Math.round(point.e),Math.round(point.f)]
      }
      return record
    }''',t)

def frames(browser):
    result={}
    dims=[(1280,800),(390,844),(320,568),(667,375)]
    for w,h in dims:
        page=browser.new_page(viewport={'width':w,'height':h},reduced_motion='no-preference')
        prepare(page)
        items={'cup':True,'gloves':True} if w in [390,667] else {}
        fixture(page,items,True)
        times=([0,1320,1760,4320] if args.mode=='quick' else states) if w in [1280,390] else [1760,4320]
        for ms in times:
            point=probe(page,ms)
            key=str(w)+'-'+str(ms).zfill(4)
            result[key]=point
            page.screenshot(path=dest/(key+'.png'))
            print(key,point['hero'],point['parcel'],flush=True)
            for name in ['hero','parcel','notice']:
                x,y=point[name][2:]
                assert 0<x<w and 0<y<(h*.74 if w<h else h*.8),key
        assert result[key]['hero'][:2]==[43,0]
        assert result[key]['parcel'][:2]==[62,-27]
        page.emulate_media(reduced_motion='reduce')
        fixture(page,items,False)
        assert page.evaluate('document.getAnimations().length')==0
        assert probe(page,0)==result[key]
        page.close()
    (dest/'positions.json').write_text(json.dumps(result))

def film(browser):
    page=browser.new_page(viewport={'width':960,'height':600})
    prepare(page)
    fixture(page,{'cup':True,'gloves':True},True)
    for ms in range(0,dur+1,40):
        probe(page,ms)
        page.screenshot(path=dest/('still-%03d.png' % (ms // 40)))
    page.close()

def video(browser,record=True):
    for w,h in [(1280,800),(390,844)]:
        opts={'viewport':{'width':w,'height':h}}
        if record:opts.update(record_video_dir=dest,record_video_size={'width':w,'height':h})
        ctx=browser.new_context(**opts)
        page=ctx.new_page()
        prepare(page)
        fixture(page,{'cup':True,'gloves':True} if w<500 else {},True)
        trace=page.evaluate('''()=>{
          const a=document.querySelector('.ev-hero').getAnimations()[0]
          const samples=[]
          for(const x of document.getAnimations()){x.currentTime=0;x.play()}
          function frame(){
            samples.push(Math.round(a.currentTime))
            if(a.playState==='running')requestAnimationFrame(frame)
          }
          requestAnimationFrame(frame)
          return Promise.all(document.getAnimations().map(a=>a.finished)).then(()=>samples)
        }''')
        (dest/('time-'+str(w)+'.json')).write_text(json.dumps(trace))
        print(w,len(trace),trace[:16],flush=True)
        page.wait_for_timeout(300)
        rec=page.video
        page.close()
        ctx.close()
        if record:
            rec.save_as(dest/('eviction-'+str(w)+'.webm'))
            rec.delete()

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=args.chromium)
    if args.mode in ['all','frames','quick']:frames(b)
    if args.mode in ['all','video']:video(b)
    if args.mode=='film':film(b)
    if args.mode=='live':video(b,False)
    b.close()
