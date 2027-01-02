import { panel, wallPlan } from './bedding.ts'
import { isProvider } from './ai-account.ts'
import { hasApp } from './subscriptions.ts'
import { cabinEditor } from './cabin-editor.ts'
import { vehiclePanel } from './vehicle-view.ts'
import { createVenueViews } from './venue-views.ts'
import { submitTo } from './player.ts'
import { createSaveTransfer } from './save-transfer.ts'
import { isWorldCommand } from './commands.ts'
import { element } from './room-elements.ts'
import { Shell } from './shell'
import { cash, fee, act, icon, note, timeLeft } from './ui-kit.ts'
import type { BrowserGame } from './browser'
import type { Seed, Scenario, WorldState as State, WorldEvent } from './state'
import type { PlaySession } from './play-session'
import { createStageViews } from './stage-views'
import { createPanels } from './panels'
import { createCityViews } from './city-views'

type Prompt = {
  title: string
  text: string
  yes: string
  callback: (() => void) | null
  content: string
  style: string
  from?: string
}

const $ = (query: string) => document.querySelector<HTMLElement>(query)
const focused = () =>
  document.activeElement instanceof HTMLElement ? document.activeElement.dataset.go : undefined
const scrollTo = (top = 0) => {
  const view = $('.scroll')
  if (view) view.scrollTop = top
}
export function startGame(game: BrowserGame) {
  const {
    AIAccount,
    Airwave,
    Aisle,
    AskDesk,
    Atlas,
    BarRoom,
    Bench,
    Benefits,
    Camp,
    Cargo,
    CatView,
    Charging,
    Cockpit,
    Coda,
    Curb,
    Desk,
    Dispatch,
    Driving,
    Film,
    FilmScene,
    FirstNight,
    Foley,
    Folio,
    ForecourtRoom,
    Frost,
    Habits,
    Handset,
    Haven,
    HawkerRoom,
    Hydration,
    Icon,
    Journey,
    Kitbag,
    Ledger,
    Linqin,
    LocalHeat,
    Masthead,
    Metabolism,
    Mixology,
    Pantry,
    Parking,
    PickupRoom,
    Places,
    Platform,
    Power,
    Purse,
    Radio,
    Repose,
    Rhinitis,
    Rime,
    SalvageRoom,
    Shangnanze,
    Slot,
    StoveRoom,
    StreetCat,
    TowerArt,
    Venues,
    W,
    Winter,
    WorkshopRoom,
    WorldSeed,
    animateCity,
  } = game
  const root = element(document, '#scene')
  const panels = element(document, '#panels')
  const titleAudio = document.querySelector('audio#theme')
  if (!(titleAudio instanceof HTMLAudioElement)) throw new Error('标题音轨未挂载')
  const theme = titleAudio
  const I = Icon

  const { when, day, clock, minute, forecast, road, power, level, zones, apps, loadMin, D } = W

  const venueViews = createVenueViews(game)
  const slot = Slot.open()

  const transfer = createSaveTransfer(Slot)
  const cfg = {
    sound: true,
    still: matchMedia('(prefers-reduced-motion: reduce)').matches,
    big: false,
    neutral: false,
    ...slot.preferences(),
  }
  let onStreet = false
  let openingTerms = { ...Benefits.setup(), seed: '' }
  function playing() {
    if (!s) throw new Error('尚未进入存档')
    return s
  }
  let s: State | null = null,
    path: string[] = [],
    pending: Prompt | null = null,
    toastId: ReturnType<typeof setTimeout> | undefined,
    previous = '',
    priorPane = '',
    recent = '',
    lastPick = 0
  const accountAlert = element(document, '#account-alert')
  let banTimer: ReturnType<typeof setTimeout> | undefined,
    unreadBan = false
  function clearBan() {
    clearTimeout(banTimer)
    accountAlert.replaceChildren()
    unreadBan = false
  }
  function applyStep(next: State, events: readonly WorldEvent[]) {
    if (s && !s.prologue && !s.aiAccount?.m?.banned && next.aiAccount?.m?.banned) unreadBan = true
    s = next
    if ((unreadBan || accountAlert.firstChild) && !s.aiAccount?.m?.banned) {
      if (accountAlert.querySelector('.qd-meme') || unreadBan) clearBan()
    }
    const ban = unreadBan && power(s).usable
    const reply = events.some((e) => e.title === '邮件 · Misanthropic')
    if (!ban && !reply) return
    clearBan()
    accountAlert.innerHTML =
      '<div>新邮件 · Misanthropic<button aria-label="收起邮件通知">' +
      I('close') +
      '</button></div>' +
      (ban ? AskDesk.banPicture() : '') +
      (AIAccount.canRead(s) ? AskDesk.mailLink(s) : '<small>手机 → 邮件</small>')
    banTimer = setTimeout(clearBan, 8500)
  }
  accountAlert.addEventListener('click', clearBan)
  function persist(fresh = false) {
    if (!s) return
    const prior = slot.notice
    slot.write(s, fresh)
    if (slot.notice && slot.notice !== prior) show(slot.notice, true)
  }

  const get = () => path.at(-1) || ''
  const isPhone = (p: string) =>
    p === 'vitals:body' ||
    p === 'weather:info' ||
    ['phone', 'plans', 'plan', 'app', 'battery', 'assistant', 'aiMail', 'benefits', 'wallet'].includes(
      p.split(':')[0]
    )
  const stage = () => (!s ? 'title' : onStreet || s.prologue ? 'porch' : s.mode)
  const show = (t: string, warn = false) => {
    const box = element(document, '#notice')
    box.innerHTML = (warn ? I('warn') : I('check')) + '<span></span>'
    element(box, 'span').textContent = t
    box.className = 'visible' + (warn ? ' rejected' : '')
    clearTimeout(toastId)
    toastId = setTimeout(() => (box.className = ''), 3900)
  }
  const submit = submitTo(W.step, ({ command, cause }) => {
    console.error('操作异常', command, cause)
    show('这一步没能完成，进度停在操作前。可以先在设置里导出存档。', true)
  })
  function pauseScene() {
    document.body.classList.toggle('ob-paused', document.hidden)
    Foley.pause(document.hidden || (!!s?.prologue && root.inert))
  }
  function syncAudio() {
    const enabled = cfg.sound && !document.hidden
    Foley.sync(s, cfg.sound, Radio.status().volume, cfg.still)
    pauseScene()
    if (s && !s.prologue) {
      theme.pause()
      Radio.sync({
        world: s,
        hour: Math.floor(minute(s) / 60),
        weather: forecast(s).sky,
        temp: W.temperature(s),
        day: day(s),
        area: zones[s.loc][0],
        night: minute(s) >= 1140 || minute(s) < 360,
      })
      Radio.enable(enabled)
    } else {
      Radio.title(theme, enabled && !s)
    }
  }
  document.addEventListener('visibilitychange', syncAudio)
  document.addEventListener('radio-request-enable', () => {
    cfg.sound = true
    savePrefs()
    syncAudio()
  })
  function savePrefs() {
    document.body.classList.toggle('still', cfg.still)
    document.body.classList.toggle('large', cfg.big)
    slot.configure(cfg)
  }

  function render() {
    const st = stage()
    if (st !== previous) {
      previous = st
      root.className = st
    }
    element(document, '#art').className = st
    if (st === 'title') Masthead.mount(slot.value, cfg.still)
    else Masthead.clear()
    if (s && st === 'end') Coda.mount(s, cfg.still)
    else Coda.clear()
    element(document, '#weather').className =
      st === 'porch' && s
        ? 'porch ' + (!s.prologue && (minute(s) >= 1080 || minute(s) < 360) ? 'nightfall' : '')
        : st === 'city' && s
          ? 'daytime ' +
            (minute(s) >= 1080 || minute(s) < 360
              ? 'nightfall'
              : minute(s) > 960 || minute(s) < 480
                ? 'dusk'
                : '')
          : st
    Shell.scene({ title, porch, city, office, end: ending }[st]())
    Rime.apply(st === 'city' ? s : null, cfg)
    Atlas.mount(st === 'city' ? s : null, { still: cfg.still, big: cfg.big })
    animateCity(st, s ? forecast(s).sky : '小雪', cfg.still)
    drawPanel()
    syncAudio()
    updateRadio()
    if (s?.prologue) {
      const btn = $('.ob-next')
      btn?.focus({ preventScroll: true })
      const drive = $('.ob-drive')
      if (drive && !cfg.still)
        drive.addEventListener(
          'animationend',
          () => {
            if (btn?.isConnected && !root.inert && !document.hidden) btn.click()
          },
          { once: true }
        )
    }
  }
  function updateRadio() {
    const target = $('#playing')
    if (target)
      target.textContent =
        s && Airwave.waiting(s) && Airwave.parked(s)
          ? '夜泊 · 有回信'
          : Radio.status().playing
            ? Radio.status().title
            : '车载电台'
  }
  setInterval(updateRadio, 1000)
  function transition(text: string) {
    const cover = element(document, '#transition')
    cover.innerHTML = '<b>' + text + '</b>'
    cover.getAnimations().forEach((a) => a.cancel())
    if (!cfg.still)
      cover.animate([{ opacity: 1 }, { opacity: 0.96, offset: 0.27 }, { opacity: 0 }], {
        duration: 840,
        easing: 'cubic-bezier(.32,0,.22,1)',
      })
  }
  const feedback = (value: string) => {
    if (cfg.sound) Foley.touch?.(value, s, cfg.still)
  }
  let windowDays = 7,
    inspectDay: number | null = null
  const session: PlaySession = {
    playing,
    slot,
    cfg,
    get,
    feedback,
    venueViews,
    get current() {
      return s
    },
    get path() {
      return path
    },
    get openingTerms() {
      return openingTerms
    },
    get onStreet() {
      return onStreet
    },
    get windowDays() {
      return windowDays
    },
    get inspectDay() {
      return inspectDay
    },
  }
  const cityViews = createCityViews(game, session)
  const { ui, town, car, handset } = cityViews
  const stages = createStageViews(game, session, cityViews)
  const { title, porch, city, office, ending } = stages
  const { pane, instruments } = createPanels(game, session, cityViews, stages)
  function resume() {
    if (!slot.value) return
    clearBan()
    onStreet = false
    s = structuredClone(slot.value)
    path = s.mode === 'city' && (s.bench || s.shift) ? ['shift'] : []
    render()
  }
  async function copySeed() {
    const node = $('#world-seed')
    if (!node || !slot.value) return
    try {
      await navigator.clipboard.writeText(WorldSeed.code((s ?? slot.value).seed))
      show('世界种子已复制，开局时可粘贴到工资单。')
    } catch {
      if (!node.isConnected) return
      const range = document.createRange()
      range.selectNodeContents(node)
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
      show('已选中世界编号，请手动复制。')
    }
  }
  function downloadSave(share: boolean) {
    if (!slot.value) return
    const stamp = '第' + day(slot.value) + '天-' + clock(slot.value.t).replace(':', '')
    const name = 'BRRnB-' + (share ? '副本-' : '备份-') + stamp + '-' + WorldSeed.code(slot.value.seed) + '.json'
    const result = transfer.save(slot.value, share, name)
    if (result._tag === 'Failure') show(result.failure.reason, true)
    else show(result.success.message, result.success.warn)
  }
  function importSave() {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    const load = transfer.select()
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      const result = await load(file)
      if (!result || get() !== 'settings' || pending) return
      if (result._tag === 'Failure') return show(result.failure.reason, true)
      const state = result.success
      const replacing = slot.value
      const caption = when(state.t) + ' · ' + zones[state.loc][0] + ' · ' + cash(state.l.cash)
      const journal = state.chats
        ? '含问津对话。'
        : replacing?.chats
          ? '不含问津对话。载入后，本机的对话也会被替换。'
          : '不含问津对话。'
      const action = replacing
        ? '将替换本机第 ' + day(replacing) + ' 天 ' + clock(replacing.t) + ' 的进度。'
        : '从这份存档继续。'
      const body =
        note(caption) +
        note(WorldSeed.code(state.seed)) +
        note(journal) +
        note(action) +
        (replacing ? act('backuphere', '先下载当前进度', 'glass') : '')
      ask(
        '载入第 ' + day(state) + ' 天的存档？',
        action,
        '载入',
        () => {
          const result = slot.replaceImport(state)
          if (!result.ok) {
            drawPanel()
            show(result.reason, true)
            return
          }
          resume()
        },
        body,
        'save-ticket'
      )
    }
    input.click()
  }
  let beforePanel: string | undefined
  function updateFilm() {
    const state = s || slot.value
    FilmScene.update(state ? minute(state) : 1200, cfg)
  }
  function drawPanel() {
    if (s && Rhinitis.pending(s) && !['settings', 'credits'].includes(get())) path = ['ticket']
    const shift = Venues.active(s)
    if (shift && s?.mode === 'city' && ![shift, 'settings', 'credits'].includes(get())) path = [shift]
    if (s?.vendor?.shift && !shift && s.mode === 'city' && !['vendor', 'settings', 'credits'].includes(get()))
      path = ['vendor']
    if (s?.journey && !s.transitShift && s.mode === 'city' && !['journey', 'settings', 'credits'].includes(get()))
      path = ['journey']
    if (s?.mode === 'city' && Driving.active(s) && !['shift', 'settings', 'credits'].includes(get()))
      path = ['shift']
    const key = get(),
      oldEl = $('.scroll')
    if (key !== 'settings' || pending) transfer.cancel()
    if (priorPane !== key || pending) {
      if (priorPane === 'energy') ForecourtRoom.pause()
      else venueViews.pause(priorPane)
    }
    const scroll = oldEl?.scrollTop || 0
    if (priorPane !== key && (priorPane?.startsWith('aisle:') || priorPane === 'pantry') && key !== 'pantry')
      Aisle.clear()
    const sheetType =
      key === 'settings' || key === 'credits'
        ? 'deck deck-' + key
        : Folio.handles(key)
          ? 'folio folio-' + key.split(':')[0]
          : key === 'setup'
            ? 'contract'
            : key === 'ticket'
              ? 'nasal-scene'
              : key.startsWith('diet:')
                ? 'diet'
                : key.startsWith('grid:')
                  ? 'gridline'
                  : key.startsWith('aisle:')
                    ? 'aisle'
                    : key === 'pantry'
                      ? 'pantry'
                      : isPhone(key)
                        ? 'handset'
                        : key === 'radio'
                          ? 'tuner'
                          : key === 'ribbon'
                            ? 'ribbon'
                            : /^(area|building):/.test(key)
                              ? 'neighborhood'
                              : key.startsWith('hub:')
                                ? 'hub'
                                : ''
    const same =
      (key === priorPane && key !== 'garage' && !key.startsWith('motorpool')) ||
      (/^rest(:|$)/.test(key) && /^rest(:|$)/.test(priorPane))
    if (!priorPane && key) beforePanel = focused()
    const prevFocus = focused()
    const venue = venueViews.get(key)
    const driving = (key === 'journey' && !s?.journey?.bus) || (key === 'shift' && !!s && Driving.active(s))
    const handoff = key === 'shift' && !!s && Bench.handoff(s)
    const newLeg =
      handoff && oldEl?.querySelector<HTMLElement>('.wd-haul')?.dataset.leg !== String(s?.bench?.step)
    const stage = !!venue || driving || handoff || key === 'energy' || key === 'curb'
    const resting =
      ['settings', 'credits'].includes(key) &&
      path.some(
        (k) =>
          venueViews.get(k) ||
          k === 'energy' ||
          (k === 'journey' && !s?.journey?.bus) ||
          (k === 'shift' && !!s && Driving.active(s))
      )
    const wasPlaying = !!panels.querySelector(':scope > .stage') || panels.classList.contains('resting')
    panels.classList.toggle('resting', resting)
    if (s && venue && !same) venue.room.enter(s)
    if (s && key === 'energy' && !same) ForecourtRoom.enter()
    const lesson = s && key.startsWith('guide:') ? FirstNight.view(s, key, ui) : null
    const [title, content] = lesson ? [lesson.title, lesson.body] : key ? pane() : ['', '']
    const moveWithinPhone = isPhone(key) && isPhone(priorPane) && !same
    const tools = sheetType === 'handset' ? handset().status(key) : ''
    root.inert = !!(pending || key)
    pauseScene()
    const top =
      '<header>' +
      (!stage && path.length > 1 ? icon('back', 'back', '返回') : '') +
      '<h2>' +
      title +
      '</h2>' +
      (key === shift ||
      driving ||
      (key === 'kitchen' && s?.cooking) ||
      key === 'ticket' ||
      key === 'journey' ||
      (key === 'vendor' && s?.vendor?.shift)
        ? icon('nav:settings', 'pause', '暂停')
        : icon('close', 'close', '关闭')) +
      '</header>'
    const prompt = pending
      ? '<div class="veil confirmBg" data-go="no"></div><section class="confirm' +
        (pending.style ? ' ' + pending.style : pending.content ? ' hs-confirm' : '') +
        '" role="alertdialog" aria-label="' +
        pending.title +
        '"><h2>' +
        pending.title +
        '</h2>' +
        (pending.content || note(pending.text)) +
        '<div>' +
        act('no', '返回', 'glass') +
        act('yes', pending.yes || '确认', 'primary', pending.callback ? '' : 'disabled') +
        '</div></section>'
      : ''
    const premium =
      s &&
      ((key === 'vitals:body' && W.instrument(s, 'body') === 3) ||
        (key === 'weather:info' && W.instrument(s, 'info') === 3))
    const type =
      sheetType +
      (venue ? ' ' + venue.skin : '') +
      (key === 'cargo' && car() && !s?.parking?.hold ? ' coach' : '') +
      (key === 'energy' ? ' forecourt' : '') +
      (key === 'curb' ? ' curbside' : '') +
      (premium ? ' ultra' : '') +
      (['journey', 'curb'].includes(key) ? ' onroad' : '') +
      (driving ? ' driving' : '') +
      (handoff ? ' waybill' : '') +
      (driving && key === 'shift' ? ' onroad' : '') +
      (key === 'phone' ? ' homephone' : '') +
      (same ||
      moveWithinPhone ||
      key.startsWith('building:') ||
      (key.startsWith('area:') && priorPane.startsWith('building:')) ||
      (key.startsWith('hub:') && priorPane.startsWith('hub:'))
        ? ' mounted'
        : '')
    const tower = sheetType === 'hub' ? town.tower(+key.split(':')[1], +key.split(':')[2]) : undefined
    Shell.panel({
      stage: stage ? { title, type, locked: !!pending, header: top, body: content } : undefined,
      dialog:
        !stage && key
          ? {
              title: title || '手机',
              type: lesson ? 'first-night mounted' : type,
              locked: !!pending,
              header: key === 'cargo' && car() && !s?.parking?.hold ? '' : (lesson?.header ?? tools + top),
              body: content,
              tower,
              ...instruments(key),
              tail: lesson?.tail ?? (tools ? act('phoneHome', '', 'homebar', 'aria-label="手机主屏"') : ''),
            }
          : undefined,
      prompt,
    })
    vehiclePanel(panels, () => Cargo.rig(playing()), cfg.still)
    cabinEditor(
      panels,
      s,
      () => Cargo.inspect(playing()),
      (change) => run(['fitout', change], 'same'),
      feedback
    )
    updateFilm()
    if (wasPlaying && !stage && !resting && !key && !cfg.still)
      element(document, '#world').animate([{ opacity: 0.48 }, { opacity: 1 }], {
        duration: 240,
        easing: 'steps(8,end)',
      })
    if (moveWithinPhone) Handset.transition(priorPane, key, cfg.still)
    if (same) scrollTo(newLeg ? 0 : scroll)
    if (s && driving && !pending) Cockpit.mount(s, cfg.still, Journey.motion(s))
    else Cockpit.pause()
    if (key === 'energy') ForecourtRoom.mount(same, cfg.still)
    if (key === 'curb') Curb.mount()
    if (venue)
      venueViews.mount(
        venue,
        same,
        cfg.still,
        !!pending,
        (ms) => {
          if (!s || Venues.active(s) !== key) return false
          const prior = s
          const args = [key, 'clock', String(ms)]
          if (!isWorldCommand(args)) return false
          const result = submit(s, args)
          if (!result || result.error) return false
          applyStep(result.s, result.events)
          persist()
          if (venue.room.continuous) {
            if (Venues.active(s) !== key) {
              venue.room.after(prior, s, args, result.events)
              if (s.mode !== 'city') path = []
              render()
              return false
            }
            Foley.action(prior, s, args, cfg.still)
            return s
          }
          return true
        },
        (action) => {
          if (pending || key !== get()) return
          feedback(action)
          clicked(action)
        }
      )
    if (key.startsWith('building:') && !same && !cfg.still)
      $('.site-grid + *')?.animate(
        [
          { opacity: 0.4, translate: '0 6px' },
          { opacity: 1, translate: '0 0' },
        ],
        { duration: 210, easing: 'ease-out' }
      )
    const focusKey = same ? prevFocus : !key ? beforePanel : ''
    const counterpart = focusKey
      ?.replace?.(/^checkup:(drop|add):/, (_, action) => 'checkup:' + (action === 'drop' ? 'add' : 'drop') + ':')
      .replace(/^camp:heater:(off|night|auto)$/, 'campview:heater')
    const focus = pending
      ? $('.confirm button')
      : lesson
        ? $('.fn-pick[aria-pressed="true"]') || $('.fn-next')
        : key === 'setup'
          ? $('.ct-close')
          : key === 'ticket'
            ? $('.rn-go')
            : focusKey
              ? Array.from((key ? panels : root).querySelectorAll<HTMLButtonElement>('button[data-go]')).find(
                  (b) =>
                    !b.closest('[inert]') &&
                    !b.disabled &&
                    b.offsetWidth &&
                    (b.dataset.go === focusKey || b.dataset.go === counterpart)
                )
              : null
    if (focus) focus.focus({ preventScroll: true })
    else if (!key && priorPane.startsWith('guide:')) $('.dockbtn')?.focus({ preventScroll: true })
    else if (key) $('.sheet header button')?.focus({ preventScroll: true })
    priorPane = key
  }
  const nav = (k: string): void => {
    if (k === 'winter' && s && Haven.street(s) && !Venues.active(s)) return run(['haven', 'enter'], '', true)
    if (k === 'stalls' || k === 'vendor:noodles') {
      HawkerRoom.door(k)
      k = 'hawker'
    }
    if (k === 'post' && s && !Dispatch.desk(s)) k = 'dispatch'
    if (k === 'aisle:market') return run(['produce', 'enter', 'market'], '', true)
    if (k.startsWith('pickup:')) {
      PickupRoom.route(+k.slice(7))
      k = 'pickup'
    }
    if (k === 'aisle:shop' || k === 'aisle:mart' || k === 'aisle:depot')
      return run(['retail', 'door', k.slice(6)], '', true)
    if (get().startsWith('battery:') && k.startsWith('battery:')) path.pop()
    if (get().startsWith('quick:') && k.startsWith('quick:')) path.pop()
    if (k.startsWith('salvage:')) {
      SalvageRoom.route(k.slice(8))
      k = 'salvage'
    }
    if (k.startsWith('kitchen:')) {
      StoveRoom.route(k.slice(8))
      k = 'kitchen'
    }
    if (/^rest(:|$)/.test(get()) && /^rest(:|$)/.test(k)) path.pop()
    if (k.startsWith('app:') && s && !level(s, k.slice(4))) k = 'plan:' + k.slice(4)
    element(document, '#notice').className = ''
    if (k === 'job' && path.includes(k)) path = path.slice(0, path.indexOf(k) + 1)
    if (k.startsWith('building:') && !get().startsWith('area:')) path.push('area:' + k.split(':')[1])
    if (get() !== k) path.push(k)
    drawPanel()
  }
  const ask = (
    title: string,
    text: string,
    yes: string,
    callback: Prompt['callback'],
    content = '',
    style = ''
  ) => {
    element(document, '#notice').className = ''
    pending = { title, text, yes, callback, content, style, from: focused() }
    drawPanel()
  }
  function start(mode: Scenario) {
    let seed: Seed
    try {
      seed = mode === 'ice' ? 2030 : WorldSeed.parse(openingTerms.seed)
    } catch {
      $('#start-seed')?.focus()
      show('世界编号不完整，请检查 BRR- 开头的种子。', true)
      return
    }
    const go = () => {
      onStreet = false
      s = W.begin(seed, mode, openingTerms)
      openingTerms = { ...Benefits.setup(), seed: '' }
      path = mode === 'ice' ? ['history'] : []
      persist(true)
      render()
      if (mode === 'ice') transition(when(s.t) + '　冻雨')
      else Desk.depart?.(cfg.still)
    }
    if (mode === 'ice' || slot.value || slot.notice)
      ask(
        mode === 'ice' ? '深冬 · 第 65 天' : '新的冬天',
        (mode === 'ice' ? '1 月 15 日，东站停水。手上有 ¥330，另有 ¥720 三天后结算。' : '从离职那天重新开始。') +
          (slot.value || slot.notice ? '将替换当前自动存档。' : ''),
        '开始',
        go
      )
    else go()
  }
  function run(args: readonly unknown[], next = '', quiet = false): void {
    if (!s) return
    if (!isWorldCommand(args)) {
      console.error('指令格式错误', args)
      show('这一步没能完成，进度停在操作前。', true)
      return
    }
    const old = s,
      oldPanel = get()
    const r = submit(s, args)
    if (!r) return drawPanel()
    if (r.error) {
      if (cfg.sound) Foley.reject?.(args, s, cfg.still)
      if (venueViews.get(oldPanel)?.room.reject?.(r.error)) return
      drawPanel()
      show(r.error, true)
      $('.sheet:not(.stage)')?.animate(
        cfg.still ? [] : [{ translate: '0' }, { translate: '-5px' }, { translate: '3px' }, { translate: '0' }],
        { duration: 225 }
      )
      return
    }
    if (
      ['drive', 'inn', 'transit', 'retail', 'produce', 'hawker'].includes(args[0]) &&
      element(document, '#notice').classList.contains('rejected')
    )
      element(document, '#notice').className = ''
    if (args[0] === 'grocer' || (args[0] === 'platform' && args[1] === 'takeout')) Aisle.clear(true)
    applyStep(r.s, r.events)
    Journey.prepare?.(old, s, args)
    const shift = Venues.active(s)
    if (s.mode === 'city') venueViews.get(oldPanel)?.room.after(old, s, args, r.events)
    if (
      s.mode === 'end' ||
      args[0] === 'mark' ||
      (old.barShift?.customer && r.events.some((e) => e.title === '回过神来'))
    )
      path = []
    else if (args[0] === 'aiAppeal') path[path.length - 1] = 'aiMail:latest'
    else if (old.prologue === 'reply' && args[1] === 'reply') path = ['guide:0']
    else if (shift) path = [shift]
    else if (['stream', 'openStream'].includes(args[0]) && !power(s).usable) path = ['phone']
    else if (['stream', 'openStream'].includes(args[0]) && Frost.canShelter(s) && !Frost.canShelter(old))
      path = ['care']
    else if (s.vendor?.shift) path = ['vendor']
    else if (s.journey) path = ['journey']
    else if (s.parking?.hold && (old.loc !== s.loc || !old.parking?.hold)) path = ['area:' + s.loc]
    else {
      const returning = venueViews.destination(old, s, args)
      if (returning) path = returning
      else if (oldPanel.startsWith('quick:')) path = []
      else if (next === 'same' && s.job === null && get() === 'job') path = []
      else if (next !== 'same') path = next ? (isPhone(next) && next !== 'phone' ? ['phone', next] : [next]) : []
    }
    if (s.mode === 'office' && args[0] === 'take') path = oldPanel.startsWith('drawer:') ? [oldPanel] : []
    persist()
    const steering =
      args[0] === 'drive' &&
      s.mode === 'city' &&
      s.t === old.t &&
      get() === oldPanel &&
      !!panels.querySelector(':scope > .stage.driving') &&
      (Driving.active(s) || (s.journey && !s?.journey?.bus))
    if (steering) drawPanel()
    else render()
    if (args[0] === 'aiAppeal') {
      const sent = $('.qd-letter[open] .qd-sent')
      sent?.focus({ preventScroll: true })
      sent?.scrollIntoView({ block: 'start' })
    }
    if ((args[0] === 'cat' || (args[0] === 'grocer' && oldPanel === 'cat:food')) && $('.scroll')) scrollTo()
    if (args[0] === 'subscribe') Handset.seal(args[1], cfg.still)
    if (args[0] === 'take') {
      Desk.taken(args[1], cfg.still)
      Foley.pack(
        args[1],
        W.coworkers(s).filter((p) => p.taken && r.s.t + p.left * 60 > old.t)
      )
    }
    if (s.mode === 'city') Foley.action(old, s, args, cfg.still)
    if (s.mode === 'city' && !venueViews.get(shift)?.ownReceipt) Purse.pulse(old, s, cfg.still, cash)
    if (old.prologue || s.prologue || Rhinitis.pending(s)) return
    const last = r.events.find((e) =>
      /^(签收|签退|交班|换电|充电|续费|修好|还清|面试结果|休息日|找回|取回|换下)/.test(e.title)
    )
    const echo = r.events.find((e) => e.title === '走神')
    const packageReady = Platform.arrival(old, s)
    const reel = r.events.find((e) => e.title === '林檎短剧')
    const call = r.events.find((e) => e.title === '跑一趟 · 未接来电' || e.title === '已回电')
    const setback = r.events.find((e) => /· (退件记录|空班记录)/.test(e.title))
    const sensation = Kitbag.feedback(old, s, args)
    const blackout = r.events.find((e) => e.title === '回过神来')
    const missed = old.outpatientShift && r.events.find((e) => e.title === '过号停诊')
    if (missed && s.mode === 'city') show(missed.text, true)
    else if (blackout && s.mode === 'city') show(blackout.text, true)
    else if (s.mode === 'city' && StreetCat.home(old) && StreetCat.parted(s))
      show(s.cat.phase === 'dead' ? '小黄毛没能熬过严寒。' : '小黄毛饿得跑出去找吃的了。', true)
    else if (args[0] === 'sleep' && s.mode === 'city' && s.dream?.reason === 'urge')
      show('被尿憋醒了。小腹胀得难受。', true)
    else if (old.campShift && s.mode === 'city' && args[0] === 'sleep') {
      const wake = r.events.find((e) => e.title.includes('醒来') || e.title === '没睡着')
      if (wake) show(wake.title + '　' + wake.text)
    } else if (old.campShift && !s.campShift && args[0] === 'camp' && args[1] !== 'leave')
      show(
        r.events.find((e) => e.title === '货棚警报' || e.title === '车内警报')?.text ||
          r.events.at(-1)?.text ||
          '值守员来挪车了。',
        true
      )
    else if (s.mode === 'city' && (s.metabolism?.drinkAt ?? 0) > (old.metabolism?.drinkAt ?? 0))
      show(Habits.sensation(s))
    else if (s.mode === 'city' && Hydration.urge(old) < 75 && Hydration.urge(s) >= 75)
      show('小腹发胀，想找间公厕。', true)
    else if (s.mode === 'city' && !Hydration.parched(old) && Hydration.parched(s))
      show('喝得太少，舌头干得发涩，站起来有点晕。', true)
    else if (setback && s.mode === 'city') show(setback.title + '　暂停派工', true)
    else if (call && s.mode === 'city') show(call.text)
    else if (packageReady && s.mode === 'city') show('取件通知 · ' + Platform.notice(s, packageReady))
    else if (sensation) show(sensation)
    else if (echo && s.mode === 'city') show(echo.text)
    else if (reel && s.mode === 'city' && (args[1] !== 'next' || !power(s).usable || !level(s, 'fun')))
      show(reel.text)
    else if (args[0] === 'task' && last?.title.startsWith('签退 · ') && s.mode === 'city')
      show(last.title + '　' + last.text)
    else if (
      !quiet &&
      last &&
      s.mode !== 'end' &&
      !s.journey &&
      !s.transitShift &&
      get() !== 'curb' &&
      !['wait', 'task', 'read', 'load', 'reserve', 'move', 'travel', 'take', 'open', 'drive'].includes(args[0])
    )
      show(last.title + (last.text.length < 28 ? '　' + last.text : ''))
    if (old.loc !== s.loc && !cfg.still) Atlas.ride(old.loc, s.loc)
    else if (args[0] === 'sleep' || args[0] === 'leave')
      transition(when(Math.min(s.t, W.end - 60)) + '　' + zones[s.loc][0])
    if (args[0] === 'take' && !W.officeLeft(s)) {
      const packed = s
      setTimeout(
        () => {
          if (s === packed && !pending && !document.hidden && (!get() || get().startsWith('drawer:')))
            run(['leave'], '', true)
        },
        cfg.still ? 100 : 820
      )
    }
    if (old.job && !old.loaded && !s.job && !old.job.replyBy && args[0] !== 'cancel' && args[0] !== 'deliver')
      show('留单已过期 · ' + old.job.name, true)
  }
  function clicked(value: string): void {
    const [k, a, b] = value.split(':')
    const confirm = (name: string, body: string, btn: string, args: readonly unknown[], next = 'same') => {
      ask(name, body, btn, () => run(args, next), '', get() === 'bar' ? 'br-sign' : '')
    }
    if (k === 'backuphere' && pending?.style === 'save-ticket') return downloadSave(false)
    if (k === 'yes' && pending) {
      const fire = pending.callback
      if (!fire) return
      pending = null
      fire()
      return
    }
    if (pending) {
      const { from } = pending
      pending = null
      drawPanel()
      if (from)
        Array.from((get() ? panels : root).querySelectorAll<HTMLButtonElement>('button[data-go]'))
          .find((b) => !b.closest('[inert]') && !b.disabled && b.dataset.go === from)
          ?.focus({ preventScroll: true })
      return
    }
    if (k === 'back' || k === 'close') {
      if (get() === 'curb' && Curb.back()) return
      if (
        get() === Venues.active(s) ||
        (get() === 'shift' && s && Driving.active(s)) ||
        (get() === 'kitchen' && s?.cooking) ||
        get() === 'ticket' ||
        get() === 'journey' ||
        (get() === 'vendor' && s?.vendor?.shift)
      ) {
        nav('settings')
        return
      }
      element(document, '#notice').className = ''
      if (k === 'back') path.pop()
      else path = []
      drawPanel()
      return
    }
    if (k === 'guide' && get().startsWith('guide:')) {
      path[path.length - 1] = value
      drawPanel()
      return
    }
    if (k === 'unmark' || (k === 'nav' && a === 'mark')) {
      if (!s) return
      const id = k === 'unmark' ? '' : b
      const zone = Places.get(id)?.zone ?? s.loc
      beforePanel = 'nav:area:' + zone
      const repeat = id && id === s.waypoint
      run(['mark', id])
      if (repeat) Atlas.adjust('waypoint')
      return
    }
    if (
      (s?.phoneOff || (s && k === 'nav' && a === 'aisle' && !power(s).usable)) &&
      (k === 'app' ||
        (k === 'nav' &&
          (['plan', 'plans', 'assistant', 'app'].includes(a) ||
            (a === 'aisle' && ['online', 'takeout', 'orders'].includes(b)))))
    )
      return nav('phone')
    if (k === 'nav') {
      if (a === 'aiMail') {
        clearBan()
        if (!s || !AIAccount.canRead(s)) return
      }
      if (b === undefined && value === 'nav:jobs' && path.includes('jobs')) {
        path = path.slice(0, path.indexOf('jobs') + 1)
        drawPanel()
        return
      }
      if (a === 'ribbon') inspectDay = null
      if (['shelf', 'pages'].includes(a) && path.includes(a)) {
        path = path.slice(0, path.indexOf(a) + 1)
        drawPanel()
        return
      }
      if (a === 'job' && s?.bench) return nav('shift')
      nav(value.slice(4))
      return
    }
    if (k === 'start') {
      openingTerms = { ...Benefits.setup(), seed: '' }
      nav('setup')
      return
    }
    if (k === 'contract') {
      openingTerms = { ...Benefits.setup({ ...openingTerms, [a]: +b }), seed: openingTerms.seed }
      Benefits.select(openingTerms, cfg.still)
      return
    }
    if (k === 'begin' || k === 'ice') {
      start(k === 'begin' ? 'start' : 'ice')
      return
    }
    if (k === 'continue' && slot.value) {
      resume()
      return
    }
    if (k === 'abandon' && s && get() === 'settings' && s.mode !== 'end') {
      ask(
        '放弃本局？',
        '清空本局自动存档，回到标题。想留一份进度，可以先返回设置，选「完整备份」。',
        '确认放弃',
        () => {
          if (slot.abandon()) {
            clicked('home')
            if (slot.notice) show(slot.notice, true)
          } else {
            drawPanel()
            show(slot.notice, true)
          }
        }
      )
      return
    }
    if (k === 'home') {
      clearBan()
      if (s && slot.value && slot.notice) persist()
      onStreet = false
      s = null
      path = []
      render()
      return
    }
    if (k === 'full') {
      const promise = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen?.()
      if (promise !== undefined) promise.catch(() => show('当前窗口无法全屏。', true))
      else show('当前窗口无法全屏。', true)
      return
    }
    if (k === 'import') {
      importSave()
      return
    }
    if (k === 'copyseed') return void copySeed()
    if (k === 'export' || k === 'share') return downloadSave(k === 'share')
    if (k === 'sound' || k === 'still' || k === 'large' || k === 'neutral') {
      const preference = k === 'large' ? 'big' : k
      cfg[preference] = !cfg[preference]
      savePrefs()
      render()
      return
    }
    if (!s) return
    if ((k === 'grocer' && a === 'online') || (k === 'platform' && a === 'takeout'))
      return confirm(...Aisle.approval(), [k, a, Aisle.basket()], 'aisle:orders')
    if (k === 'pantry' && a === 'buy') return run(['produce', 'enter', b], '', true)
    if (k === 'pantry' && Object.hasOwn(Pantry.gear, a)) return nav('aisle:depot')
    if (k === 'care' && ['shelter', 'clinic'].includes(a) && Haven.street(s) && !Venues.active(s))
      return run(['haven', 'rescue', a], '', true)
    if (k === 'sleep' && ['berth', 'quilt', 'refuge'].includes(a))
      return run(['haven', 'arrive', a + '.' + (b || '0')], '', true)
    if (k === 'sleep' && a === 'hotel' && !s.innShift) return run(['inn', 'bell', b ?? ''])
    const bay = Camp.key(s, k, a)
    if (bay && !s.campShift) {
      run(['camp', bay, b ?? ''])
      return
    }
    if (k === 'wallet' && a === 'boost') return run(['mobile', 'door', 'boost'], '', true)
    if (k === 'cabin' && (a === 'line' || a === 'strip')) {
      const item = panel(b)
      if (!item) return
      const q = wallPlan(s, item)
      const remove = a === 'strip'
      const title = (remove ? '揭下' : '满贴') + item.name
      const text = remove
        ? '这层会撕坏，不能收回。另一层原样保留。'
        : q.detail + '。' + (q.old ? '要先撕掉' + q.old.name + '，旧料不能再用。' : '贴在车上，换车时带不走。')
      return ask(title, text, (remove ? '揭下 ' : '动手 ') + (remove ? q.min / 2 : q.min) + ' 分钟', () =>
        run([k, a, b], remove ? 'same' : 'cargo')
      )
    }
    if (k === 'cabin' && a === 'repair') return run(['mobile', 'door', 'port'], '', true)
    if (k === 'mobile') return run([k, a, b], '', true)
    if (k === 'airwave' && a === 'enter') return run([k, a, b], '', true)
    const room = venueViews.get(get())?.room
    if (get() === 'energy' && k === 'forecourtview') {
      ForecourtRoom.select(s, a, b)
      drawPanel()
      return
    }
    if (room && k === get() + 'view') {
      room.select(s, a, b)
      drawPanel()
      return
    }
    if (room && k === get() && room.confirm) {
      const q = room.confirm(s, a, b ?? '')
      const args = [k, a, room.value?.(s, a, b ?? '') ?? b ?? '']
      if (q) confirm(...q, args)
      else run(args, 'same', true)
      return
    }
    switch (k) {
      case 'catBuy': {
        const q = CatView.offer(s, a)
        if (q.reason) show(q.reason, true)
        else nav('aisle:' + q.store.id)
        break
      }
      case 'cat': {
        const q = StreetCat.plan(s, a)
        if (!q || q.reason) show(q?.reason || '这会儿办不了。', true)
        else if (a === 'adopt')
          confirm(
            '领养小黄毛？',
            '安顿它要 20 分钟。猫粮和看病的钱都得你出。沿河清创 ¥96，东站全天接诊。店主叮嘱你，别让它饿跑了，寒夜里猫也会冻死。',
            '带它走',
            [k, a],
            'cat'
          )
        else if (a === 'decline')
          confirm(
            '交给救助站？',
            '花 5 分钟留好地址。这只猫由救助站接走，这次就不跟你走了。',
            '托店主联系',
            [k, a],
            'cat'
          )
        else if (q.kind === 'vet')
          confirm(
            q.name,
            '小黄毛 · ' + q.title + '，约 ' + timeLeft(q.min) + '。',
            '支付 ' + fee(q.price),
            [k, a],
            'cat'
          )
        else run([k, a], 'cat')
        break
      }
      case 'ask': {
        if (!isProvider(a)) return
        const input = AskDesk.payload(a)
        if (input) run(['ask', a, input], 'same', true)
        break
      }
      case 'aiAppeal':
        clearBan()
        run([k, +a], 'same', true)
        break
      case 'aiPlan': {
        if (!isProvider(a)) return
        const q = AIAccount.status(s, a)
        ask(
          '开通 ' + q.name,
          '',
          '支付 ¥' + q.price,
          () => run(['aiPlan', a], 'same', true),
          AskDesk.contract(s, a)
        )
        break
      }
      case 'local':
        path = ['area:' + s.loc]
        drawPanel()
        break
      case 'filter':
        path[path.length - 1] = 'contacts:' + a + ':' + b
        drawPanel()
        break
      case 'chooseFloor':
        path[path.length - 1] = 'hub:' + a + ':' + b
        drawPanel()
        break
      case 'floor':
        TowerArt.depart(s, +a, b)
        run([k, a, b], 'hub:' + s.loc + ':' + a)
        break
      case 'study':
        run([k, a, b], '', true)
        break
      case 'cabin':
      case 'wear':
      case 'tenant':
      case 'badge':
      case 'curtain':
      case 'tend':
      case 'care':
        run([k, a], 'same')
        break
      case 'ribbon':
        windowDays = +a
        inspectDay = +b
        drawPanel()
        break
      case 'meet':
      case 'drop':
      case 'pass':
        run([k, a, b], 'reply:' + a + ':' + k, true)
        break
      case 'academy':
      case 'patrol':
      case 'clockin':
      case 'clockout':
        run([k, a], '', true)
        break
      case 'retire':
        confirm(
          '提前收工',
          '放弃未结算的收入，垫付款不退。本区将登记空班，暂停派工。',
          '交还工牌',
          ['retire'],
          ''
        )
        break
      case 'task':
        run([k, a], '')
        scrollTo()
        break
      case 'opening':
        if (s.prologue) run([k, a], '', true)
        break
      case 'porch':
        if (s.mode !== 'city' || s.loc !== 0) return
        onStreet = true
        path = []
        element(document, '#notice').className = ''
        render()
        $('[data-go="depart"]')?.focus({ preventScroll: true })
        break
      case 'depart':
        if (!onStreet) return
        onStreet = false
        path = ['area:0']
        render()
        break
      case 'map':
        path = []
        drawPanel()
        Atlas.adjust(a, b)
        break
      case 'atlas':
        nav('atlas')
        break
      case 'site': {
        const [key, n] = get().split(':')
        if (key === 'building') path.pop()
        if (a !== 'all') path.push('building:' + n + ':' + a)
        drawPanel()
        if (a !== 'all') $('.site-grid button.chosen')?.focus({ preventScroll: true })
        break
      }
      case 'visit': {
        const v = W.visitPlan(s, +a, +b)
        if (!v) return show('这处地点现在无法拜访。', true)
        confirm(
          v.name,
          v.title + ' · ' + timeLeft(v.min) + '，费用 ' + fee(v.fee) + '。',
          '确认',
          ['visit', a, b],
          ''
        )
        break
      }
      case 'take':
        run(['take', a])
        break
      case 'leave':
        if (!W.officeLeft(s)) run(['leave'], '', true)
        else
          ask(
            '把箱子封好？',
            '工位钥匙一交，剩下的就取不回来了。',
            '交钥匙',
            () => run(['leave'], ''),
            Desk.seal?.(s),
            'dsk-confirm'
          )
        break
      case 'reclaim':
        confirm('补缴取车', '在出口办手续，约 5 分钟。', '支付 ' + cash(Parking.due(s)), [k], 'cargo')
        break
      case 'travel':
        if (Metabolism.intoxicated(s) && road(s, s.loc, +a).energy?.add === 0) {
          confirm(
            '酒后还要开车？',
            Habits.sensation(s) + '遮阳板上贴着一行字，喝酒不开车。',
            '仍然开往' + zones[+a][0],
            [k, a],
            ''
          )
        } else run([k, a], '', true)
        break
      case 'drive':
        run([k, a], '', true)
        break
      case 'permit':
      case 'stealth':
        if (k === 'permit')
          confirm(
            '登记本区日票',
            W.zones[s.loc][0] + ' · 自付款起 ' + Parking.hours(s) + ' 小时可重返，办理 5 分钟。留宿另计。',
            '支付 ¥' + Parking.dayRate(s),
            [k]
          )
        else run([k], 'parking')
        break
      case 'winter':
        run(['haven', 'enter', a], '', true)
        break
      case 'dispatch':
        if (a === 'call') run([k, a, b], 'same')
        else nav('dispatch')
        break
      case 'civic': {
        if (a === 'manual' || a === 'call') run([k, a], 'same')
        else if (a === 'auto')
          confirm(
            '开通代扣',
            '每月 10 日零点扣 ' + fee(Benefits.monthly) + '。资金不足时暂停市民服务。',
            '签约',
            [k, a]
          )
        else
          confirm(
            '专项扣除',
            W.date(Benefits.status(s).unpaid[0]).md + ' · 在线缴款 ' + fee(Benefits.monthly) + '。',
            '确认缴费',
            [k, a]
          )
        break
      }
      case 'wallet': {
        if (a === 'bill' && s.l.bill)
          confirm('补扣手机账单', '扣除 ' + cash(s.l.bill.arrears) + '，恢复线上付款。', '补扣', [k, a])
        else run([k, a], 'same')
        break
      }
      case 'grocer':
        run([k, a, Aisle.basket()], 'pantry', true)
        break
      case 'platform':
        if (a === 'wait') return nav('time')
        if (a === 'drop') {
          const prompt = PickupRoom.confirm(s, a, b)
          if (!prompt) return show('这张订单已经失效。', true)
          return confirm(...prompt, [k, a, Number(b)], 'aisle:orders')
        }
        run([k, a, Number(b)], ['eat', 'reheat'].includes(a) ? 'pantry' : 'aisle:orders', true)
        break
      case 'bar': {
        if (['soft', 'return', 'sip', 'savor'].includes(a)) BarRoom.request(s, [k, a], { fee, confirm, show })
        else if (a === 'take') {
          const q = Mixology.ticket(s)
          const issue = Mixology.issue(s)
          if (issue || !q) show(issue || '这会儿没有酒单。', true)
          else
            confirm(
              q.number ? '接下一杯？' : '接一杯' + q.drink.name + '？',
              q.guest[0] + '递来单子。备料 4 分钟，出杯结 ¥' + q.wage + '，小费另算。两点打烊，没出杯不结钱。',
              '系上围裙',
              [k, a]
            )
        } else if (a === 'quit') confirm('交还围裙？', '交接 1 分钟。这杯不结工钱。', '收工', [k, a])
        else if (a === 'wash') confirm('倒掉这杯？', '洗杯 3 分钟，客人的单子还留着。', '重新调', [k, a])
        else run([k, a, b], 'same', true)
        break
      }
      case 'habit':
        if (a === 'buy')
          confirm('买一盒烟？', Habits.pack + ' 支装，花 5 分钟。', '支付 ' + fee(Habits.price), [k, a])
        else if (a === 'bar') BarRoom.request(s, [k, a, b], { fee, confirm, show })
        else run([k, a], 'same')
        break
      case 'ration':
        run([k, a, b], 'same', true)
        break
      case 'kitchen':
        run([k, a, b], 'kitchen', true)
        break
      case 'checkup':
        run([k, a, b], 'same')
        if (!['drop', 'add'].includes(a) && $('.scroll')) scrollTo()
        break
      case 'rhinitis':
        run([k, a], a === 'pocket' ? '' : 'same', true)
        break
      case 'air':
      case 'heatkit': {
        if (k === 'heatkit' && a === 'buy') {
          const sheet = LocalHeat.options(s)
          const item = sheet?.actions.find((v) => v.go === value)
          if (!item || item.reason) show(item?.reason || '现在办不了。', true)
          else confirm(item.title, item.value + '　' + item.detail, '确认购买', [k, a, b])
        } else run([k, a, b], 'same')
        break
      }
      case 'vendor':
      case 'resale':
      case 'retrofit':
      case 'pantry':
      case 'energy':
      case 'garage':
        run([k, a, b], 'same')
        break
      case 'shelter': {
        const q = W.shelter(s, a === 'heat')
        if (q.fee && q.ticket) confirm('休息泊位', q.ticket.text + ' ' + q.text, '支付 ¥' + q.fee, [k, a], '')
        else run([k, a])
        break
      }
      case 'workshop': {
        if (a === 'call') {
          const q = WorkshopRoom.confirm(s, a, b)
          if (q) confirm(...q, [k, a, b])
        }
        break
      }
      case 'resolve': {
        const e = W.issues(s).find((v) => v.key === a)
        if (e)
          confirm(
            e.title,
            b === 'self' ? '工具箱自修，需 155 分钟。' : e.remedy + ' · ¥' + e.price + '，' + e.min + ' 分钟。',
            '确认处理',
            ['resolve', a, b],
            ''
          )
        break
      }
      case 'room':
        run(['haven', 'arrive', 'sit.' + a], '', true)
        break
      case 'walk':
        run([k, a], 'time:street')
        break
      case 'stream': {
        if (a === 'next') run([k, a], 'app:fun')
        else {
          let at
          if (a === 'clock') {
            const input = document.querySelector<HTMLInputElement>('#lq-stop')
            if (!input?.value || !input.reportValidity()) return
            const [h, m] = input.value.split(':').map(Number)
            at = s.t - (s.t % D) + (h * 60 + m) * 60
            if (at <= s.t) at += D
          } else
            at = a === 'at' ? Number(b) : Linqin.targets(s).find((q) => q.key === a && q.id === Number(b))?.at
          if (!at || at > W.end) {
            show('请核对停播日期。', true)
            return
          }
          const exact = a === 'clock' || a === 'at'
          confirm(
            '定时停播',
            '林檎短剧连续播放至 ' + when(at) + '。低电量时可能提前黑屏。',
            '开始连播',
            [get() === 'app:fun' ? k : 'openStream', exact ? 'at' : a, exact ? at : b],
            'app:fun'
          )
        }
        break
      }
      case 'handset':
        if (a === 'off')
          confirm('关机', '关机要 3 分钟，开机要 5 分钟。关机时收不到电话和消息。', '关机', [k, a], 'phone')
        else run([k, a], 'phone')
        break
      case 'replyJob':
        run([k], 'job')
        break
      case 'phoneHome':
        path = s.prologue ? [] : ['phone']
        drawPanel()
        break
      case 'app':
        if (!level(s, a)) {
          nav('plan:' + a)
          return
        }
        run(['open', a], 'app:' + a, true)
        break
      case 'term': {
        if (!get().startsWith('plan:' + a) || level(s, a)) return
        const before = Handset.termStart()
        path[path.length - 1] = 'plan:' + a + ':' + b
        drawPanel()
        Handset.termEnd(before, cfg.still)
        break
      }
      case 'sub': {
        if (!hasApp(a)) return
        const days = +get().split(':')[2] || W.subscriptionTerm(s, a)
        const q = W.subscription(s, a, +b, days)
        if (!q || !q.amount) break
        const title =
          apps[a][0] + ' · ' + W.plans[a][q.tier - 1].name + ' · ' + (q.upgrading ? '升级' : q.days + ' 天')
        const phone = handset()
        ask(
          title,
          '',
          '确认扣款',
          phone.barrier(q) ? null : () => run(['subscribe', a, { tier: q.tier, days: q.days }], 'plan:' + a),
          phone.confirm(a, q)
        )
        break
      }
      case 'record':
      case 'warm':
        run([k], 'same')
        break
      case 'listen':
      case 'move':
        run([k, a], 'same')
        break
      case 'reserve':
        run(['reserve', a.replaceAll('-', ':'), b], 'job')
        break
      case 'cancel':
        run(['cancel'])
        break
      case 'load':
        if (!s.job) return show('手上没有待装货的单子。', true)
        if (s.job.count) {
          const route = W.road(s, s.job.from, s.job.to, true)
          const fare = route.fee
          confirm(
            '到场验收 · ' + s.job.name,
            '垫付货款 ¥' +
              s.job.cost +
              (fare ? '，出车 ¥' + fare : '') +
              '。装货约 ' +
              loadMin(s, s.job) +
              ' 分钟。开工后交班不退。',
            route.energy?.add ? '先去补给站核单' : '付 ¥' + (s.job.cost + fare) + ' · 领货',
            ['load'],
            'job'
          )
        } else run(['load'], 'job')
        break
      case 'deliver':
        run(['deliver'], 'shift', true)
        break
      case 'bankPlug':
        run([k, a], 'battery')
        break
      case 'fastCharge': {
        const q = Charging.own(s, a, b, true)
        if (q.issue && !q.dark) return show(q.issue, true)
        const detail = (q.dark ? '最长 ' : '') + q.minutes + ' 分钟 · ' + (q.dark ? '最多 ' : '') + q.cost
        confirm(q.name + ' · ' + Power.ceiling + ' W', detail + '。', '接上充电线', [k, a, b], 'battery')
        break
      }
      case 'charge':
        return run(['mobile', 'door', a], '', true)
      case 'replace':
        return run(['mobile', 'door', 'shop'], '', true)
      case 'loan': {
        const q = Ledger.quote(s.l, s.t)
        if (q.rate === null || q.reason) return show(q.reason || '当前没有可用额度。', true)
        const amount = b ? Number(b) * 100 : q.available
        const interest = Ledger.interest(amount, q.rate)
        confirm(
          '签署周转合同',
          '本金 ' +
            cash(amount) +
            '，固定利息 ' +
            cash(interest) +
            '。工资扣 25%，' +
            when(s.t + 28 * D) +
            ' 起扣 40%。手机账单从 ' +
            when(Ledger.firstBill(s.t)) +
            ' 起每周另扣 ' +
            cash(Ledger.installment(amount + interest, s.t)) +
            '，共用一笔余欠。借款可消费，不可提现。欠付暂停网购和新订阅，次日补扣。提前结清不退息。',
          '签署放款',
          ['borrow', a, b]
        )
        break
      }
      case 'repay':
        confirm('结清周转合同', '本次还款 ' + cash(s.l.debt) + '，固定利息不退。', '确认还款', ['repay', a])
        break
      case 'buy':
        nav('aisle:depot')
        break
      case 'eat':
        run(['eat', a], 'same')
        break
      case 'sleep': {
        const minutes = b ? Number(b) : undefined
        const plan = W.sleepPlan(s, a, 0, minutes)
        if (!('kind' in plan)) return show(plan.issue, true)
        const issue = plan.issue || plan.parkingIssue || (plan.stay && !plan.stay.open ? plan.stay.reason : '')
        if (issue) {
          show(issue, true)
          break
        }
        const where = Winter.isDorm(s, a)
          ? W.winter(s).name
          : a === 'refuge'
            ? '急转床'
            : a === 'hotel'
              ? Shangnanze.lodging(s.loc)
              : a === 'stranded'
                ? '街边应急留宿'
                : a === 'lot'
                  ? '欠费留车过夜？'
                  : a === 'rough'
                    ? '路边休息'
                    : '停好车休息'
        const schedule = plan.parking.unregistered
          ? '街边留宿'
          : minutes
            ? '闹钟 · ' + timeLeft(minutes)
            : '自然醒'
        const atmosphere = [plan.feel, Repose.here(s, a)].filter(Boolean).join(' · ')
        const cost = plan.parking.due ? '先不付款。' : '本次费用 ¥' + plan.fee + '。'
        const detail = [
          schedule,
          atmosphere,
          cost,
          plan.notice,
          Kitbag.moveHint(s, plan),
          s.job ? '留单可能过期。' : '',
        ]
          .filter(Boolean)
          .join(' ')
        confirm(
          where,
          detail,
          a === 'lot' ? '留车过夜' : '躺下',
          minutes ? ['sleep', a, minutes] : ['sleep', a],
          ''
        )
        break
      }
    }
  }
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return
    const btn = e.target.closest<HTMLElement>('[data-go]')
    if (!btn || btn.matches(':disabled') || btn.closest('[inert]')) return
    const value = btn.dataset.go
    if (!value) return
    const now = performance.now()
    if (
      !value.startsWith('task:') &&
      !value.startsWith('drive:') &&
      !value.startsWith('ask:') &&
      !(
        venueViews.get(get()) &&
        (value.startsWith(get() + 'view:') || (Venues.active(s) && value.startsWith(get() + ':')))
      ) &&
      now - lastPick < 280 &&
      recent === value &&
      value !== 'back' &&
      value !== 'import' &&
      value !== 'atlas'
    )
      return
    lastPick = now
    recent = value
    if (cfg.sound && !s && theme.paused && value !== 'sound') syncAudio()
    feedback(value)
    clicked(value)
  })
  document.addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLInputElement)) return
    if (e.target.id === 'start-seed') openingTerms.seed = e.target.value
    if (e.target.id === 'start-savings') {
      const input = e.target
      input.value = Benefits.savingsText(input.value)
      openingTerms = { ...Benefits.setup({ ...openingTerms, savings: +input.value }), seed: openingTerms.seed }
      Benefits.select(openingTerms, cfg.still, true)
    }
    if (e.target.dataset.film && Film.adjust(e.target, FilmScene.prefs)) updateFilm()
    if (e.target.id === 'volume') {
      Radio.setVolume(+e.target.value / 100)
      syncAudio()
    }
  })
  document.addEventListener('keydown', (e) => {
    if (
      e.repeat ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.defaultPrevented ||
      e.isComposing ||
      (e.key !== 'Tab' &&
        e.key !== 'Escape' &&
        e.target instanceof Element &&
        e.target.matches('input,textarea,select'))
    )
      return
    if (e.key === 'Escape') {
      e.preventDefault()
      if (accountAlert.firstChild) return clearBan()
      if (pending || get()) clicked('back')
      else if (onStreet) clicked('depart')
      else nav('settings')
    }
    if (e.key === 'Tab' && (pending || get())) {
      const bs = [
        ...panels.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,a[href],summary'),
      ].filter((b) => !b.closest('[inert]') && b.offsetWidth)
      if (
        (e.shiftKey && bs[0] === document.activeElement) ||
        (!e.shiftKey && bs.at(-1) === document.activeElement)
      ) {
        e.preventDefault()
        bs[e.shiftKey ? bs.length - 1 : 0]?.focus()
      }
    }
    if (!pending && !path.length && s?.mode === 'city' && !onStreet) {
      if (e.key.toLowerCase() === 'm') clicked('atlas')
      const dest = { p: 'phone', c: 'cargo', r: 'radio' }[e.key.toLowerCase()]
      if (dest) nav(dest)
    }
  })
  window.addEventListener('storage', (event) => {
    if (!slot.changed(event)) return
    if (get() === 'settings') drawPanel()
    show(slot.notice, true)
  })
  savePrefs()
  render()
  if (slot.notice) show(slot.notice, true)
}
