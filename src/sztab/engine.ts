import type { Graphic } from '../render/multipoint'
import type { Render } from './state/storage'

// One render at a time, including sequential project restoration.
export function createEngine() {
  let worker: Worker | undefined
  function close() {
    worker?.terminate()
    worker = undefined
  }
  const render: Render = drawing => new Promise((resolve, reject) => {
    worker ??= new Worker(new URL('../render/multipoint.worker.ts', import.meta.url), { type: 'module' })
    worker.onerror = () => { close(); reject(new Error('Worker')) }
    worker.onmessage = ({ data }: MessageEvent<{ graphic: Graphic | null }>) =>
      data.graphic ? resolve(data.graphic) : reject(new Error('Geometry'))
    worker.postMessage({ id: 1, drawing })
  })
  return { render, close }
}
