import { gripAt, visibleGrip, type Camera } from './angles'
import { clothEnds, type CoachModel } from './coach-model'
import type { ContactPoint } from './coachwork'
import type { Truck } from './vehicle'

export function alignBerth(host: HTMLElement, truck: Truck, camera: Camera, geometry: CoachModel) {
  const scene = host.parentElement
  if (!scene) return
  const hearts = Array.from(scene.querySelectorAll<HTMLElement>('.cp-hit'))
  if (!hearts.length) return
  for (const button of hearts) button.removeAttribute('data-anchored')
  const avoid = [
    ...hearts,
    ...scene.querySelectorAll<HTMLElement>(
      '.cp-station,.cp-rail,.cp-thermo,.cp-message,.cp-lamp,.cp-switch,.cp-ear,.cp-cup'
    ),
  ]
  const { width, height } = host.getBoundingClientRect()
  const place = (part: string, at?: ContactPoint) => {
    const button = hearts.find((b) => b.classList.contains('cp-' + part))
    if (!at || !button) return
    const x = width * at.x
    const y = height * at.y
    const half = button.offsetWidth / 2
    if (x < half + 4 || x > width - half - 4 || y < 32 || y > height - 44) return
    button.style.setProperty('--unit-x', x + 'px')
    button.style.setProperty('--unit-y', y + 'px')
    button.dataset.anchored = ''
    const box = button.getBoundingClientRect()
    for (const other of avoid) {
      if (button === other) continue
      const rect = other.getBoundingClientRect()
      if (rect.left < box.right && rect.right > box.left && rect.bottom > box.top && rect.top < box.bottom) {
        button.removeAttribute('data-anchored')
        return
      }
    }
  }
  const { solids } = geometry
  const handle = (type: 'mat' | 'heater', legacy: string) => {
    const item = truck.fitout?.items.find((o) => o.t === type)
    return item ? 'obj' + item.id : legacy
  }
  const bed = handle('mat', 'bed')
  const ends = clothEnds(geometry)
  if (ends) {
    place('front', gripAt(camera, solids, bed, ends.front))
    place('rear', gripAt(camera, solids, bed, ends.rear))
    place('bed', gripAt(camera, solids, bed, ends.middle))
  } else place('bed', visibleGrip(camera, solids, bed))
  place('heater', visibleGrip(camera, solids, handle('heater', 'heater')))
  place('hook', visibleGrip(camera, solids, 'curtain'))
}
