;(() => {
  'use strict'
  const blocks=['arrival','port','alley','neon','rail','rail','port','port','school','alley','rail','neon','rail','port','alley','neon','rail','rail','port','port','school','school','rail','neon']
  const anchor={arrival:68,built:84,freeze:75,empty:69,electric:68,school:64,neon:69}
  const pad=n=>String(n).padStart(2,'0')
  const source=key=>'art/title'+(key==='title'?'':'-'+key)+'.png'
  function select(s,current,night,z){
    if(!s)return 'title'
    if(s.mode==='office')return 'arrival'
    if(Garage.model(s)==='none')return 'empty'
    if(current.temp<=-30||current.storm&&current.temp<=-14)return 'freeze'
    if(Motorpool.profile(s)?.drive==='electric')return 'electric'
    const gear=s.retrofit?.installed
    if(gear&&(gear.unit||gear.floor||gear.pane||gear.liner))return 'built'
    if(night&&z===0)return 'title'
    if(night&&[9,10,22].includes(z))return 'neon'
    if(!night&&z===23)return 'alley'
    return blocks[z]||'title'
  }
  function scene(s){
    const z=s?.mode==='office'?0:s?.workZone??s?.loc??0
    const t=s?Math.min(s.t,W.end-60):0
    const current=s?W.weather(s,t,z):{sky:'小雪',wind:2}
    const night=s?W.minute({t})<360||W.minute({t})>=1080:false
    const key=select(s,current,night,z)
    const coords=globalThis.AtlasArt?.places?.[z]
    return {
      key,src:source(key),focus:anchor[key]||67,loc:z,name:W.zones[z][0],
      coords:coords?.map(n=>String(n).padStart(4,'0')),night,day:s?W.day({t}):0,
      date:W.date(t),time:W.clock(t),temp:current.temp,sky:current.sky,wind:current.wind
    }
  }
  const chars={
    H:[9,'M0 0h3v4h3V0h3v11H6V7H3v4H0Z'],
    O:[9,'M2 0h5v1h1v1h1v7H8v1H7v1H2v-1H1V9H0V2h1V1h1ZM3 2v7h3V2Z'],
    M:[11,'M0 0h3v1h1v2h1v1h1V3h1V1h1V0h3v11H8V5H7v2H6v1H5V7H4V5H3v6H0Z'],
    E:[8,'M0 0h8v2.4H3v1.9h4V6.6H3v2h5V11H0Z'],
    S:[9,'M2 0h6v1h1v2H6V2H3v2h4v1h1v1h1v3H8v1H7v1H1v-1H0V8h3v1h3V7H2V6H1V5H0V2h1V1h1Z'],
    L:[8,'M0 0h3v8.5h5V11H0Z'],
    D:[9,'M0 0h7v1h1v1h1v7H8v1H7v1H0ZM3 2v7h3V2Z'],
    P:[9,'M0 0h7v1h1v1h1v4H8v1H7v1H3v3H0ZM3 2.25v3.5h3v-3.5Z'],
    A:[9,'M0 11V3h1V1h1V0h5v1h1v2h1v8H6V8H3v3ZM3 2.5v3h3v-3Z'],
    R:[9,'M0 0h7v1h1v1h1v4H8v1H7v1h1v1h1v2H6v-1H5V8H3v3H0ZM3 2.25v3.5h3v-3.5Z'],
    T:[9,'M0 0h9v2.5H6V11H3V2.5H0Z'],
    Y:[9,'M0 0h3v4h1v1h1V4h1V0h3v5H8v1H7v1H6v4H3V7H2V6H1V5H0Z']
  }
  function lettering(text,y,width,height){
    let x=0
    const paths=Array.from(text,c=>{
      const [span,d]=chars[c]
      const path='<path transform="translate('+x+')" d="'+d+'"/>'
      x+=span+1
      return path
    }).join('')
    return '<g transform="translate(0 '+y+') scale('+width/(x-1)+' '+height/11+')">'+paths+'</g>'
  }
  const words=lettering('HOME',0,300,80)+lettering('SOLD',89,216,72)
  const house='<path d="M225 89h75v72h-75z M232 120v6h4v24h21v-18h11v18h21v-24h4v-6h-5v-5h-5v-16h-9v9h-4v-5h-5v-4h-5v4h-5v5h-6v4h-6v4h-6v4z"/>'
  const base=lettering('SEPARATELY',171,300,36)
  const print='<svg viewBox="0 0 300 211" class="logo" role="img" aria-label="HOME SOLD SEPARATELY" fill-rule="evenodd" shape-rendering="crispEdges">'+
    '<g transform="translate(0 4)" fill="#152440">'+words+house+base+'</g><g fill="#fff2d4">'+words+'</g><g fill="#ffb758"><path fill="#162338" d="M225 89h75v72h-75z"/>'+house+base+'</g></svg>'
  const arrow='<svg class="mh-arrow" viewBox="0 0 13 16" aria-hidden="true"><path fill="currentColor" d="M0 0h5v2h3v2h2v2h2v4h-2v2H8v2H5v2H0v-3h3v-2h2V9h2V7H5V5H3V3H0Z"/></svg>'
  let active=null
  function view(saved,{act,I}){
    const m=active&&active.save===saved?active.data:scene(saved)
    const ended=saved?.mode==='end'
    const button=(id,icon,label,slot='')=>act(id,'<span class="mh-switch">'+I(icon)+'</span><b>'+label+'</b>'+(slot?'<span class="mh-day">'+slot+'</span>':'')+arrow,'mh-key'+(id==='continue'||id==='start'&&!saved?' mh-primary':''))
    const keys=(saved?button('continue',ended?'list':'play',ended?'查看结局':'继续游戏','第 '+pad(m.day)+' 天'):'')+
      button('start',saved?'plus':'play',saved?'新的冬天':'开始游戏')+button('ice','snow','深冬开局')+
      (saved?'':button('nav:settings','gear','游戏设置'))
    const settings=saved?act('nav:settings',I('gear'),'icon-btn mh-settings','aria-label="游戏设置" title="游戏设置"'):''
    const marks=m.coords?'<span class="mh-coords">X '+m.coords[0]+'　Y '+m.coords[1]+'</span>':''
    const sky=m.sky==='晴'?'sun':m.sky==='多云'?'cloud':'snow'
    const readout=saved?'<div class="mh-data"><span>'+m.date.year+' · '+m.date.md+'　'+m.time+'</span><span>'+I(sky)+m.sky+' '+Math.round(m.temp).toString().replace('-','−')+'°C</span></div>':''
    return '<div class="titlebox" data-plate="'+m.key+'"><h1 class="titlemark">'+print+'</h1>'+
      '<nav class="menu" aria-label="主菜单">'+keys+'</nav></div>'+settings+
      '<div class="mh-footer"><div class="mh-position">'+I('pin')+'<b>上南泽市</b><i></i><span>'+(saved?m.name:'2030 年冬')+'</span>'+marks+'</div>'+readout+'</div>'
  }
  function mount(save,still){
    const art=document.getElementById('art')
    const data=scene(save)
    const same=data.key===active?.data.key
    if(!active||!same)active={data,save}
    active.data=data
    active.save=save
    art.dataset.plate=data.key
    art.style.setProperty('--mh-focus',data.focus+'%')
    art.style.setProperty('--mh-image','url("'+data.src+'")')
    art.toggleAttribute('data-night',data.night)
    if(same)return
    const token=active
    const image=new Image()
    image.fetchPriority='high'
    image.src=data.src
    const ready=()=>{
      if(token===active)art.removeAttribute('data-printing')
    }
    const fallback=()=>{
      if(token!==active)return
      art.style.removeProperty('--mh-image')
      ready()
    }
    if(image.decode){
      if(!still)art.setAttribute('data-printing','')
      image.decode().then(ready,fallback)
    } else image.onerror=fallback
  }
  function clear(){
    if(!active)return
    active=null
    const art=document.getElementById('art')
    art.style.removeProperty('--mh-image')
    art.style.removeProperty('--mh-focus')
    for(const name of ['plate','printing','night'])art.removeAttribute('data-'+name)
  }
  globalThis.Masthead=Object.freeze({scene,view,mount,clear,current:()=>active?.data})
})()
