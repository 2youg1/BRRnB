;(() => {
  'use strict'

  const H=3600
  const keys=['back','hand','focus']
  const names=['腰背','手腕','专注']
  const clamp=x=>Math.max(0,Math.min(100,x))
  const box=x=>Math.max(0,Math.min(1,x||0))
  const create=()=>({back:0,hand:0,focus:0,bout:0,last:0,used:0,at:-1,warn:0})
  const state=s=>s.workload||create()
  const roles=[
    [.48,.96,.94],[.95,1.13,.73],[.72,.98,.61],[.86,.88,.86],
    [.62,.84,.98],[.66,.72,1.03],[1.04,1.17,.84],[1.03,.79,.72],
    [.48,.82,.77],[1.22,.97,.60],[.66,.78,1.08],[1.07,1.08,.98],
    [.60,.53,.95],[1.16,.98,.63],[1.01,1.05,.79],[.53,.78,.86],
    [.64,.61,.93],[.81,.79,1.02],[.97,1.10,.86],[.64,.61,.68],
    [.51,.71,.81],[1.12,.95,.65],[.72,.85,1.04],[.55,.86,.98]
  ]
  const local=[.92,.90,.63]
  const night=[.60,.49,1.10]
  const drive=[.83,.55,1.07]
  const commute=[.42,.22,.55]
  function handling(count){
    const n=Math.min(4,Math.max(1,count||1))
    return [1.1+.18*n,.94+.12*n,.62]
  }
  function target(job){
    if(job==='academy'||job?.academy||job?.kind==='academy')return night
    if(job==='local'||job?.type==='local'||job?.kind==='local')return local
    if(job==='drive'||job?.kind==='drive'||job?.count){
      const cargo=handling(job?.count)
      return [.68+.32*cargo[0],.42+.32*cargo[1],drive[2]]
    }
    return roles[typeof job==='number'?job:job?.zone]||[1,1,1]
  }
  function motion(s,key){
    if(key==='travelMinutes')return s.garage?.type==='none'?[.2,.06,.14]:commute
    if(s.labor==='drive')return drive
    if(s.labor==='outside'&&s.job?.count)return handling(s.job.count)
    if(s.bench||s.shift)return target(s.bench?.job||s.shift)
    return s.job?.type==='local'?local:[.58,.43,.5]
  }
  const need=s=>Math.max(box((s.empty||0)/40),box(globalThis.Metabolism?.strain?.(s)),box(((s.t-(s.lastMeal??s.t))/H-10)/14))
  const cold=s=>box(Math.max((s.frost?.load||0)/90,(s.chill||0)/100,1-(s.thermalReserve??1)))
  const debt=s=>box((s.physio?.debt||0)/80)
  const grade=x=>x>=75?4:x>=52?3:x>=33?2:x>=16?1:0
  function dominant(p){
    return p.back>=p.hand&&p.back>=p.focus?0:p.hand>=p.focus?1:2
  }
  function log(s,minutes,key='workMinutes'){
    if(!(minutes>0&&Number.isFinite(minutes)))return
    const p=s.workload??=create()
    const task=motion(s,key)
    const worked=key==='workMinutes'
    const rush=s.bench?.command==='clockout'&&Number(s.bench.a)===1
    const chill=cold(s),nutrition=need(s),lack=debt(s)
    const handCold=Math.max(chill,box((s.frost?.numb||0)/100),box(((s.frost?.bite||0)+.5*(s.frost?.pernio||0))/100))
    const hour=s.t/H%24
    const dark=hour<=6||hour>22
    const cost=[1+.22*chill+.14*nutrition,1+.33*handCold+.1*nutrition,1+.42*lack+.2*Number(dark)+.17*nutrition]
    const gear=globalThis.Outfit?.effects(s)
    if(gear){
      cost[0]*=gear.knee
      if(dark)cost[2]*=gear.light
    }
    const h=minutes/60
    const span=(worked?1:.48)*h
    const accrued=x=>Math.max(0,x-3)**2
    const push=(accrued(p.bout+span)-accrued(p.bout))*.05/span
    for(const [i,k] of keys.entries()){
      const gain=7.5*task[i]*h*cost[i]*(1+push+(rush?.28:0))
      p[k]=clamp(p[k]+gain)
    }
    p.used=Math.min(60,p.used+minutes)
    p.bout=Math.min(16,p.bout+span)
    if(worked)p.last=s.t
  }
  function tick(s,api={}){
    const p=s.workload
    if(!p||s.t%H||p.at===s.t)return
    const free=box(1-p.used/60)
    p.used=0
    p.at=s.t
    const sleep=box(s.physio?.sleep?.at(-1)??(s.asleep?s.sleepQuality??1:0))
    const quiet=box(((s.t-p.last)/H-15)/10)
    const healing=free*(1-.31*need(s))*(1-.27*debt(s))*(1-.25*cold(s))
    const rest=.009+.015*sleep+.030*quiet
    p.back*=Math.exp(-healing*rest)
    p.hand*=Math.exp(-healing*(rest+.0015))
    p.focus*=Math.exp(-healing*(.011+.024*sleep+.024*quiet))
    p.bout*=Math.exp(-free*(.39+.35*sleep))
    const i=dominant(p),severity=grade(p[keys[i]])
    if(severity>p.warn&&severity>=3&&!s.asleep)api.note?.(s,['伸直腰','松开手','停下看一眼'][i],sensation(s))
    if(severity>=3||severity<=1)p.warn=severity
  }
  function assessment(s,job){
    const p=state(s)
    const use=target(job)
    return keys.map((k,i)=>p[k]*(.54+.46*use[i]))
  }
  function permitted(s,job){
    if(!s.workload)return ''
    const check=assessment(s,job)
    const load=Math.max(...check)
    if(load<69)return ''
    return ['腰还直不起来，这班先放下。','握不稳东西，这班先放下。','看串了好几行，这班先放下。'][check.indexOf(load)]+'歇一阵，再看轻些的活。'
  }
  const penalty=(s,job)=>s.workload?Math.min(15,Math.max(0,Math.ceil((Math.max(...assessment(s,job))-43)*.5))):0
  const words=[
    ['腰背松快','腰眼发紧','起身得慢一点','弯腰时要扶一下','直起腰费劲'],
    ['手腕灵活','腕子发紧','提手勒得慌','握把总要换手','捏不稳细件'],
    ['头脑清楚','心思飘了一下','单号要看两遍','常把相邻的行看串','跟不上叫号了']
  ]
  const advice=['搬卸和久坐都费腰，找一班少搬的活。','紧握和反复装配都费手，试试引导或值班。','开车、核单都要盯得久，留一段时间好好睡。']
  function sensation(s){
    const p=state(s),i=dominant(p)
    const level=grade(p[keys[i]])
    return level<2?'':words[i][level]+'。'+advice[i]
  }
  function observe(s){
    const p=state(s)
    return keys.map((k,i)=>{
      const level=grade(p[k])
      return {name:names[i],level,reading:words[i][level],value:Math.round(p[k])+' / 100',detail:advice[i]+'休息能缓过来，连续休息恢复得更快。'}
    })
  }
  function valid(s){
    const p=s.workload
    if(p===undefined)return true
    const finite=(v,top)=>Number.isFinite(v)&&v>=0&&v<=top
    return !!p&&keys.every(k=>finite(p[k],100))&&finite(p.bout,16)&&finite(p.used,60)&&
      Number.isSafeInteger(p.at)&&(p.at===-1||finite(p.at,s.t)&&p.at%H===0)&&
      Number.isSafeInteger(p.last)&&finite(p.last,s.t)&&Number.isInteger(p.warn)&&finite(p.warn,4)
  }
  globalThis.Workload=Object.freeze({create,valid,log,tick,permitted,penalty,sensation,observe})
})()
