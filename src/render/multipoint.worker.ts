import { renderDrawing, type Drawing } from './multipoint'

self.onmessage = ({ data }: MessageEvent<{ id: number, drawing: Drawing }>) => {
  self.postMessage({ id: data.id, graphic: renderDrawing(data.drawing) })
}
