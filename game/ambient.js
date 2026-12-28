;(() => {
  const canvas=document.querySelector('#ambient'),g=canvas.getContext('2d')
  const q=n=>(Math.sin(n*137.82)*3802%1+1)%1
  const pixels=Array.from({length:420},(_,i)=>[q(i+2),q(i+23),q(i+74),q(i+12)])
  let w,h,time=0,last=0,key=0,wind=0,goal=0
  function resize() {
    w=canvas.width=Math.floor(innerWidth/2)
    h=canvas.height=Math.floor(innerHeight/2)
  }
  addEventListener('resize',resize)
  resize()
  addEventListener('pointermove',e=>{goal=16*e.clientX/innerWidth-8})
  const lights=new Map()
  function flare(x,y,r,c,v) {
    if(v<=0)return
    if(r===4||r===5){
      const k=r+c
      let lamp=lights.get(k)
      if(!lamp){
        lamp=document.createElement('canvas')
        lamp.width=lamp.height=2*r
        const ctx=lamp.getContext('2d')
        const f=ctx.createRadialGradient(r,r,0,r,r,r)
        f.addColorStop(0,c);f.addColorStop(1,'transparent')
        ctx.fillStyle=f
        ctx.fillRect(0,0,2*r,2*r)
        lights.set(k,lamp)
      }
      g.globalAlpha=v
      g.drawImage(lamp,Math.round(x-r),Math.round(y-r))
      return
    }
    const f=g.createRadialGradient(x,y,0,x,y,r)
    f.addColorStop(0,c);f.addColorStop(1,'transparent')
    g.globalAlpha=v;g.fillStyle=f;g.fillRect(x-r,y-r,r*2,r*2)
  }
  function traffic(t,roads) {
    for(const [x,y,b,c,n] of roads) {
      for(let i=0;i<n;i++) {
        const forward=i%2===0
        const u=((t/(8+q(i)*11)+q(i+3))%1)
        if(u>.85) continue
        const f=forward?u/.85:1-u/.85
        const px=Math.floor((x+(b-x)*f)*w), py=Math.floor((y+(c-y)*f)*h)+(forward?1:-1)
        const color=forward?'#ffe7bb':'#ff7051'
        g.globalAlpha=.84
        g.fillStyle='#344560';g.fillRect(px-2,py-1,5,2)
        g.fillStyle=color;g.fillRect(px+(forward?2:-2),py,2,1)
        flare(px+(forward?2:-2),py,5,color,.48)
      }
    }
  }
  const lightMap={
    title:[.674,.514,.63,.657],
    arrival:[.521,.377],
    port:[.675,.494],
    alley:[.674,.523,.63,.656],
    built:[.718,.526],
    empty:[.724,.454],
    freeze:[.88,.138],
    electric:[.67,.525,.624,.651],
    school:[.653,.521],
    rail:[.674,.512,.628,.645],
    neon:[.69,.523,.654,.641]
  }
  const highways={
    title:[[.551,.4,.966,.323,8]],
    port:[[.797,.206,.968,.143,5]],
    built:[[.552,.412,.964,.341,8]],
    empty:[[.555,.394,.966,.322,8]],
    freeze:[[.655,.405,.96,.332,4]]
  }
  const calm=matchMedia('(prefers-reduced-motion: reduce)')
  function masthead(t,m){
    const sw=Math.max(w,h*1672/941),sh=sw*941/1672
    const x0=(w-sw)*m.focus/100,y0=(h-sh)/2
    const roads=highways[m.key]
    if(roads){
      g.save()
      g.translate(x0,y0)
      g.scale(sw/w,sh/h)
      traffic(t,roads)
      g.restore()
    }
    const [x,y,cup,height]=lightMap[m.key]||lightMap.title
    const pulse=.09+.017*Math.sin(t*2.1)+.011*Math.cos(t*3.7)
    flare(x0+x*sw,y0+y*sh,sw*.082,'#ffc361',pulse)
    if(cup)for(let i=0;i<4;i++){
      const a=(t*.32+i*.25)%1
      const dx=Math.sin(2*t+a*7)*a*3-4*a
      const size=sw*(.003+.009*a)
      flare(x0+cup*sw+dx,y0+(height-.064*a)*sh,size,'#ffe3c7',.185*Math.sin(a*Math.PI))
    }
    if(m.key==='electric'){
      flare(x0+.959*sw,y0+.641*sh,sw*.019,'#76fcf3',.23+.19*Math.cos(t*1.7))
    }
    if(m.key==='port'||m.key==='empty'){
      g.fillStyle='#ffbc6e'
      for(let i=0;i<55;i++){
        const a=q(i)
        const fx=m.key==='port'?.347+.169*a:.425+.101*a
        const fy=(m.key==='port'?.486:.475)+q(i+27)*.111
        const flicker=(1+Math.sin(t*2.8+i*9))/2
        g.globalAlpha=.38*flicker
        g.fillRect(Math.round(x0+sw*fx+3*flicker),Math.round(y0+sh*fy),1+Math.floor(4*flicker),1)
      }
    }
    if(m.key==='rail'){
      const x=.385+.272*((t/14)%1)
      if(x<.546)for(let k=0;k<3;k++){
        flare(x0+sw*(x-.0075*k),y0+sh*(.383-(x-.385)*.205),3,'#ffe2a2',.38)
      }
    }
  }
  const lastLamps={
    lost:[.759,.531,.073,'#ffb366'],
    frost:[.754,.296,.086,'#ffc785'],
    hunger:[.701,.23,.09,'#ff8043'],
    fatigue:[.758,.212,.08,'#ff944f'],
    health:[.526,.067,.075,'#b1ffed'],
    spring:[.404,.284,.12,'#ffbc68']
  }
  function closeup(t,m){
    const compact=w/h<=.8||w<=390&&w/h<=1.2
    const hh=compact?h*.62:h
    const sw=Math.max(w,hh*1672/941),sh=sw*941/1672
    const x0=(w-sw)*m.focus/100,y0=(hh-sh)/2
    const [fx,fy,r,color]=lastLamps[m.key]
    const point=(x,y,size,c,a)=>flare(x0+x*sw,y0+y*sh,size,c,a)
    const breath=(1+Math.sin(t*.77))/2
    point(fx,fy,r*sw,color,.073+.058*breath)
    if(m.key==='health'){
      for(let i=0;i<3;i++){
        point(.461-i*.017,.278+.102*i,sw*(.027-.003*i),color,.045+.06*breath)
      }
    }
    if(m.key==='lost'||m.key==='frost'){
      const rain=m.key==='lost'
      g.fillStyle=rain?'#cadcf5':'#c0d7ee'
      for(let j=0;j<(rain?156:60);j++){
        const [a,b,z]=pixels[j]
        const x=(a+t*(rain?.026:.011)*(z+.2))%1
        const y=(b+t*(rain?.52:.034)*(z+.32))%1
        if(!rain&&x>.42)continue
        const xs=x0+x*sw,ys=y0+y*sh
        if(ys>hh*.85||xs<w*.32)continue
        g.globalAlpha=(rain?.095:.24)*Math.min(1,z+.14)
        g.fillRect(xs|0,ys|0,1,rain?5:1)
      }
    }
    if(m.key==='hunger'||m.key==='spring'){
      const spring=m.key==='spring'
      for(let i=0;i<6;i++){
        const rise=(t*.23+i/6)%1
        const dx=(Math.cos(2*t+rise*5)*.007-.017)*rise
        point((spring?.697:.683)+dx,(spring?.54:.548)-rise*.098,sw*(.005+rise*.009),'#fff3ce',.138*Math.sin(Math.PI*rise))
      }
    }
    if(m.key==='spring'||m.key==='fatigue'){
      const spring=m.key==='spring'
      for(let j=0;j<60;j++){
        const [a,b,z]=pixels[j]
        const x=spring?.422+.215*a:.364+.195*a
        const y=spring?.441+.158*b:.482+.146*b
        const v=(Math.sin(t*(.7+2*z)+j*45)+1)/2
        g.globalAlpha=.47*v
        g.fillStyle=spring?'#ffd29a':'#cfeadb'
        g.fillRect((x0+sw*x+v*4)|0,(y0+y*sh)|0,1+Math.floor(4*v),1)
      }
    }
  }
  const scene=document.getElementById('scene')
  let data={}
  function paint(now) {
    key=0
    if(document.hidden) return
    if(!data.still) key=requestAnimationFrame(paint)
    if(data.stage==='city'&&scene.inert&&!data.still)return
    if(now-last<(scene.inert?100:32)&&!data.still)return
    time+=Math.min(.13,(now-last)/1000)
    last=now
    const {stage,sky,still}=data
    g.clearRect(0,0,w,h)
    if(!stage||still)return
    wind+=(goal-wind)*.03
    const t=time
    const opening=stage==='title'?globalThis.Masthead?.current():null
    if(opening)masthead(t,opening)
    if(stage==='end'){
      const last=globalThis.Coda?.current()
      if(last)closeup(t,last)
      return
    }
    if(stage==='city') {
      g.save()
      g.globalAlpha=1
      Atlas.paint(g,t,sky)
      g.restore()
      return
    }
    if(stage==='porch'){
      const sw=Math.max(w,h*1672/941),sh=sw*941/1672
      const x=(w-sw)/2+.567*sw,y=(h-sh)/2+.49*sh
      flare(x,y,sw*.037,'#ff9c31',.25+.05*Math.sin(t*1.6))
      flare(x-2,(h-sh)/2+.858*sh,sw*.034,'#ffa04d',.16+.043*Math.sin(t*1.2))
    }
    const office=stage==='office'
    let count=185
    if(opening){
      const frozen=opening.key==='freeze'
      count=sky==='冻雨'?285:sky==='小雪'?(frozen?246:160):(frozen?51:0)
    }else if(office)count=52
    else if(stage==='porch')count=sky==='冻雨'?355:sky==='小雪'?225:0
    const rain=(stage==='porch'||!!opening)&&sky==='冻雨'
    const drift=opening?Math.min(24,opening.wind*1.8):0
    for(let i=0;i<count;i++){
      const [a,b,z,v]=pixels[i],size=office?1:1+Math.floor(z*z*2.1)
      const dx=(office?2:10)*Math.sin(t*.62+v*31)+wind*z
      const x=Math.floor(((a*w+t*(office?1:rain?35:5+12*v+drift*z)+dx+w)%w))
      const y=Math.floor((b*h+(office?1.7+v:rain?230+v*62:8+z*z*34)*t)%h)
      g.fillStyle=office?'#ffeebc':'#e1f4ff'
      g.globalAlpha=(.21+z*.52)*(.73+Math.sin(t+i)*.24)
      if(rain){g.fillRect(x,y,1,3);g.fillRect(x+1,y+3,1,3)}
      else g.fillRect(x,y,size,size)
    }
  }
  calm.addEventListener('change',()=>{
    if(data.stage==='title'||data.stage==='end')globalThis.animateCity(data.stage,data.sky,data.reduced)
  })
  document.addEventListener('visibilitychange',()=>{if(!key)paint(performance.now())})
  globalThis.animateCity=(stage,sky,still)=>{
    const opening=stage==='title'?globalThis.Masthead?.current():null
    data={stage,sky:opening?.sky||sky,still:still||(!!opening||stage==='end')&&calm.matches,reduced:still}
    if(key)cancelAnimationFrame(key)
    paint(performance.now())
  }
})()
