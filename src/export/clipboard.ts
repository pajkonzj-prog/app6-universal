import { rasterize } from './exportSymbol'

export async function copyPng(svg: string) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    throw new Error('Image clipboard unavailable')
  }
  // Start the write within the click gesture, even when image decoding takes time.
  const png = rasterize(svg)
  void png.catch(() => {}) // The browser may reject the write without consuming the promise.
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
}
