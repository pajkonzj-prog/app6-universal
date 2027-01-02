import { useRef, useState } from 'react'
import type en from '../../locales/en/ui.json'
import { drawingSvg, readSketch, serializeSketch, type Sketch } from '../export/drawingFiles'
import { downloadBlob, downloadSymbol } from '../export/exportSymbol'
import type { Graphic } from '../render/multipoint'

type Props = {
  labels: typeof en.drawing
  sketch: Sketch
  graphic?: Graphic | null
  restore: (value: Sketch) => void
}

const button = 'rounded-lg border border-teal-700 px-3 py-2 text-sm font-semibold text-teal-900 disabled:opacity-40'

export function SketchFiles({ labels: t, sketch, graphic, restore }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)
  const [pending, setPending] = useState<Sketch | null>(null)
  const [error, setError] = useState<'importError' | 'downloadError'>()

  const [encoding, setEncoding] = useState(false)

  async function save(kind: 'svg' | 'png' | 'json') {
    setError(undefined)
    try {
      if (kind === 'json') {
        const blob = new Blob([serializeSketch(sketch)], { type: 'application/json' })
        downloadBlob(blob, 'app6-sketch.json')
      } else if (graphic) {
        if (kind === 'png') setEncoding(true)
        const svg = drawingSvg(graphic, sketch[sketch.active].code)
        await downloadSymbol({ svg, filename: graphic.sidc }, kind)
      }
    } catch {
      setError('downloadError')
    } finally {
      if (kind === 'png') setEncoding(false)
    }
  }

  return <div className="mt-3 flex flex-wrap gap-2">
    <button className={button} type="button" onClick={() => save('json')}>{t.save}</button>
    <input type="file" hidden ref={input} accept=".json,application/json" onChange={async event => {
      const file = event.target.files?.[0]
      event.target.value = ''
      if (!file) return
      setError(undefined)
      setPending(null)
      setReading(true)
      const loaded = await readSketch(file)
      setReading(false)
      if (!loaded) setError('importError')
      else setPending(loaded)
    }} />
    <button className={button} type="button" disabled={reading} onClick={() => input.current?.click()}>
      {t.open}
    </button>
    <button className={button} type="button" disabled={!graphic} onClick={() => save('svg')}>
      {t.export}
    </button>
    <button className={button} type="button" disabled={!graphic || encoding} aria-busy={encoding}
      onClick={() => save('png')}>{t.png}</button>
    {pending && <div className="w-full rounded-lg bg-slate-100 p-3">
      <p className="mb-2" role="status">{t.replace} {t.line} ({pending.line.points.length})
        {' · '}{t.area} ({pending.area.points.length})</p>
      <button type="button" className={button} onClick={() => {
        restore(pending)
        setPending(null)
      }}>{t.load}</button>
      <button type="button" className="ml-3 p-2" onClick={() => setPending(null)}>{t.cancel}</button>
    </div>}
    {error && <p className="w-full text-red-800" role="alert">{t[error]}</p>}
  </div>
}
