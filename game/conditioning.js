;(() => {
  'use strict'
  const H=3600,D=24*H,windowSize=28*D
  const clip=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
  const more=(n,start,full)=>clip((n-start)/(full-start))
  const drift=(n,goal,h,span)=>n+(goal-n)*(-Math.expm1(-h/span))
  const initial=at=>({at,from:at,runs:[],motion:49,loss:0,pressure:116,gly:4.94,a1c:5.24,ldl:2.52,tg:1.07,last:-1,difficulty:0,complaint:0})
  const axes={protein:[1,14],fresh:[2,14],still:[4,14],dry:[8,7],bp:[16,14],glucose:[32,14],lipids:[64,28],weak:[128,14],gut:[256,7],little:[512,14]}
  const cache=new WeakMap()
  const current=s=>s.conditioning||initial(s.t)
  function spans(s){
    const p=current(s)
    const saved=cache.get(p)
    if(saved?.at===p.at)return saved.r
    const r={protein:0,fresh:0,still:0,dry:0,bp:0,glucose:0,lipids:0,weak:0,gut:0,little:0}
    if(!p.runs.length)return r
    const windows=Object.entries(axes)
    for(let i=p.runs.length-2;i>=0;i-=2){
      const flags=p.runs[i+1]
      if(!flags)continue
      const begin=i?p.runs[i-2]:p.from
      const end=p.runs[i]
      for(const [name,[mask,days]] of windows){
        if(!(flags&mask))continue
        const length=days*D
        r[name]+=Math.max(0,end-Math.max(begin,p.at-length))
      }
    }
    for(const [name,[,days]] of windows)r[name]/=days*D
    cache.set(p,{at:p.at,r:Object.freeze(r)})
    return r
  }
  function record(p,at,mask){
    const a=p.runs
    if(a.at(-1)===mask)a[a.length-2]=at
    else a.push(at,mask)
    p.at=at
    p.from=Math.max(p.from,at-windowSize)
    let trim=0
    while(trim<a.length&&a[trim]<=p.from)trim+=2
    if(trim)a.splice(0,trim)
  }
  const therapy=(s,kind,at=s.t)=>!!s.clinic?.care&&Clinic.active(s,kind,at)
  const loss=s=>s.conditioning?.loss||0
  const healing=s=>clip(1-.31*(s.metabolism?.depletion||0)-.24*(s.metabolism?.proteinDebt||0)-.14*loss(s),.34,1)
  const exertion=s=>1+.63*loss(s)+.18*(s.conditioning?.difficulty||0)
  const warmth=s=>loss(s)*(.31+.69*Math.max(s.metabolism?.proteinDebt||0,more(-(s.metabolism?.delta||0),2,6)))
  const response=s=>{
    const p=s.conditioning
    return p?1+.23*more(p.gly,5,6.3)+.18*more(33-p.motion,0,29):1
  }
  function movement(s,action){
    if(s.asleep||s.labor==='drive')return 0
    if(action==='handling')return 1.15
    if(action==='exercise')return .9
    if(s.walking)return s.walking==='porch'?.68:1
    if(s.labor==='outside')return .65
    if(s.labor==='inside'||action==='workMinutes')return .23
    if(action==='errand')return .36
    if(action==='travelMinutes'&&s.garage?.type==='none')return .63
    return 0
  }
  function advance(s,begin,at,action,met){
    if(s.mode==='office'||at<=begin)return
    const p=s.conditioning??=initial(begin)
    if(at<=p.at)return
    if(p.at!==begin){
      p.from=begin
      p.runs=[]
      p.at=begin
    }
    const h=(at-begin)/H
    const moving=movement(s,action)
    p.motion=drift(p.motion,1440*moving,h,72)
    const idle=more(37-p.motion,0,32),training=more(p.motion,9,53)
    const tired=more(s.physio?.debt||0,22,78)
    const cold=more(s.frost?.load||0,14,70)
    const waist=more(met.delta,1,7)
    const energy=Math.max(1300,met.kcalTrend)
    const sugar=more(met.freeSugar*4/energy,.075,.218)
    const oil=more(met.saturatedFat*9/energy,.081,.195)
    const fiber=more(22-met.fiber,0,18)
    const salt=more(met.salt,1720,5260)
    const deficit=Math.max(more(1740-met.kcalTrend,0,900),more(-met.delta,2.4,7))
    const protein=met.proteinDebt
    const follow=Number(therapy(s,'followup',begin))
    const stopgap=Number(therapy(s,'recovery',begin))
    const fragility=clip(.37*idle+.48*protein+.28*deficit+.32*protein*idle+.14*met.depletion)
    const adapt=fragility>p.loss?22*24:24*(12+14*protein+6*deficit-4*training)
    p.loss=drift(p.loss,fragility,h,adapt)
    const target=114+13.4*salt+4.4*idle+3.5*tired+5*cold+5*waist+3*idle*salt
    p.pressure=drift(p.pressure,target-follow*Math.max(0,target-118)*.37,h,24*6)
    const high=more(met.wave-.42*met.tail,14,42)
    const resistance=.42*sugar+.28*fiber+.37*waist+.27*tired+.37*idle+.45*idle*Math.max(sugar,waist)
    const fasting=4.8+resistance*(1-.22*follow)
    p.gly=drift(p.gly,fasting,h,24*10)
    p.a1c=drift(p.a1c,5.1+.58*(p.gly-4.8)+.94*high,h,24*32)
    const fat=2.3+1.24*oil+.39*fiber+.32*waist
    p.ldl=drift(p.ldl,fat-follow*.29*Math.max(0,fat-2.7),h,24*15)
    const lipids=.91+.74*sugar+.45*waist+.24*idle+.3*fiber+.4*oil+.25*idle*sugar
    p.tg=drift(p.tg,lipids-follow*.31*Math.max(0,lipids-1.1),h,24*8)
    const mask=(protein>.32?1:0)|(met.depletion>.38&&met.store<145?2:0)|(idle>.54?4:0)|
      (Hydration.strain(s)>.72?8:0)|(p.pressure>=132?16:0)|(p.gly>=5.72?32:0)|
      (p.ldl>=3.44||p.tg>=1.95?64:0)|(p.loss>.43?128:0)|(met.stool>.56?256:0)|
      (deficit>.51?512:0)
    record(p,at,mask)
    if(at%H===0){
      const r=spans(s)
      const steady=more(r.bp,.32,.83)+more(r.glucose,.3,.86)+more(r.lipids,.28,.8)
      const combined=more(steady,.6,2.6)
      const strain=.26*combined*(.46+.54*Math.max(tired,idle,cold))
      const bowel=more(r.gut,.42,.9)*.23
      p.difficulty=clip((.53*p.loss+strain+bowel+.27*more(r.dry,.32,.8))*(1-.17*stopgap))
    }
  }
  const level=n=>n>=.8?4:n>=.56?3:n>=.34?2:n>=.16?1:0
  function symptoms(s){
    const p=s.conditioning
    if(!p)return []
    const m=s.metabolism||{},r=spans(s)
    const texts=[]
    if(r.fresh>.55&&m.depletion>.47)texts.push('刷牙时又见了血，小腿上还多了几块青。')
    else if(m.depletion>.43)texts.push('漱口的时候，水里有点红。')
    if(p.loss>.63)texts.push('站起来要撑着门框，提一桶水得换好几次手。')
    else if(p.loss>.36)texts.push('以前这袋米，一只手就能拎回去。')
    else if(p.loss>.21)texts.push('爬半层楼，腿就开始发酸。')
    if(r.gut>.48&&m.stool>.46)texts.push('又在洗手间坐了很久，肚子还是胀。')
    if(r.dry>.36&&Hydration.strain(s)>.42)texts.push('嘴唇裂了，杯底那点水没怎么管用。')
    return texts
  }
  function observe(s){
    const p=s.conditioning
    if(!p||p.loss<.09)return []
    const rank=level(p.loss)
    return [{name:'肌力变化',level:rank,reading:['没什么变化','腿有些酸','上楼要歇一回','提重物吃力','起身得扶稳'][rank],
      value:'活动记录 · '+Math.round(p.motion)+' 分 / 日',
      detail:p.motion<25?'最近很少走动。大风时可留在屋里，起来松松肩背。':'饭量和睡眠也影响恢复。试试在主食旁添一份豆腐、鱼或蛋。',history:[]}]
  }
  function signs(s,api){
    const p=s.conditioning
    if(!p||s.mode!=='city'||s.t%H!==0||s.asleep)return
    const band=level(p.loss)
    const line=symptoms(s)[0]
    if(band>p.complaint&&line&&(p.last<0||s.t-p.last>=3*D)){
      p.complaint=band
      p.last=s.t
      api.note?.(s,'楼梯间',line)
    }else if(band+1<p.complaint)p.complaint=band
  }
  function deterioration(s){
    if(!s.conditioning)return 0
    const m=s.metabolism||{},p=s.conditioning,r=spans(s)
    const fresh=more(r.fresh,.37,.9)*more(m.depletion,.39,.79)
    const lean=more(r.protein,.52,.9)*more(r.weak,.22,.83)*more(p.loss,.45,.82)
    const dry=more(r.dry,.41,.84)*more(Hydration.strain(s),.32,.78)
    const fixed=Math.min(1,Math.max(r.still,r.gut,r.little))
    const slow=fresh*(.108+.092*fixed)+lean*(.09+.085*fixed)+dry*(.28+.11*fixed)
    const rebound=more(m.vitamin,12,46)*more(m.store,55,220)
    const protein=more(m.protein,46,73)
    const recovery=.22*fresh*rebound+.16*lean*protein
    return Math.max(0,(slow-recovery)*(therapy(s,'recovery')?.39:1))
  }
  function care(s,kind,api){
    if(kind==='recovery'||kind==='followup')globalThis.Complications?.treat(s,api)
  }
  const one=x=>Number(x.toFixed(1))
  function sample(s){
    const p=current(s)
    const n=s.metabolism
    const gap=s.lastMeal==null?-1:clip(Math.floor((s.t-s.lastMeal)/60),0,144000)
    const noise=(key,spread)=>((W.seedAt(s.seed,840117+Math.floor(s.t/(3*H))*13+key)%2001)/1000-1)*spread
    const pulse=clip((n?.wave||0)-.42*(n?.tail||0),-13,85)
    const transient=more(s.frost?.load||0,9,55)*4+(n?.coffee>80?3:0)
    const sbp=Math.round(p.pressure+transient+noise(1,4.5))
    const dbp=Math.round(74+(p.pressure-116)*.56+transient*.41+noise(2,3.7))
    const glucose=one(clip(p.gly+.064*pulse+noise(3,.23),3.6,15))
    const a1c=one(p.a1c+noise(4,.06))
    const ldl=Number((p.ldl+noise(5,.11)).toFixed(2))
    const post=gap>=0&&gap<360?.22*Math.sin(Math.PI*gap/360):0
    const tg=Number((p.tg+post+noise(6,.13)).toFixed(2))
    return {sbp,dbp,glucose,a1c,ldl,tg,gap}
  }
  function items(r){
    const records=[]
    const put=(key,label,value,unit,flag,note)=>records.push({key,label,value,unit,flag:Number(flag),note})
    if(r.sbp!=null&&r.dbp!=null)put('bp','血压',r.sbp+' / '+r.dbp,'mmHg',r.sbp>=135||r.dbp>=85,'坐下歇会儿，再找不同日子的记录比一比。')
    if(r.glucose!=null)put('glucose','随机血糖',r.glucose.toFixed(1),'mmol/L',r.glucose>=9.5,'这一针受上顿饭影响，要看采血时间。')
    if(r.a1c!=null)put('a1c','糖化血红蛋白',r.a1c.toFixed(1),'%',r.a1c>=5.7,'近几个月的血糖变化，最近一个月影响更大。')
    if(r.ldl!=null)put('ldl','低密度脂蛋白胆固醇',r.ldl.toFixed(2),'mmol/L',r.ldl>=3.4,'带上旧单，和医生一起看几周的变化。')
    if(r.tg!=null)put('tg','甘油三酯',r.tg.toFixed(2),'mmol/L',r.tg>=2,'吃过饭数值可能升高，尽量比较相似时段。')
    return records
  }
  function valid(s){
    const p=s.conditioning
    if(p===undefined)return true
    const stamp=t=>Number.isSafeInteger(t)&&t>=0&&t<=s.t
    if(!p||typeof p!=='object'||Array.isArray(p)||!stamp(p.at)||!stamp(p.from)||p.from>p.at||p.at-p.from>windowSize||!Array.isArray(p.runs)||p.runs.length%2||p.runs.length>2*windowSize/60+2)return false
    let last=p.from
    for(let i=0;i<p.runs.length;i+=2){
      const value=p.runs[i+1],t=p.runs[i]
      if(!stamp(t)||t<=last||t>p.at||!Number.isInteger(value)||value<0||value>1023||i&&p.runs[i-1]===value)return false
      last=t
    }
    if(last!==p.at||!(p.last===-1||stamp(p.last)&&p.last<=p.at)||!Number.isInteger(p.complaint)||p.complaint<0||p.complaint>4)return false
    for(const [k,lo,hi] of [['motion',0,1700],['loss',0,1],['pressure',80,180],['gly',3,12],['a1c',3,13],['ldl',1,8],['tg',.1,9],['difficulty',0,1]])if(!Number.isFinite(p[k])||p[k]<lo||p[k]>hi)return false
    return true
  }
  globalThis.Conditioning=Object.freeze({advance,spans,loss,healing,warmth,exertion,response,symptoms,observe,signs,deterioration,care,sample,items,valid})
})()
