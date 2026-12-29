import { Shelf, type Catalog } from './shelf'
import { Weather, type Reading } from './weather'
import { Vitals, type VitalsModel } from './vitals'
import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/web'

type Floor = {
  id: number
  level: string
  name: string
  selected: boolean
  focused: boolean
  detail: string
  unavailable: boolean
  route: string
  kind: string
}
type Tower = { name: string; art?: string; floors: Floor[]; at: string; note: string }
type Dialog = {
  header: string
  body: string
  title: string
  tail: string
  type: string
  locked: boolean
  tower?: Tower
  weather?: { current: Reading; points: Reading[]; tier: number; zone: string }
  vitals?: VitalsModel
  catalog?: Catalog
}
type Stage = Pick<Dialog, 'header' | 'body' | 'title' | 'type' | 'locked'>
type Layer = { dialog?: Dialog; stage?: Stage; prompt: string }
function mount(id: string) {
  const element = document.getElementById(id)
  if (!element) throw new Error('Missing surface ' + id)
  return element
}
function Section(props: { model: Tower }) {
  return (
    <div class="sectionView">
      <div class="housekey">
        <span>{props.model.name}</span>
        <time>{props.model.at}</time>
      </div>
      {props.model.art && <div class="ta-picture" innerHTML={props.model.art} />}
      <div class="floors">
        {props.model.floors.map((f) => (
          <button
            class={
              'floorline ' +
              f.kind +
              (f.selected ? ' selected' : f.focused ? ' focused' : '') +
              (f.unavailable ? ' shut' : '')
            }
            data-go={f.route}
            aria-pressed={f.selected ? 'true' : 'false'}
          >
            <i>{f.level}</i>
            <span class="windows" aria-hidden="true">
              {Array.from({ length: 6 }, () => (
                <i />
              ))}
            </span>
            <span class="floorname">
              <b>{f.name}</b>
              <small>{f.detail}</small>
            </span>
            <strong>{f.selected ? '在此' : '›'}</strong>
          </button>
        ))}
      </div>
      <p>{props.model.note}</p>
    </div>
  )
}
function Playfield(props: { item: Stage }) {
  const item = props.item
  return (
    <section class={'sheet stage ' + item.type} aria-label={item.title} inert={item.locked}>
      <div class="fragment" innerHTML={item.header} />
      <div class="scroll">
        <div class="fragment" innerHTML={item.body} />
      </div>
    </section>
  )
}
function Panel(props: { item: Dialog }) {
  const item = props.item
  return (
    <>
      <div class="veil" data-go="back" />
      <section class={'sheet ' + item.type} role="dialog" aria-label={item.title} inert={item.locked}>
        <div class="fragment" innerHTML={item.header} />
        <div class="scroll">
          {item.weather && <Weather model={item.weather} />}
          {item.catalog && <Shelf model={item.catalog} />}
          {item.vitals && <Vitals model={item.vitals} />}
          {item.tower && <Section model={item.tower} />}
          <div class="fragment" innerHTML={item.body} />
        </div>
        <div class="fragment" innerHTML={item.tail} />
      </section>
    </>
  )
}
const [scene, setScene] = createSignal('')
const [layer, setLayer] = createSignal<Layer>({ prompt: '' })
render(() => <div class="fragment" innerHTML={scene()} />, mount('scene'))
render(
  () => (
    <>
      {() => {
        const { stage, dialog } = layer()
        if (stage) return <Playfield item={stage} />
        return dialog ? <Panel item={dialog} /> : null
      }}
      <div class="fragment" innerHTML={layer().prompt} />
    </>
  ),
  mount('panels')
)
Object.assign(globalThis, {
  Shell: {
    scene(html: string) {
      setScene(html)
      flush()
    },
    panel(next: Layer) {
      setLayer(next)
      flush()
    },
  },
})
