import { day } from './calendar.ts'
import { active } from './venues.ts'
import { htmlText } from './markup.ts'
import { WorldSeed } from './seeds.ts'
import { Film, type FilmPreferences } from './film.ts'
import { element } from './room-elements.ts'
import type { WorldState as State } from './state'
import type { RhinitisApi } from './rhinitis'
type Track = { id: number; title: string; duration: number; family?: string; liner: string }
type Ui = {
  s: State | null
  saved: State | null
  cfg: { sound: boolean; still: boolean; big: boolean; neutral: boolean }
  when: (t: number) => string
  storage?: string
  act: (go: string, label: string, cls?: string, attrs?: string) => string
  I: (key: string) => string
}
type Services = {
  Tracks?: readonly Track[]
  Rhinitis: RhinitisApi
  Radio: { status(): { volume: number } }
  FilmScene?: { prefs: FilmPreferences }
}
export function createConsoleDeck(services: Services) {
  const pad = (n: number) => String(n).padStart(2, '0')
  const marks = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('')
  const svg = (w: number, h: number, art: string) =>
    '<svg viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" fill="none" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">' +
    art +
    '</svg>'
  const screws = '<i class="cd-studs" aria-hidden="true"></i>'
  const plate = '<span class="cd-stripes" aria-hidden="true"></span>'
  const lamp = '<i class="cd-light" aria-hidden="true"></i>'
  const switcher = '<i class="cd-gate" aria-hidden="true"><i></i></i>'
  const side = (txt: string) => '<span class="cd-side">' + txt + '</span>'
  const roller = (x: number, y: number) =>
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ')"><circle r="10.5" fill="#111b20" stroke="#ccc6a8" stroke-width="2"/><circle r="7" stroke="#f2e9cb" stroke-width="3.8" stroke-dasharray="3 4.33"/><circle r="3.1" fill="#39464c"/></g>'
  const tape = svg(
    124,
    74,
    '<rect x="1" y="1" width="122" height="72" rx="5" stroke="#101416" fill="#424b49"/><rect x="3" y="3" width="118" height="68" rx="3" fill="#202a2c" stroke="#74756a"/><rect x="7" y="7" width="110" height="48" rx="2" fill="#ddd6b3"/><path d="M7 14H117V20H7Z" fill="#cf592c"/><path d="M7 23H117V28H7Z" fill="#e8a54b"/><rect x="17" y="21" width="90" height="27" rx="13.5" stroke="#383d36" stroke-width="1.5" fill="#121d20"/><rect x="45" y="27" width="34" height="15" rx="2" fill="#cba777"/><path fill="#674838" d="M45 27H61Q65 34 61 42H45ZM79 27H76Q72 34 76 42H79Z"/>' +
      roller(31, 34.5) +
      roller(93, 34.5) +
      '<path d="M18 71L23 58H101L106 71" fill="#40494c" stroke="#788076"/>' +
      [32, 46, 78, 92].map((x) => '<circle cx="' + x + '" cy="66" r="3.5" fill="#101c20"/>').join('') +
      '<path d="M5 5H7M117 5H119M5 69H7M117 69H119" stroke="#c9c8b8" stroke-linecap="round" stroke-width="2"/>'
  )
  const eq = svg(
    31,
    24,
    '<path d="M2 11V14M7 7V18M12 2V22M17 9V17M22 5V20M27 10V14" stroke="currentColor" stroke-width="2.8"/>'
  )
  const duplicate = svg(
    24,
    24,
    '<path d="M4 17H2V2H14V5M7 7H17L22 12V22H7ZM16 7V13H22M10 16H18M10 19H15" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'
  )
  const motion = svg(
    24,
    24,
    '<path d="M3 7H8M1 12H8M4 17H8M12 5L21 12L12 19Z" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/>'
  )
  const textIcon = svg(
    24,
    24,
    '<path d="M3 20L9 4L15 20M5 15H13M19 4V12M15 8H23" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>'
  )
  const tempIcon = svg(
    24,
    24,
    '<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="M12 5A7 7 0 0 0 12 19Z" fill="currentColor"/>'
  )
  const led = (v: number, on: boolean) => (on ? (v ? '开启' : '零音量') : '静音')
  const scale =
    '<span class="cd-scale" aria-hidden="true">' +
    marks(51, (i) => '<i' + (i % 10 ? '' : ' data-mark="' + i * 2 + '"') + '></i>') +
    '</span>'
  function receiver({ act, I, cfg }: Ui) {
    const v = Math.round(services.Radio.status().volume * 100)
    const sound = cfg.sound
    const power = act(
      'sound',
      I(sound ? 'sound' : 'mute') + '<span>音乐与音效</span>' + lamp,
      'cd-power',
      'role="switch" aria-checked="' + sound + '"'
    )
    return (
      '<div class="cd-receiver" style="--cd-volume:' +
      v +
      '%" data-on="' +
      sound +
      '">' +
      '<div class="cd-meter"><span class="cd-read">' +
      eq +
      '<span>音量</span><output for="volume" aria-hidden="true">' +
      v +
      '</output><b>%</b><small>' +
      led(v, sound) +
      '</small></span>' +
      '<span class="cd-vu" aria-hidden="true"><i></i></span></div>' +
      power +
      '<div class="cd-slider">' +
      scale +
      '<input id="volume" type="range" min="0" max="100" value="' +
      v +
      '" aria-label="音乐音量" aria-valuetext="' +
      v +
      '%"></div></div>'
    )
  }
  function settings(ui: Ui) {
    const { s, saved, cfg, act, I, when, storage } = ui
    const last = typeof document === 'undefined' ? undefined : document.activeElement?.getAttribute('data-go')
    const returning = typeof document !== 'undefined' && document.querySelector('.sheet.deck-credits')
    const control = (id: string, name: string, mark: string, on: boolean) =>
      act(
        id,
        mark + '<span>' + name + '</span>' + switcher,
        'cd-control' + (last === id ? ' cd-engage' : ''),
        'role="switch" aria-checked="' + on + '"' + (id === 'still' ? ' aria-label="减少动态效果"' : '')
      )
    const live = saved ? '第 ' + day(saved) + ' 天' : '空白磁带'
    const seed = (s ?? saved)?.seed
    const serial =
      seed == null
        ? ''
        : '<div class="cd-seed"><div><small>世界种子</small><code id="world-seed">' +
          htmlText(WorldSeed.code(seed)) +
          '</code></div>' +
          act('copyseed', '复制', 'cd-key', 'aria-label="复制世界种子" aria-describedby="world-seed"') +
          '</div>'
    const label = saved ? when(saved.t) : '暂无存档'
    const key = (id: string, text: string, ico: string, style = '', attr = '') =>
      act(id, I(ico) + '<span>' + text + '</span>', 'cd-key ' + style, attr)
    return (
      '<div class="cd-console' +
      (returning ? ' cd-return' : '') +
      '">' +
      (s
        ? '<div class="cd-pair cd-play">' +
          key('close', '继续游戏', 'play', 'cd-start') +
          key('home', storage ? '回到标题' : '保存并回标题', 'exit') +
          '</div>'
        : '') +
      receiver(ui) +
      '<section class="cd-bank" aria-label="画面">' +
      control('still', '减少动效', motion, cfg.still) +
      control('large', '加大文字', textIcon, cfg.big) +
      control('neutral', '冷暖滤镜', tempIcon, !cfg.neutral) +
      act('full', I('full') + '<span>切换全屏</span>' + plate, 'cd-control cd-wide') +
      '<fieldset class="cd-film" aria-label="昼夜影调"' +
      (cfg.neutral ? ' disabled' : '') +
      '>' +
      Film.controls(services.FilmScene?.prefs ?? Film.load()) +
      '</fieldset></section><section class="cd-storage" aria-label="本地存档">' +
      '<div class="cd-tape' +
      (saved ? '' : ' cd-empty') +
      '">' +
      screws +
      tape +
      '<div><small>' +
      (storage ? '本次进度' : saved ? '本机存档' : '') +
      '</small><b>' +
      live +
      '</b><span>' +
      label +
      '</span></div><i class="cd-grille" aria-hidden="true"></i></div>' +
      serial +
      (storage ? '<p class="cd-issue" role="status">' + htmlText(storage) + '</p>' : '') +
      '<div class="cd-pair cd-files">' +
      key('export', '完整备份', 'save', '', 'aria-label="完整备份，保留 AI 对话"' + (saved ? '' : ' disabled')) +
      act(
        'share',
        duplicate + '<span>分享副本</span>',
        'cd-key cd-share',
        'aria-describedby="cd-share-note"' + (saved ? '' : ' disabled')
      ) +
      key('import', '载入存档', 'down', '', 'aria-label="载入存档，选择本地 JSON 文件"') +
      '</div><p id="cd-share-note">进度只存本机，清除网站数据前请完整备份。分享副本不含 AI 对话。</p></section>' +
      (s?.mode === 'city' &&
      !s.bench &&
      !s.shift &&
      !s.journey &&
      !s.cooking &&
      !s.vendor?.shift &&
      !active(s) &&
      !services.Rhinitis.pending(s)
        ? act('nav:guide:0', I('list') + '<span>重看新手教程</span>' + side('大白龙') + I('arrow'), 'cd-info')
        : '') +
      act(
        'nav:credits',
        '<i class="cd-mini" aria-hidden="true"></i><span>制作与原声</span>' +
          side((services.Tracks?.length || 0) + ' 首') +
          I('arrow'),
        'cd-info'
      ) +
      (s && s.mode !== 'end' ? key('abandon', '放弃本局', 'exit', 'cd-abandon') : '') +
      '</div>'
    )
  }
  function duration(n: number, long = false) {
    const whole = Math.round(n)
    return (long ? Math.floor(whole / 3600) + ':' : '') + pad(Math.floor(whole / 60) % 60) + ':' + pad(whole % 60)
  }
  const total = (list: readonly Track[]) => list.reduce((dt, r) => dt + r.duration, 0)
  function panorama() {
    const blocks = marks(30, (i) => {
      const x = 10 * i - 12
      const h = 4 + ((i * 53) % 29)
      return (
        '<path fill="#355960" d="M' +
        x +
        ' 183v-' +
        h +
        'h12v' +
        h +
        'z"/><path stroke="#f4ba6c" d="M' +
        (x + 2) +
        ' ' +
        (185 - h) +
        'h3"/>'
      )
    })
    const crane = (x: number, y: number, scale: number) =>
      '<g transform="translate(' +
      x +
      ' ' +
      y +
      ') scale(' +
      scale +
      ')" stroke="#132e3c" stroke-width="2" fill="none">' +
      '<path d="M-9 0L-6 -40L-34 -40V-43H41L3 -53L-33 -43M7 0L5 -40L-5 -53H4L-6 -43L8 -19H-8L6 -39M0 -50L18 -43M34 -41V-20M30 -41V-20M32 -17V-12" stroke-width="1.6"/><path d="M6 -42L-7 -8M-5 -41L6 -8M28 -19H36M-9 -4H7"/><path fill="#142f3b" d="M-34 -41H42M-7 -30V-42H7V-32ZM-34 -45H-23V-38H-34Z"/><path d="M-3 -53H1" stroke="#ffe0a0"/></g>'
    const glints = marks(
      46,
      (i) =>
        '<path d="M' +
        Math.floor((i * 37) % 256) +
        ' ' +
        (184 + ((i * 17) % 58)) +
        'h' +
        (4 + ((i * 11) % 31)) +
        '" stroke="' +
        ['#e99c64', '#83aca0', '#486c77', '#e87045'][i % 4] +
        '" stroke-width="' +
        (1 + (i % 2)) +
        '"/>'
    )
    return svg(
      260,
      260,
      '<defs><linearGradient id="cd-dusk" x2="0" y2="1"><stop stop-color="#102b40"/><stop offset=".29" stop-color="#346068"/><stop offset=".52" stop-color="#e8a16d"/><stop offset=".7" stop-color="#ff6d41"/></linearGradient></defs>' +
        '<path fill="url(#cd-dusk)" d="M0 0H260V260H0Z"/><circle cx="190" cy="131" r="32" fill="#ffdf98"/>' +
        '<path d="M0 89H76M44 95H145M160 80H260M100 102H139M217 101H260" stroke="#95b4a4" stroke-opacity=".5" stroke-width="1.5"/>' +
        '<path fill="#5a7270" d="M0 152L31 141L57 155L78 148L118 167L131 162L170 171L201 158L236 145L260 143V187H0Z"/>' +
        blocks +
        '<path d="M0 179H260V260H0Z" fill="#193e4f"/><path d="M165 180H218L207 183H190V186H211L198 188H173V185H154Z" fill="#ec945d"/>' +
        glints +
        '<path d="M0 161H33V167H66V170H91V173H124V183H0Z" fill="#122d3c"/>' +
        crane(40, 170, 1.35) +
        crane(93, 175, 0.82) +
        crane(237, 172, 0.59) +
        '<path fill="#102737" d="M132 193H195L186 200H139ZM145 193V187H156V181H164V185H170V192ZM159 182V174H160V181Z"/>' +
        '<path d="M158 184H162M146 189H152M22 165H28M62 172H69M115 177H119M237 174H255M183 198H188" stroke="#fbb65e" stroke-width="2"/>' +
        '<path fill="#12293a" d="M0 207L260 247V260H0Z"/><path d="M-20 194L275 243M-10 206L280 253M10 197V218M42 203V225M79 210V234M120 217V238M163 224V244M216 233V250" stroke="#102535" stroke-width="3"/>' +
        '<path d="M0 207L260 251" stroke="#ad8668" stroke-width="1.3"/>' +
        '<path d="M89 228V207H94V189H98V181H105V189H109L113 205H110V218H108V231H103V217H100V231Z" fill="#0a1c26"/><path d="M94 190H106L111 205H93Z" fill="#ffa540"/><path d="M95 191H104L107 194H94Z" fill="#ec5524"/>' +
        '<path d="M133 113l7 4 5 -6M145 94l6 2 5 -5" stroke="#ffdda5" stroke-width="1.5"/>'
    )
  }
  const port = panorama()
  const sleeve =
    '<div class="cd-art" aria-hidden="true"><div class="cd-record"><i></i></div><div class="cd-sleeve">' +
    port +
    '<span>上南泽</span><small>城 市 原 声　2030</small></div></div>'
  const kbd = (key: string, label: string) => '<span><kbd>' + key + '</kbd>' + label + '</span>'
  function library(list: readonly Track[], I: Ui['I']) {
    const byFamily = new Map<string, Track[]>()
    for (const track of list) {
      const name = track.family || '原声'
      const family = byFamily.get(name)
      if (family) family.push(track)
      else byFamily.set(name, [track])
    }
    return (
      '<details class="cd-discography"><summary>' +
      I('list') +
      '<span>完整曲目</span>' +
      side(byFamily.size + ' 辑') +
      I('down') +
      '</summary>' +
      Array.from(
        byFamily,
        ([name, items]) =>
          '<details class="cd-family" name="cd-family"><summary><strong>' +
          htmlText(name) +
          '</strong>' +
          side(items.length + ' 首') +
          '<time>' +
          duration(total(items)) +
          '</time>' +
          I('down') +
          '</summary><ol>' +
          items
            .map(
              (t) =>
                '<li><details class="cd-track"><summary><span>' +
                pad(t.id) +
                '</span><b>' +
                htmlText(t.title) +
                '</b><time>' +
                duration(t.duration) +
                '</time>' +
                I('down') +
                '</summary><p>' +
                htmlText(t.liner) +
                '</p></details></li>'
            )
            .join('') +
          '</ol></details>'
      ).join('') +
      '</details>'
    )
  }
  function credits({ I }: Pick<Ui, 'I'>) {
    const list = services.Tracks || []
    const tot = total(list)
    const entry = (role: string, name: string) => '<dt>' + role + '</dt><dd>' + name + '</dd>'
    return (
      '<article class="cd-liner"><div class="cd-edition"><b>上南泽市</b>' +
      plate +
      '<time>2030.11.12 — 2031.02.19</time></div>' +
      sleeve +
      '<div class="cd-album"><h3>上南泽<span>城市原声</span></h3><b>' +
      list.length +
      ' 首<time>' +
      duration(tot, true) +
      '</time></b></div>' +
      '<p class="cd-winter"><span>享平交回了工牌，</span><span>车钥匙还在手心。</span></p>' +
      library(list, I) +
      '<dl class="cd-imprint">' +
      entry('故事原案', '《空车》') +
      entry('场景美术', 'OpenAI 图像生成') +
      entry('问津形象', '大白龙、大小姐 · ZipZipPipe<br>美术改绘 · CC BY-NC-SA 4.0') +
      entry('器乐原声', 'Sound 生成，逐曲整音') +
      entry(
        '随附字体',
        '<span>缝合像素</span><span>八丁饰尾体</span><span>站酷庆科黄油体</span><span>Noto Sans SC</span><span>Noto Serif SC</span><span>IBM Plex Mono</span>'
      ) +
      '</dl>' +
      '<details class="cd-shortcuts"><summary>' +
      I('gear') +
      '操作与按键' +
      I('down') +
      '</summary><div>' +
      [
        ['Tab', '移焦'],
        ['回车', '确认'],
        ['Esc', '返回'],
        ['P', '手机'],
        ['C', '货厢'],
        ['R', '电台'],
        ['M', '街区目录'],
      ]
        .map(([key, label]) => kbd(key, label))
        .join('') +
      '</div><p>也可直接点按。每次行动后自动存档。</p></details>' +
      '<footer><span>项目源码 MPL-2.0</span><span>音乐与场景单独登记</span></footer></article>'
    )
  }
  if (typeof document !== 'undefined')
    document.addEventListener('input', (e) => {
      const input = e.target
      if (!(input instanceof HTMLInputElement) || input.id !== 'volume') return
      const panel = input.closest<HTMLElement>('.cd-receiver')
      if (!panel) return
      panel.style.setProperty('--cd-volume', input.value + '%')
      input.setAttribute('aria-valuetext', input.value + '%')
      element(panel, 'output').textContent = input.value
      element(panel, '.cd-read small').textContent = led(input.valueAsNumber, panel.dataset.on === 'true')
    })
  return Object.freeze({ settings, credits })
}
