import { clockFace, switchBank, vanMark, miniature } from './cabin-instruments.ts'
import type { Order, Survey } from './vehicle'
import type { Move } from './handling'

export type Item = { key: Move; name: string; action: string }
type Bay = {
  survey: Survey
  place: string
  time: string
  model: string
  mark: string
  back: boolean
  details: string
  order: Order | null
  moves: readonly Item[]
}

export function vehicleSlot(survey: Survey, interactive = false) {
  const mode = interactive
    ? ' role="group" tabindex="0" aria-label="转动车厢，方向键转动，加减号缩放，Home 还原"'
    : ' role="img" aria-label="货厢布置"'
  return `<div class="van-stage" data-vehicle${mode} aria-description="${survey.description}">
    <span class="van-status" role="status">正在打开车厢</span>
    <span class="van-description">${survey.description}</span>
  </div>`
}

function ticket({ order, survey, model, mark, details, place }: Bay) {
  const title = order?.name ?? '行车簿'
  const stamp = order ? (order.loaded ? '已装车' : '待装货') : '随车'
  const tags = survey.freight.map(({ tag, number }) => `<span>${tag} ${number}</span>`).join('')
  return `<button type="button" class="cg-journal" data-open="book" aria-expanded="false" aria-label="翻开行车簿">
    <span class="cg-leaf">${vanMark}<b>行车簿</b><span>上南泽</span></span><em>${stamp}</em>
  </button>
  <section class="cg-paper" data-panel="book" aria-label="行车簿" hidden>
    <button type="button" class="cg-dismiss" data-dismiss aria-label="合上行车簿">合上</button>
    <div class="cg-page"><small>${mark}　／　${place}</small>
    <h3>${order ? '出车单' : '行车簿'}</h3>
    <div class="cg-ticket">
      ${order ? `<b>${title}　${order.count} 笼　${stamp}</b><p>送至　${order.destination}</p>` : ''}
      <p>${model}　  ${survey.dimensions}</p>
      ${survey.layout.rack ? '<p>电源尾架　40 × 40 cm</p>' : ''}
      <div class="cg-tags">${tags}</div>
    </div>
    <div class="cg-details">${details}</div></div>
  </section>`
}

export function moveButton(m: Item) {
  return `<button type="button" class="lb-move" data-go="move:${m.key}">${miniature(m.key)}<span>${m.name}</span><b>${m.action}</b></button>`
}
export function cargoBay(b: Bay) {
  return `<div class="cg-bay">
    ${vehicleSlot(b.survey, true)}
    <header class="cg-corners">
      <div class="cg-meter">
        <div class="cg-clock">${clockFace(b.time)}</div>
        <div class="cg-station">${b.place}</div>
      </div>
      <div class="cg-exit">
        ${b.back ? '<button type="button" data-go="back" aria-label="返回">↶</button>' : ''}
        <button type="button" data-go="close" aria-label="关闭"><svg viewBox="0 0 26 23" aria-hidden="true" stroke="currentColor" stroke-width="2.2" fill="none"><path d="M15 11H2m6-6-6 6 6 6M12 3h11v17H12"/></svg>下车</button>
      </div>
    </header>
    <button type="button" class="cg-bag" data-open="tools" aria-label="打开工具袋" aria-expanded="false"><span>工具袋</span></button>
    ${switchBank()}
    ${ticket(b)}
    <section class="cg-pouch" data-panel="tools" aria-label="工具袋" hidden>
      <div class="cg-seam"><h3>工具袋</h3><button type="button" class="cg-dismiss" data-dismiss aria-label="收起工具袋">收起</button></div>
      <div class="cg-pockets">
        <div class="cg-moves">${b.moves.map(moveButton).join('')}</div>
        <div class="cg-parts"></div>
        <div class="cg-fixed" hidden></div>
      </div>
      <div class="cg-pocket-tabs"></div>
    </section>
    <span class="cg-match" aria-hidden="true" hidden></span>
    <div class="cg-work" hidden></div>
    <div class="cg-pick" role="group" hidden></div>
  </div>`
}
