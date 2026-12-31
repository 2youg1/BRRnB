from drive_play import finish_driving
from salvage_play import resale_pan
import argparse
import functools
import http.server
import json
import pathlib
import re
import shutil
import subprocess
import tempfile
import threading

from playwright.sync_api import sync_playwright, Error as BrowserError

root = pathlib.Path(__file__).resolve().parents[1]
fixture = """
const { W, Supply, Rhinitis, Workload } = require('./tools/game.ts').runtime
const step=(s,...cmd)=>{
 const r=W.step(s,...cmd)
 if(r.error)throw Error(cmd+' '+r.error)
 return r.s
}
const office=W.create(2030), city=step(office,'leave')
const resold=structuredClone(city)
Object.assign(resold,{t:4*W.D+10*W.H,loc:4,lastRest:4*W.D+10*W.H,lastMeal:4*W.D+10*W.H})
Supply.tick(resold)
const member=structuredClone(city)
for(const k of Object.keys(W.apps))member.subs[k]={tier:3,until:member.t+7*W.D}
const queue=step(city,'reserve',W.orders(city).find(j=>j.from===city.loc&&!j.pro&&j.count).id,'local')
const school=structuredClone(city)
school.pages={s01:school.t}
const tasks=step(city,'clockin',0)
const journey=step(city,'travel',4)
const clinic=structuredClone(city)
clinic.t=8*W.D+10*W.H
clinic.lastRest=clinic.lastMeal=clinic.t
Rhinitis.tick(clinic,{...W,note(){}})
clinic.rhinitis.scene=0
const ticket=structuredClone(clinic)
ticket.rhinitis.scene=1
const unfolded=structuredClone(clinic)
unfolded.rhinitis.scene=2
const neighbor=step(city,'meet',12,0)
const ice=W.create(2030,'ice')
const night=structuredClone(ice)
night.t+=12*W.H
const blocked={...structuredClone(city),t:night.t,loc:2,lastMeal:night.t,lastRest:night.t}
blocked.p.charge=0
Supply.tick(blocked)
const walk=require('./tools/motors-service.js').hand(city,'sell')
const checked=require('./tools/shelter-service.js').play({...structuredClone(city),loc:2},'winter','register').s
const helpful=step(step(city,'aiPlan','c'),'ask','c',{id:'n01',text:'在哪能泡这碗面？'})
const frank=step(step(city,'aiPlan','m'),'ask','m',{text:'下班了，陪我说会儿话。'})
const scenes={office,city,resold,member,school,queue,tasks,journey,clinic,ticket,neighbor,lottery:resold,kit:city,night,blocked,walk,checked,assistant:city,helpful,frank}
const at=5*W.D+11*W.H
scenes.complication={...structuredClone(city),t:at,empty:3,lastRest:at-23*W.H,lastMeal:at-16*W.H,chill:90,thirst:91,
workload:{...Workload.create(),back:57,at,last:at},complications:{at,first:at-50*W.H,alarm:at-14*W.H,risk:99,visit:-1,noted:4}}
Supply.tick(scenes.complication)
scenes.unfolded=unfolded
for(const [k,s] of Object.entries(scenes))if(!W.validSave(s))throw Error('Invalid scene '+k)
console.log(JSON.stringify(scenes))
"""
panes = {
    "city": "atlas area:0 building:0:0 building:0:2 jobs trade:0 trade:4 dispatch academy order:1-lock-0:local vendor vendor:courier vendor:freight vendor:taxi vendor:noodles market resale garage motors motorpool energy parking cargo cabin retrofit supply pantry kitchen care rest winter benefits diet grid:0 aisle:shop aisle:mart aisle:market aisle:takeout aisle:orders stalls vitals weather ribbon hub:8:4 contacts:0:zone person:0 issues settings credits items wallet phone plans plan:jobs:7 battery receipts radio time history curb".split(),
    "office": ["drawer:locker","items"],
    "opening": ["setup"],
    "ticket": ["ticket"],
    "unfolded": ["ticket"],
    "complication": ["care","vitals"],
    "lottery": ["building:4:3","lottery"],
    "kit": ["rest","care","items","time","winter","resale"],
    "night": ["rest","care","winter"],
    "walk": ["rest","items"],
    "blocked": ["winter","rest","time","care"],
    "checked": ["winter"],
    "assistant": ["assistant","kitchen"],
    "helpful": ["assistant:n01"],
    "frank": ["assistant"],
    "neighbor": ["reply:12:meet"],
    "member": ["jobs", "trade:4", "aisle:online", "diet:body", "weather:info", "vitals:body"] + ["app:"+k for k in ("jobs","body","shop","fun","bank","info")],
    "school": ["pages", "leaf:s01", "shelf"],
    "queue": ["job"],
    "clinic": ["nose"],
    "tasks": ["shift","care"],
    "journey": ["journey"]
}
essential = "jobs trade:0 trade:4 dispatch vendor vendor:courier vendor:freight vendor:taxi vendor:noodles academy resale building:0:0 building:0:2 building:4:3 lottery order:1-lock-0:local job shift".split()
metrics = """
()=>{
 const root=document.querySelector('.sheet')||document.querySelector('#scene')
 const scroll=root.querySelector('.scroll')||root
 const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'
 const actions=[...root.querySelectorAll('button,summary,input,select,a[href]')].filter(visible)
 const name=e=>e.dataset.go||e.getAttribute('aria-label')||e.innerText?.slice(0,18)
 const limits=scroll.getBoundingClientRect()
 const overflow=actions.filter(e=>{
  const b=e.getBoundingClientRect()
  return b.left<limits.left-2||b.right>limits.right+2
 })
 const tiny=actions.filter(e=>e.getBoundingClientRect().height<38&&!e.disabled)
 return {title:root.querySelector('h2')?.textContent,actions:actions.map(name),height:scroll.scrollHeight,
  x:Math.max(0,scroll.scrollWidth-scroll.clientWidth),outside:overflow.map(name),tiny:tiny.map(name),
  focus:name(document.activeElement),motion:root.getAnimations({subtree:true}).map(a=>a.animationName||'WAAPI')}
}
"""
inject = """
route=>{
 const b=document.createElement('button')
 b.dataset.go='nav:'+route
 document.body.append(b)
 b.click()
 b.remove()
}
"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def inventory():
    folder = root / "src"
    panels = (folder / "panels.ts").read_text()
    chunk = panels[panels.index("function pane("):]
    cases = re.findall(r"(?:case\s+|type\s*===\s*)'(\w+)'", chunk)
    ui = (folder / "ui.ts").read_text()
    nav = ui[ui.index("const nav ="):ui.index("const ask =")]
    cases.extend(re.findall(r"\bk\s*===\s*'(\w+)'", nav))
    for module, table in (("Kitbag", "titles"), ("Folio", "books")):
        if module + ".handles(type)" in chunk:
            source = (folder / (module.lower() + ".ts")).read_text()
            names = re.search(r"const " + table + r"\s*=\s*\{([^}]*)\}", source)
            if not names:
                raise ValueError(f"找不到 {module}.{table} 的页面清单")
            cases.extend(re.findall(r"(?:^|,)\s*(\w+):", names[1]))
    if "venueViews.get(type)" in chunk:
        venues = (folder / "venues.ts").read_text()
        cases.extend(re.findall(r"^\s+(\w+):\s*\{\s*module:", venues, re.MULTILINE))
    callers = {}
    for path in sorted(folder.glob("*.ts")):
        source = path.read_text()
        targets = set(re.findall(r"nav:(\w+)", source))
        if path.name == "stage-views.ts":
            dock = source.partition('<div class="dock">')[2].partition(".map(")[0]
            targets.update(re.findall(r"\['(\w+)(?:'|:)", dock))
        for key in targets:
            callers.setdefault(key, []).append(path.name)
    return {key: callers.get(key, []) for key in cases}


def run(args):
    target = args.out.resolve()
    only = args.only.split(",") if args.only else []
    web = args.web.resolve()
    if not (web/"game.js").exists():
        raise SystemExit("请指定已构建且包含 game.js 的网页目录")
    if target.is_relative_to(web):
        raise SystemExit("请把录像与结果放在网页目录之外")
    target.mkdir(exist_ok=True, parents=True)
    print(target, flush=True)
    states = json.loads(subprocess.check_output(["node","-e",fixture], cwd=root))
    app = http.server.ThreadingHTTPServer(("127.0.0.1",0), functools.partial(Handler,directory=web))
    threading.Thread(target=app.serve_forever, daemon=True).start()
    url = "http://127.0.0.1:"+str(app.server_port)+"/index.html"
    results = {"inventory":inventory(),"screens":[],"errors":[],"recordings":[],"sound":{}}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.browser, headless=True)
        for dims in args.sizes.split(","):
            width,height,scale = [int(i) for i in (dims+"x100").split("x")[:3]]
            prefix = f"{width}x{height}-{scale}"
            print(prefix, flush=True)
            def context(movie=False):
                capture = {"record_video_dir":str(target/"motion"),"record_video_size":{"width":width,"height":height}} if movie else {}
                return browser.new_context(viewport={"width":width,"height":height}, has_touch=width<700, reduced_motion="no-preference" if movie and not args.still else "reduce",**capture)
            def page_for(ctx,key,movie=False):
                page = ctx.new_page()
                page.set_default_timeout(12000)
                page.on("pageerror",lambda e:results["errors"].append([prefix,key,e.message[:250]]))
                options = json.dumps(dict(sound=bool(args.sound and movie),still=bool(args.still or not movie)))
                page.add_init_script("if(!sessionStorage.seeded){sessionStorage.seeded='yes';localStorage.setItem('shangnanze.2030.game.2',"+json.dumps(json.dumps(states.get(key,states['city'])))+");localStorage.setItem('shangnanze.2030.pref.1',"+json.dumps(options)+")}")
                page.goto(url,wait_until="domcontentloaded",timeout=45000)
                page.evaluate("n=>document.documentElement.style.fontSize=n+'%'",scale)
                if movie:
                    page.evaluate("""()=>{
                     window.qaSounds={touch:[],buffers:0}
                     const f=window.Foley
                     window.Foley={...f,touch(...args){window.qaSounds.touch.push(args[0]);return f.touch(...args)}}
                     const begin=AudioBufferSourceNode.prototype.start
                     AudioBufferSourceNode.prototype.start=function(...args){window.qaSounds.buffers++;return begin.apply(this,args)}
                    }""")
                page.locator('[data-go="continue"]').click()
                page.evaluate("()=>document.fonts.ready")
                return page
            def save(page,key,route,method="fixture"):
                data=page.evaluate(metrics)
                file=prefix+"-"+key+"-"+route.replace(":","-")+".png"
                page.screenshot(path=target/file,timeout=20000)
                data.update(dict(route=route,state=key,file=file,mode=method,screen=prefix))
                results["screens"].append(data)
            ctx=context()
            for key,routes in panes.items():
                if only and key not in only:continue
                if not only and key=="kit":continue
                selected=routes if args.all or only else [r for r in routes if r in essential]
                if not selected: continue
                page=page_for(ctx,key)
                for route in selected:
                    try:
                        if route not in ("shift","journey","ticket"):
                            page.evaluate(inject,route)
                        page.wait_for_timeout(85)
                        save(page,key,route)
                        close=page.locator('.sheet header [data-go="close"]')
                        if close.count():close.first.evaluate("e=>e.click()")
                    except BrowserError as e:
                        results["errors"].append([prefix,key,route,str(e)[:170]])
                page.close()
            ctx.close()
            if args.video:
                for key in ["city","resold","lottery","kit"]:
                    if only and key not in only:continue
                    ctx=context(True)
                    page=page_for(ctx,key,True)
                    thumb=width<700
                    def activate(el,delay=520):
                        el.scroll_into_view_if_needed()
                        if thumb: el.tap()
                        else:
                            el.focus()
                            el.press("Enter")
                        page.wait_for_timeout(delay)
                    def route(go,delay=520):
                        activate(page.locator('[data-go="'+go+'"]:visible').first,delay)
                    try:
                        page.wait_for_timeout(420)
                        if key=="kit":
                            for go in ["nav:items","nav:care","care:water"]:
                                route(go)
                            save(page,key,"water",'touch' if thumb else 'keyboard')
                            for go in ["waterpost:place:warm", *["waterpost:pour:110"]*3, "waterpost:serve", "waterpost:leave"]:
                                route(go)
                            if not page.locator('[data-go="nav:time"]:visible').count():
                                route("nav:maptools")
                            route("nav:time")
                            route("walk:block")
                            finish_driving(page, route)
                            route("close")
                            route("nav:rest")
                            route("nav:winter")
                            save(page,key,"desk",'touch' if thumb else 'keyboard')
                        elif key=="resold":
                            page.evaluate(inject,'resale')
                            activate(page.locator('[data-rs-jump="1"]'))
                            q=page.locator('.rs-card').filter(has_text='便携炒锅')
                            activate(q.locator('summary'))
                            route("resale:contact:1107",760)
                            def capture(action):
                                save(page,key,action,'touch' if thumb else 'keyboard')
                            capture('contact')
                            route('nav:salvage:1107')
                            resale_pan(page,lambda el:activate(el,110),thumb,capture)
                        elif key=="lottery":
                            page.evaluate(inject,'building:4:3')
                            page.wait_for_timeout(530)
                            route("nav:lottery")
                            route("lottery:choose:1" if thumb else "lottery:choose:4")
                            route("lotteryview:hold:mobile")
                            route("lottery:pay:mobile")
                            storage="()=>localStorage.getItem('shangnanze.2030.game.2')"
                            issued=json.loads(page.evaluate(storage))
                            if not issued.get("lottery",{}).get("open"):raise BrowserError("未存入待验票")
                            money=page.locator('.hud [data-go="nav:wallet"]')
                            if money.is_visible():raise BrowserError("揭票前余额可见")
                            save(page,key,'issued','touch' if thumb else 'keyboard')
                            route("lottery:spread")
                            route("lottery:tool:coin")
                            foil=page.locator('[data-lo="foil"]')
                            if thumb:
                                box=foil.bounding_box()
                                session=ctx.new_cdp_session(page)
                                for i in range(12):
                                    point={"x":box["x"]+(.06+.08*i)*box["width"],"y":box["y"]+box["height"]*.5}
                                    session.send("Input.dispatchTouchEvent",{"type":"touchMove" if i else "touchStart","touchPoints":[point]})
                                    page.wait_for_timeout(36)
                                session.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
                            else:
                                foil.focus()
                                for i in range(10):
                                    if not foil.count():break
                                    page.keyboard.press("Space")
                            page.wait_for_timeout(480)
                            if foil.count():raise BrowserError("票面未能刮开")
                            if not thumb and not page.locator('[data-lo="mark0"]:focus').count():
                                raise BrowserError("揭票后焦点离开票面")
                            if json.loads(page.evaluate(storage))["l"]!=issued["l"]:
                                raise BrowserError("刮开后重复结算")
                            save(page,key,'revealed','touch' if thumb else 'keyboard')
                            target=page.locator('[data-lo="ticket"]').get_attribute("aria-label").split()[1]
                            match=next((i for i in range(3) if page.locator(f'[data-lo="mark{i}"]').get_attribute("aria-label")=="圈 "+target),3)
                            route("lottery:mark:"+str(match))
                            route("lottery:claim")
                            stored=page.evaluate(storage)
                            receipt=page.locator(".lo-hot").inner_text()
                            if not page.locator('[data-lo="stub"]').count():raise BrowserError("未收到票根")
                            results["sound"][prefix+"-"+key+"-issued"]=page.evaluate("window.qaSounds")
                            page.reload(wait_until="domcontentloaded",timeout=45000)
                            page.locator('[data-go="continue"]').click()
                            save(page,key,'reloaded','touch' if thumb else 'keyboard')
                            if page.evaluate(storage)!=stored or foil.count() or page.locator(".lo-hot").inner_text()!=receipt:
                                raise BrowserError("读档重看不一致")
                            activate(page.locator('[data-lo="stub"]'))
                            if not money.is_visible():raise BrowserError("离开后余额未恢复")
                            if json.loads(page.evaluate(storage))["l"]!=json.loads(stored)["l"]:
                                raise BrowserError("收票根重复兑付")
                        else:
                            page.evaluate(inject,'jobs')
                            page.wait_for_timeout(620)
                            filters=page.locator('[data-wd-filter]')
                            if filters.count()>1:
                                activate(filters.nth(1))
                                activate(filters.first)
                            route('nav:trade:0')
                            route('nav:dispatch')
                            page.keyboard.press("Escape")
                            page.wait_for_timeout(540)
                            page.keyboard.press("Escape")
                            page.wait_for_timeout(570)
                            route('nav:vendor')
                            route('nav:vendor:courier')
                            page.keyboard.press("Escape")
                            page.wait_for_timeout(510)
                            page.evaluate(inject,'order:1-lock-0:local')
                            page.wait_for_timeout(590)
                            route('reserve:1-lock-0:local')
                            save(page,key,'reserved','touch' if thumb else 'keyboard')
                        page.wait_for_timeout(680)
                    except BrowserError as e:
                        results["errors"].append([prefix,key,"movie",str(e)[:200]])
                        save(page,key,'failed','movie')
                    if key!="lottery":
                        results["sound"][prefix+"-"+key]=page.evaluate("window.qaSounds")
                    clip=page.video
                    ctx.close()
                    file=prefix+"-"+key+".webm"
                    clip.save_as(target/file)
                    clip.delete()
                    results["recordings"].append(file)
                    if shutil.which("ffmpeg"):
                        fps=4
                        if shutil.which("ffprobe"):
                            duration=subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",str(target/file)]).strip()
                            if duration and duration!=b"N/A":fps=min(4,63/max(float(duration),1))
                        subprocess.run(["ffmpeg","-loglevel","error","-y","-i",str(target/file),"-vf",f"fps={fps},scale=218:-1,tile=8x8:padding=2","-frames:v","1",str(target/(file+".jpg"))],check=True)
            (target/"report.json").write_text(json.dumps(results, ensure_ascii=False, indent=2))
        browser.close()
    app.shutdown()
    print(len(results["screens"]),"frames,",len(results["recordings"]),"videos,",len(results["errors"]),"errors")
    for error in results["errors"]:print(error)
    if results["errors"]:raise SystemExit(1)


if __name__=="__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--web",type=pathlib.Path,required=True)
    cli.add_argument("--out",type=pathlib.Path)
    cli.add_argument("--sizes",default="320x568,390x844,1280x800,320x568x200")
    cli.add_argument("--only",default="")
    cli.add_argument("--browser",default=shutil.which("chromium"))
    for flag in ["all","video","still","sound"]:cli.add_argument("--"+flag,action="store_true")
    options=cli.parse_args()
    if options.out is None:options.out=pathlib.Path(tempfile.mkdtemp(prefix="street-screens-"))
    run(options)
