import { Icon } from './icons.ts'
export const cash = (n: number) =>
  '¥' + (n / 100).toLocaleString('zh-CN', { minimumFractionDigits: n % 100 ? 2 : 0, maximumFractionDigits: 2 })
export const fee = (n: number) => '¥' + n
export const act = (id: string, str: string, cls = '', attr = '') =>
  '<button data-go="' + id + '" class="' + cls + '" ' + attr + '>' + str + '</button>'
export const icon = (id: string, i: string, label: string) =>
  act(id, Icon(i), 'icon-btn', 'aria-label="' + label + '" title="' + label + '"')
export const row = (id: string, title: string, detail = '', val = '', ico = '', cls = '') =>
  act(
    id,
    (ico ? Icon(ico) : '') +
      '<span><b>' +
      title +
      '</b>' +
      (detail ? '<small>' + detail + '</small>' : '') +
      '</span>' +
      (val ? '<strong>' + val + '</strong>' : Icon('arrow')),
    'row ' + cls
  )
export const tag = (t: string) => '<span class="tag">' + t + '</span>'
export const line = (a: string, b: string | number = '') =>
  '<div class="line"><span>' + a + '</span><b>' + b + '</b></div>'
export const note = (t: string) => '<p class="note">' + t + '</p>'
export const label = (t: string) => '<h3>' + t + '</h3>'
export const primary = (id: string, t: string) => act(id, t, 'primary')
export const money = (n: number) => (n === 0 ? '' : n > 0 ? '+' : '−') + cash(Math.abs(n))
export const timeLeft = (m: number) =>
  m >= 60 ? Math.floor(m / 60) + ' 小时' + (m % 60 ? ' ' + (m % 60) + ' 分' : '') : m + ' 分钟'
