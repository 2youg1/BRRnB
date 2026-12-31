import type { WorldState } from './state'
type State = WorldState & { chats?: Record<string, { places?: string[] }[]> }
export type Place = Readonly<{
  id: string
  zone: number
  district: string
  name: string
  kind: string
  go: string
}>
type Dependencies = {
  W: {
    zones: readonly (readonly [string, ...unknown[]])[]
    road(s: State, from: number, to: number, loaded: boolean): { min: number; walk?: boolean; bus?: boolean }
    power(s: State): { usable: number }
  }
  Grocer: { stores(z: number): Record<string, string> }
  Post: { name(z: number): string }
  Salvage: { local(z: number): boolean; title(z: number): string }
  Habits: { bars: Record<number, string> }
  Shangnanze: { roles: readonly (readonly string[])[]; streets: readonly (readonly string[])[] }
  Winter: { title(z: number): string }
  Clinic: { address(z: number): { name: string } | null }
  StreetCat: { clinics: Record<number, { name: string }> }
  Venues: { site(z: number, i: number): { id: string } | undefined }
  AIAccount: { status(s: State, key: string): { active: boolean } }
}
const kinds: [string, RegExp][] = [
  ['post', /邮局|劳务窗口|派工联|代收信箱|改收信地址/],
  ['haven', /避寒站|避寒点|避寒亭/],
  ['dorm', /集体宿舍|冬季宿舍|冬季床位/],
  ['vet', /宠物医院|动物医院|兽医|宠物诊所/],
  ['clinic', /医院|门诊|药房|诊所/],
  ['salvage', /旧货摊|回收站|旧货市场|寄卖摊/],
  ['mart', /超市|大卖场|商超/],
  ['bar', /酒吧|鸡尾酒吧/],
  ['toilet', /公厕|厕所|卫生间|洗手间/],
  ['water', /饮水点|饮水处|接水点|哪里接水|哪儿接水|接杯水/],
  ['shop', /便利店|小卖部|杂货店/],
  ['market', /菜市场?|早市/],
  ['hotel', /旅馆|酒店|旅店|招待所/],
  ['meal', /食堂|饭馆|饭摊|餐厅|面馆|汤面铺/],
  ['wash', /洗衣店|洗衣房/],
  ['bath', /澡堂|浴场/],
  ['bank', /银行/],
  ['library', /图书馆/],
  ['repair', /修车厂|汽修店/],
  ['walk', /拍照|散心|步道|海堤|观景台|公园/],
]
export function createPlaces(deps: Dependencies) {
  let index: Map<string, Place> | undefined
  function catalog() {
    if (index) return index
    const result = new Map<string, Place>()
    deps.W.zones.forEach(([district], zone) => {
      const names = new Set<string>()
      function add(key: string, name: string | undefined, kind: string, go: string) {
        if (!name || names.has(name)) return
        names.add(name)
        const id = key + '-' + zone
        result.set(id, Object.freeze({ id, zone, district, name, kind, go }))
      }
      for (const [kind, name] of Object.entries(deps.Grocer.stores(zone)))
        add(kind, name, kind, 'nav:aisle:' + kind)
      if (deps.Post.name(zone)) add('post', deps.Post.name(zone), 'post', 'nav:post')
      if (deps.Salvage.local(zone)) add('salvage', deps.Salvage.title(zone), 'salvage', 'nav:salvage')
      if (deps.Habits.bars[zone]) add('bar', deps.Habits.bars[zone].split(' · ').at(-1), 'bar', 'nav:bar')
      if (!deps.Shangnanze.roles[zone].includes('meal')) add('noodles', district + '汤面铺', 'meal', 'nav:galley')
      add('toilet', district + '公厕', 'toilet', 'care:toilet')
      add('haven', district + '避寒站', 'haven', 'nav:winter')
      if (deps.Winter.title(zone)) add('dorm', deps.Winter.title(zone), 'dorm', 'nav:winter')
      add('water', district + '公共饮水点', 'water', 'care:water')
      const clinic = deps.Clinic.address(zone)
      if (clinic) add('clinic', clinic.name, 'clinic', 'nav:outpatient')
      const vet = deps.StreetCat.clinics[zone]
      if (vet) add('vet', vet.name, 'vet', 'nav:vet:' + zone)
      deps.Shangnanze.streets[zone].forEach((name, i) => {
        const role = deps.Shangnanze.roles[zone][i]
        const kind = name.includes('图书馆')
          ? 'library'
          : role === 'fix'
            ? 'repair'
            : role === 'shop'
              ? 'site'
              : role
        const room = deps.Venues.site(zone, i)
        add('site' + i, name, kind, room ? 'nav:' + room.id : 'nav:building:' + zone + ':' + i)
      })
    })
    index = result
    return index
  }
  const get = (id: string) => (typeof id === 'string' ? catalog().get(id) : undefined)
  function search(s: State, question: string) {
    const q = question.replace(/[？?！!。，,·\s]/g, '').replace(/[吗呢呀啊]$/, '')
    const intent =
      /怎么走|怎么去|怎么到|在哪|哪里有|哪儿有|哪有|有没有|本区|这个街区|这片|这里|哪家|导航|标[注记]|地图|寻路|指路|附近|最近的|带我去|想去|找[个一下家到]|地址|位置|^去|^找/.test(
        q
      )
    const kind = kinds.find(([, pattern]) => pattern.test(q))
    if (!intent && !kind && q.length < 3) return null
    if (!intent && q.length > 12) return null
    if (/多少钱|价格|售价|怎么买|哪里买|哪里能买|哪儿买|保质|库存|运费|送达|配送|有货|便宜/.test(q)) return null
    const places = Array.from(catalog().values())
    const exact = places.find((p) =>
      intent ? q.includes(p.name.replaceAll('·', '')) : q === p.name.replaceAll('·', '')
    )
    if (exact) return [exact]
    if (!kind || (!intent && !q.endsWith(q.match(kind[1])?.[0] ?? ''))) return null
    const district = deps.W.zones.findIndex(([name]) => q.includes(name))
    const local = /本区|这个街区|这片|这里/.test(q)
    let matches = places.filter((p) => p.kind === kind[0])
    if (district >= 0 || local) matches = matches.filter((p) => p.zone === (district >= 0 ? district : s.loc))
    else {
      const short = matches.filter(
        (p) => q.includes(p.district.slice(0, 2)) || (p.district === '沿河老城' && q.includes('老城'))
      )
      if (short.length) matches = short
    }
    return matches
      .map((p) => ({ p, min: deps.W.road(s, s.loc, p.zone, !!s.loaded).min }))
      .sort((a, b) => a.min - b.min || a.p.zone - b.p.zone)
      .slice(0, 3)
      .map(({ p }) => p)
  }
  function directions(s: State, q: string) {
    const results = search(s, q)
    if (!results) return null
    const best = results[0]
    if (!best) return { id: '', chat: false, text: '这个街区没查到。', suggestions: [], links: [] }
    const nearby = best.zone === s.loc
    const r = deps.W.road(s, s.loc, best.zone, !!s.loaded)
    const text = nearby
      ? best.name + '就在' + best.district + '。'
      : best.name +
        '在' +
        best.district +
        '，' +
        (r.walk ? '步行' : r.bus ? '坐公交' : '开车') +
        '约 ' +
        r.min +
        ' 分钟。'
    return {
      id: '',
      chat: false,
      text,
      places: results.map((p) => p.id),
      suggestions: [],
      links: results.map((p) => ({ title: p.name, go: 'nav:mark:' + p.id })),
    }
  }
  function available(s: State, id: string) {
    return (
      !!get(id) &&
      deps.W.power(s).usable > 0 &&
      Object.entries(s.chats || {}).some(
        ([k, rows]) => deps.AIAccount.status(s, k).active && rows.some((r) => r.places?.includes(id))
      )
    )
  }
  return Object.freeze({ get, directions, available })
}
export type PlacesApi = ReturnType<typeof createPlaces>
