export type Track = {
  id: number
  title: string
  duration: number
  src: string
  station: number
  family: string
  liner: string
  spectrum: string
  parts?: readonly { title: string; start: number }[]
}
