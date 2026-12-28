;(() => {
  'use strict'

  const H = 3600
  const D = 24*H
  const limit = 100*D
  const rad = Math.PI/180
  const {sin,cos,exp} = Math
  const clamp = (x,lo=0,hi=1) => Math.max(lo,Math.min(x,hi))
  const round = x => (Math.round(10*x)||0)/10
  const ease = x => (1-cos(Math.PI*clamp(x)))/2
  const mix = (a,b,f) => a+(b-a)*f
  const bell = (x,width) => ease(1-Math.abs(x)/width)
  const compass = ['北风','东北风','东风','东南风','南风','西南风','西风','西北风']
  const districts = [
    [26, .78, .14, .66, .04, -.3, '厂墙挡风，门洞穿堂'],
    [5, 1.06, .88, .18, .35, -.1, '渔排临海，堤顶迎风'],
    [9, .44, .12, .49, 1, .1, '河巷风小，低处易起雾'],
    [33, .81, .08, 1, .05, .4, '楼群蓄热，街口阵风'],
    [42, 1.01, .05, .42, .07, .55, '高架下方有横风'],
    [17, .94, .07, .12, .3, .35, '货场开阔，夜里散热快'],
    [7, 1.19, .72, .21, .09, -.6, '船坞朝北，海风直入'],
    [36, 1.38, 1, 0, .03, -.45, '岬角三面临海，无处挡风'],
    [148, .61, .02, .33, .69, -.25, '山谷背风，冷空气下沉'],
    [288, 1.14, .01, .21, .03, -.5, '山脊高处，迎风坡偏冷'],
    [53, 1.12, .03, .08, .36, .65, '跑道平坦，少有遮蔽'],
    [12, .93, .63, .38, .15, .5, '滨湾步道，海风带湿气'],
    [251, 1.11, 0, .23, .06, -.52, '山口月台，冷风沿铁轨下行'],
    [6, .89, .76, .16, .28, -.19, '筒仓背风，栈桥湿滑'],
    [37, .47, .03, .78, .64, .14, '院落挡风，背阴巷积冷'],
    [19, .84, .09, .97, .36, .34, '楼群临江，堤上横风'],
    [66, 1.08, 0, .27, .14, .58, '环道开阔，站棚两头透风'],
    [23, .98, .03, .11, .49, .22, '道岔低洼，雾贴着枕木'],
    [4, 1.32, .98, .13, .03, -.59, '船台向海，风卷着雪粒'],
    [59, .77, .8, .22, .15, -.37, '半岛背坡，海雾贴岸'],
    [118, .56, 0, .53, .52, -.12, '校舍沿坡，墙根避风'],
    [462, 1.23, 0, 0, 0, -.57, '高坡果园，无遮无挡'],
    [44, 1.06, .07, .26, .23, .61, '货坪连着跑道，穿堂风急'],
    [21, .7, .44, .6, .11, .46, '展馆背街，巷尾通海']
  ].map(([elevation,exposure,sea,urban,basin,lag,shelter])=>({elevation,exposure,sea,urban,basin,lag,shelter}))

  function sunlight(seconds) {
    const h = seconds%D/H
    const g = 2*Math.PI*(315+seconds/D-.5)/365
    const offset = 229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g))
    const decl = .006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)-.002697*cos(3*g)+.00148*sin(3*g)
    const latitude = 36*rad
    return Math.max(0,sin(latitude)*sin(decl)+cos(latitude)*cos(decl)*cos((15*h+offset/4-180)*rad))
  }

  function apparent(temp,wind) {
    const mph = wind/.44704
    if(temp>=10||mph<=3)return temp
    const f = temp*1.8+32
    const chill = (35.74+.6215*f+(.4275*f-35.75)*mph**.16-32)/1.8
    return mix(temp,Math.min(temp,chill),ease((mph-3)/2)*ease(10-temp))
  }

  function dayProfile(s,api,d) {
    const day = clamp(d,1,100)
    const daily = api.forecast(s,day)
    const word = api.seedAt(s.seed,day)
    const phase = (word>>>24)/255
    const amplitude = ((word>>>16)&255)/255
    const skew = ((word>>>8)&255)/255
    const wet = daily.storm?1:daily.sky==='小雪'?.49:0
    const cover = wet?.81:daily.sky==='多云'?.54:.12
    return {
      high:daily.high, low:daily.low, sky:daily.sky, storm:daily.storm,
      wet, peak:7.5+9*phase, strength:.78+.4*amplitude,
      cloud:cover+.12*(amplitude-.5), bearing:-65+94*skew+52*wet,
      pressure:1021-.28*daily.high-4*cover+4*(skew-.5),
      gradient:.55+.72*amplitude+.63*wet
    }
  }

  function passage(today,h,lag) {
    const x = h-today.peak-lag
    const core = bell(x,6.5)
    const wake = bell(x-2,4.8)
    const depth = today.wet*today.strength
    return {
      x, core:core*depth, wake:wake*depth,
      pressure:depth*(-10*core+2*bell(x-4,2.8)),
      band:depth*(.81*bell(x+.6,4.2)+.35*bell(x+3.7,2.2)+.27*wake)
    }
  }

  function layers(previous,today,next,h,lag) {
    const a = h<12?previous:today
    const b = h<12?today:next
    const f = ease(h<12?(h+12)/24:(h-12)/24)
    const blend = key => mix(a[key],b[key],f)
    const front = passage(today,h,lag)
    const pressure = blend('pressure')+front.pressure+.44*cos((h-10)*Math.PI/6)
    return {
      x:front.x,core:front.core,wake:front.wake,band:front.band,
      pressure,cloud:blend('cloud'),gradient:blend('gradient'),bearing:blend('bearing')
    }
  }

  function at(s,api,seconds=s.t,zone=s.loc) {
    const t = clamp(seconds,0,limit-1)
    const place = districts[zone]||districts[0]
    const {elevation,exposure,sea,urban,basin,lag,shelter} = place
    const stamp = {t}
    const d = api.day(stamp)
    const h = api.minute(stamp)/60+t%60/H
    const prev = dayProfile(s,api,d-1)
    const today = dayProfile(s,api,d)
    const next = dayProfile(s,api,d+1)
    const {high,low,sky,storm} = today
    const {x,pressure,band,core,wake,gradient,bearing,cloud:cover} = layers(prev,today,next,h,lag)
    const past = h>=3?layers(prev,today,next,h-3,lag):layers(prev,prev,today,h+21,lag)
    const trend = round(round(pressure)-round(past.pressure))
    const cloud = clamp(cover+.42*core+.17*band+.055*sin(h*Math.PI/3+lag))
    const light = sunlight(t)
    const night = (1+cos((h-2)*Math.PI/12))/2
    const thaw = low<=-47?3:2
    const baseline = h<2?mix(prev.high,low,ease((h+10)/12)):h<14?mix(low,high,ease((h-thaw)/(14-thaw))):mix(high,next.low,ease((h-14)/12))
    const local = -.0065*elevation+urban*(.45+1.08*night)+sea*(2.45*night-.75)-1.55*basin*night*(1-cloud)
    const temp = Math.max(h>=2&&h<thaw?-50:-49.9,baseline+local)
    const angle = bearing+12*sin(h*Math.PI/6+lag)+33*core-81*wake+23*sea*light
    const degrees = (Math.round(angle)+360)%360
    const dir = compass[Math.round(degrees/45)%8]
    const headwind = Math.max(0,cos(angle*rad))
    const baseWind = 2.35*gradient+1.5*light+2.4*core+3.8*wake+.29*Math.abs(pressure-past.pressure)
    const wind = baseWind*exposure*(.95+.13*headwind+.06*sin(h*Math.PI/2+lag))
    const gust = round(wind*(1.32+.11*urban+.12*wake+.06*cos(h*Math.PI/1.5+lag))+.45)
    const precip = round(band*(today.storm?1.65:.94)*(1+.19*sea+.0004*elevation))
    const rh = clamp(45+26*cloud+16*night+9*sea+basin*night*(21-6*cloud)+16*band-2.3*local,24,100)
    const gamma = Math.log(rh/100)+17.67*temp/(243.5+temp)
    const dew = Math.min(temp,243.5*gamma/(17.67-gamma))
    const fog = ease(1-(temp-dew)/2)*ease(1-wind/4)*(.25+.75*basin)
    const visibility = round(1/(.027+.031*cloud+.016*urban+1.2*fog+(.52+.89*(1-today.wet))*band+.11*core*wind))
    const uv = round(10*light**2*(1-.76*cloud**2)*(1+elevation/10000))
    const stationPressure = round(pressure*exp(-9.80665*elevation/(287.05*(273.15+temp+.00325*elevation))))
    const regime = fog>.35?'低处起雾':storm?(x<0?'冻雨锋前':x<5?'锋后转'+dir:'冷空气过境'):
      today.wet?(band>.12?(temp>2?'降水带过境':'雪带过境'):'层云低垂'):sky==='多云'?'云层过境':light?'晴空日照':'晴夜降温'
    return {
      at:t,temp:round(temp),feel:round(apparent(temp,wind)),wind:round(wind),dir,degrees,gust,rh:Math.round(rh),
      pressure:round(pressure),trend,uv,dew:round(dew),precip,visibility,
      sky,storm,high,low,shelter,elevation,stationPressure,cloud:Math.round(100*cloud),regime
    }
  }

  function outlook(s,api,tier) {
    if(tier!==1&&tier!==2)return []
    const step = tier===1?6*H:3*H
    const end = Math.min(limit,(api.day(s)+(tier===1?1:3))*D)
    const points = []
    for(let t=(Math.floor(s.t/step)+1)*step;t<end;t+=step)points.push(at(s,api,t))
    const peak=(api.forecast(s).coldest-1)*D+2*H
    if(tier===2&&peak>s.t&&peak<end)points.push(at(s,api,peak))
    return points.sort((a,b)=>a.at-b.at)
  }

  globalThis.Climate = {at,outlook,urban:zone=>districts[zone]?.urban??0}
})()
