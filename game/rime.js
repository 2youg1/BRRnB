;(() => {
  'use strict'

  let prior=''
  const box=document.getElementById('rime')
  function growth(){
    if(!box?.clientWidth||!box.clientHeight||!document.body.dataset.cold)return
    const scale=Math.max(1.5,Math.max(box.clientWidth,box.clientHeight)/780)
    const w=Math.floor(box.clientWidth/scale),h=Math.floor(box.clientHeight/scale)
    const key=w+'-'+h
    if(key===prior)return
    const canvas=document.createElement('canvas')
    canvas.width=w
    canvas.height=h
    const ctx=canvas.getContext('2d')
    if(!ctx)return
    let spin=8723
    const rnd=()=>((spin=spin*16807%2147483647)-1)/2147483646
    const pixel=(x,y,z)=>{
      if(x<0||x>=w||y<0||y>=h)return
      ctx.globalAlpha=z
      ctx.fillRect(Math.round(x),Math.round(y),1,1)
    }
    const edge=Math.min(w,h)
    function branch(x,y,angle,len,times,z){
      const ax=Math.cos(angle),ay=Math.sin(angle)
      for(let i=0;i<len;i++){
        const k=1-i/len
        x+=ax
        y+=ay
        pixel(x,y,z*(.28+.72*k))
        if(times&&k>.1&&i%3===1){
          const a=angle+(rnd()<.5?1:-1)*(1+.15*rnd())
          branch(x,y,a,Math.max(1,len*k*(.25+rnd()*.52)),times-1,z*.8)
          if(rnd()>.44)branch(x,y,2*angle-a,Math.max(1,len*k*.46),times-1,z*.86)
        }
        if(times&&rnd()>.6)pixel(x+1,y+1,z*k*.46)
      }
    }
    for(let side=0;side<4;side++){
      const vertical=side<2
      const run=vertical?h:w
      const direction=[0,Math.PI,Math.PI/2,-Math.PI/2][side]
      for(let n=0;n<run;n++){
        const x=vertical?(side?w-1:0):n,y=vertical?n:(side===2?0:h-1)
        const corner=Math.abs(2*n/run-1)**2
        const bank=1+Math.floor(edge*(vertical?.016:.009)*(.63+corner*2+.26*Math.sin(n/22)+.12*Math.cos(n/5))*(.48+rnd()))
        ctx.fillStyle=['#c4edf6','#b5dde9','#d0f4ff'][n%3]
        for(let i=0;i<bank;i++)pixel(x+i*Math.cos(direction),y+i*Math.sin(direction),(.16+.71*rnd())*(1-i/bank))
        if(rnd()<.07+.045*corner){
          const len=((vertical?.12:.06)+.095*corner)*edge*(.16+.88*rnd())
          branch(x,y,direction-1.1+2.2*rnd(),len,2+Math.floor(corner+.45),.45+rnd()*.5)
        }
        if(rnd()<.7)pixel(x+rnd()*bank*3*Math.cos(direction),y+rnd()*bank*2*Math.sin(direction),rnd()*.94)
      }
    }
    box.replaceChildren(canvas)
    prior=key
  }
  const observer=box&&new ResizeObserver(growth)
  if(box)observer.observe(box)
  function apply(s,cfg){
    const level=s&&!cfg.neutral?Frost.sensation(s):0
    if(!level){
      delete document.body.dataset.cold
      return
    }
    document.body.dataset.cold=String(level)
    if(level>1)growth()
  }
  globalThis.Rime=Object.freeze({apply})
})()
