import { afterEach, expect, it, vi } from 'vitest'
import { copyPng } from './clipboard'
import { rasterize } from './exportSymbol'

vi.mock('./exportSymbol', () => ({ rasterize: vi.fn() }))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

function setup() {
  const write = vi.fn()
  vi.stubGlobal('navigator', { clipboard: { write } })
  vi.stubGlobal('ClipboardItem', class {
    constructor(public data: Record<string, Promise<Blob>>) {}
  })
  return write
}

it('writes the current image before awaiting rasterization', async () => {
  const write = setup()
  const blob = new Blob([], { type: 'image/png' })
  vi.mocked(rasterize).mockResolvedValue(blob)
  const result = copyPng('<svg/>')
  expect(write).toHaveBeenCalledOnce()
  expect(rasterize).toHaveBeenCalledWith('<svg/>')
  await expect(write.mock.calls[0][0][0].data['image/png']).resolves.toBe(blob)
  await result
})

it('propagates denied writes', async () => {
  const write = setup()
  vi.mocked(rasterize).mockResolvedValue(new Blob())
  write.mockRejectedValue(new Error('denied'))
  await expect(copyPng('')).rejects.toThrow('denied')
})

it('skips rendering when image writes are unavailable', async () => {
  vi.stubGlobal('navigator', {})
  await expect(copyPng('')).rejects.toThrow()
  expect(rasterize).not.toHaveBeenCalled()
})
