import json
import runpy
from pathlib import Path
from playwright.sync_api import sync_playwright

host = runpy.run_path(str(Path(__file__).with_name('atlas-browser.py')))
dest = host['dest']
mode = host['args'].mode
verify = host['verify']

def press(page,cmd):
    button=page.locator('button[data-go="'+cmd+'"]:not([inert] *)').first
    button.click()
    page.wait_for_timeout(220)

def enter(page,z=8,cold=False,big=False):
    host['start'](page, zone=z, cold=cold, big=big, still=big)
    page.locator('.dockbtn').first.click()
    page.locator('.towerlink').click()
    page.wait_for_selector('.ta-cutaway svg')
    page.wait_for_timeout(370)

def check(page,tag):
    box=page.evaluate('''()=>{
      const scroll=document.querySelector('.hub .scroll')
      const art=document.querySelector('.ta-cutaway').getBoundingClientRect()
      const rows=Array.from(document.querySelectorAll('.floorline'))
      const errors=[]
      for(const [i,el] of rows.entries()){
        const rect=el.getBoundingClientRect()
        const height=art.height*44/246
        const y=art.top+art.height*(20+44*i+22)/246
        const at=document.elementFromPoint(art.left+art.width*.68,y)
        if(rect.height<40||Math.abs(rect.top+rect.height*.5-y)>3||!el.contains(at))errors.push([i,rect.height,rect.top,y])
      }
      return {floors:rows.length,missing:errors,overflow:scroll.scrollWidth-scroll.clientWidth,
        selected:document.querySelector('.floorline.selected')?.dataset.go,actions:document.querySelector('.ta-actions').innerText.slice(0,90)}
    }''')
    print(tag,box,flush=True)
    verify(box['floors']==5 and not box['missing'] and box['overflow']<=1,tag+' '+str(box))
    page.screenshot(path=dest/(tag+'.png'))
    return box

def sizes(browser):
    for z,big,cold in [(8,False,False),(10,True,True)]:
        page=browser.new_page(viewport={'width':1280,'height':800},reduced_motion='reduce' if big else 'no-preference')
        enter(page,z,cold,big)
        for w,h in [(1280,800),(320,568),(390,844),(768,1024),(1024,768)]:
            page.set_viewport_size({'width':w,'height':h})
            page.wait_for_timeout(200)
            check(page,'house-'+str(z)+'-'+str(w))
        if big:
            verify(not page.evaluate("()=>document.querySelector('.ta-picture').getAnimations({subtree:true}).length"),'reduced motion')
        page.close()

def journey(browser, mobile, video):
    vp={'width':390,'height':844} if mobile else {'width':1280,'height':800}
    tag='stairs-'+('touch' if mobile else 'mouse')+('-video' if video else '-live')
    opts=dict(viewport=vp,is_mobile=mobile,has_touch=mobile,device_scale_factor=.75 if video else 1)
    if video:
        opts.update(record_video_dir=dest,record_video_size={'width':292,'height':632} if mobile else {'width':720,'height':450})
    ctx=browser.new_context(**opts)
    page=ctx.new_page()
    enter(page)
    page.evaluate('''()=>{
       window.pathQA=[]
       function frame(t){
         const art=document.querySelector('.ta-picture')
         const el=art?.querySelector('.ta-person')
         if(el){
           const box=art.getBoundingClientRect()
           const pt=el.getScreenCTM()
           pathQA.push([Math.round(t),el.closest('.ta-pass').getAttribute('class'),(pt.e-box.x)*352/box.width,(pt.f-box.y)*246/box.height])
         }
         requestAnimationFrame(frame)
       }
       requestAnimationFrame(frame)
    }''')
    press(page,'floor:1:lift')
    page.wait_for_timeout(830)
    if mobile:
        page.locator('[data-go="chooseFloor:8:4"]').tap()
    else:
        page.locator('.floorline.selected').focus()
        for _ in range(3):
            page.keyboard.press('ArrowUp')
        verify(page.evaluate("()=>document.activeElement.dataset.go==='chooseFloor:8:4'"),tag+' keyboard selection')
        page.keyboard.press('Enter')
    page.wait_for_timeout(350)
    press(page,'floor:4:lift')
    page.wait_for_timeout(1860)
    check(page,tag+'-up')
    press(page,'chooseFloor:8:3')
    verify(page.locator('[data-go="floor:3:lift"]').count()==0,tag+' staff gate')
    page.screenshot(path=dest/(tag+'-restricted.png'))
    press(page,'chooseFloor:8:1')
    press(page,'floor:1:stairs')
    page.wait_for_timeout(1780)
    check(page,tag+'-down')
    trace=page.evaluate('()=>pathQA')
    (dest/(tag+'.json')).write_text(json.dumps(trace))
    for method,target in [('entry',189),('lift',57),('stairs',189)]:
        frames=[r for r in trace if r[1]=='ta-pass ta-'+method]
        verify(len(frames)>3 and abs(frames[-1][3]-target)<1,tag+' '+method+' incomplete')
        if frames:
            print(tag,method,len(frames),round(frames[0][3],2),round(frames[-1][3],2),flush=True)
    clip=page.video if video else None
    ctx.close()
    if clip:
        Path(clip.path()).replace(dest/(tag+'.webm'))

with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=host['which']('chromium'),args=['--disable-gpu'])
    try:
        if mode in ['screens','all']:
            sizes(browser)
        for record in [False,True]:
            if mode in ['all','video' if record else 'motion']:
                for small in [False,True]:
                    journey(browser,small,record)
    finally:
        browser.close()
        host['server'].shutdown()
        (dest/'tower-report.json').write_text(json.dumps(host['errors'],ensure_ascii=False))
assert not host['errors'],host['errors']
