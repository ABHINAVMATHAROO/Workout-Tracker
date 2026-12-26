import workerUrl from 'tesseract.js/dist/worker.min.js?url'
import coreUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'

/** Text this tall is hard to read at phone resolution, so small images are enlarged. */
const MIN_WIDTH = 1400
const MAX_PIXELS = 12_000_000

const TILE = 12

/**
 * Rewrites the image as dark text on white, whatever the chat theme or bubble colour.
 * Each tile's background is the most common shade around it; the further a pixel is from
 * that shade, the darker it becomes. Without this, OCR skips text inside coloured bubbles.
 */
const flattenBackground = ({ data, width, height }: ImageData) => {
  const gray = new Uint8Array(width * height)
  for (let index = 0; index < gray.length; index += 1) {
    const offset = index * 4
    gray[index] = 0.299 * data[offset] + 0.587 * data[offset + 1] + 0.114 * data[offset + 2]
  }

  const counts = new Uint16Array(32)
  const sums = new Uint32Array(32)
  for (let tileY = 0; tileY < height; tileY += TILE) {
    for (let tileX = 0; tileX < width; tileX += TILE) {
      counts.fill(0)
      sums.fill(0)
      const endY = Math.min(height, tileY + TILE * 3)
      const endX = Math.min(width, tileX + TILE * 3)
      for (let y = Math.max(0, tileY - TILE * 2); y < endY; y += 2) {
        for (let x = Math.max(0, tileX - TILE * 2); x < endX; x += 2) {
          const value = gray[y * width + x]
          counts[value >> 3] += 1
          sums[value >> 3] += value
        }
      }
      let common = 0
      for (let bin = 1; bin < counts.length; bin += 1) {
        if (counts[bin] > counts[common]) common = bin
      }
      const background = sums[common] / counts[common]

      for (let y = tileY; y < Math.min(height, tileY + TILE); y += 1) {
        for (let x = tileX; x < Math.min(width, tileX + TILE); x += 1) {
          const index = y * width + x
          const value = 255 - Math.min(255, Math.abs(gray[index] - background) * 1.4)
          data.fill(value, index * 4, index * 4 + 3)
        }
      }
    }
  }
}

const prepareImage = async (file: File) => {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(
    Math.max(1, Math.min(3, MIN_WIDTH / bitmap.width)),
    Math.sqrt(MAX_PIXELS / (bitmap.width * bitmap.height))
  )
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not available')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const image = context.getImageData(0, 0, canvas.width, canvas.height)
  flattenBackground(image)
  context.putImageData(image, 0, 0)
  return canvas
}

/** Runs OCR in the browser. The screenshot never leaves the device. */
export const readScreenshot = async (file: File, onProgress: (percent: number) => void) => {
  const canvas = await prepareImage(file)
  const { createWorker, OEM } = await import('tesseract.js')
  const toAbsolute = (url: string) => new URL(url, window.location.href).href
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: toAbsolute(workerUrl),
    corePath: toAbsolute(coreUrl),
    langPath: toAbsolute(`${import.meta.env.BASE_URL}ocr`),
    logger: ({ status, progress }) => {
      if (status === 'recognizing text') onProgress(Math.round(progress * 100))
    },
  })
  try {
    const { data } = await worker.recognize(canvas)
    return data.text
  } finally {
    void worker.terminate()
  }
}
