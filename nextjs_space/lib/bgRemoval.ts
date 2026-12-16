// Usuwanie jednolitego tła z logo (w przeglądarce, na <canvas>).
//
// Algorytm:
//  1. Próbkujemy piksele w czterech rogach obrazu (małe okna, uśrednione).
//  2. Jeśli co najmniej 3 rogi mają zbliżony kolor — to jest kolor tła.
//  3. Piksele w odległości kolorystycznej < próg stają się przezroczyste;
//     piksele w strefie przejściowej dostają częściową alfę (wygładzenie krawędzi).
//  4. Dodatkowo lekko „wtapiamy” krawędzie (feathering) przez rozmycie kanału alfa.
//
// Wszystko dzieje się lokalnie — plik klienta nie opuszcza przeglądarki na tym etapie.

export interface BgRemovalResult {
  canvas: HTMLCanvasElement
  /** Czy wykryto jednolite tło i je usunięto. */
  removed: boolean
  /** Wykryty kolor tła (jeśli był). */
  background: { r: number; g: number; b: number } | null
}

export interface LogoAnalysis {
  width: number
  height: number
  /** Średnia luminancja (0–255) nieprzezroczystych pikseli. */
  averageLuminance: number
  /** Udział nieprzezroczystych pikseli (0–1). */
  coverage: number
}

type RGB = { r: number; g: number; b: number }

const CORNER_WINDOW = 6 // rozmiar okna próbkowania w rogu (px)
const CORNER_AGREEMENT_THRESHOLD = 40 // maks. odległość, by rogi uznać za „ten sam kolor”
const REMOVE_THRESHOLD = 38 // odległość, poniżej której piksel jest tłem
const FEATHER_RANGE = 28 // szerokość strefy przejściowej (częściowa alfa)

function colorDistance(a: RGB, b: RGB): number {
  const dr = a.r - b.r
  const dg = a.g - b.g
  const db = a.b - b.b
  return Math.sqrt(dr * dr + dg * dg + db * db)
}

function sampleCorner(data: Uint8ClampedArray, width: number, height: number, x0: number, y0: number): RGB | null {
  let r = 0
  let g = 0
  let b = 0
  let n = 0
  for (let y = y0; y < Math.min(height, y0 + CORNER_WINDOW); y++) {
    for (let x = x0; x < Math.min(width, x0 + CORNER_WINDOW); x++) {
      const i = (y * width + x) * 4
      // Piksele już przezroczyste (PNG z alfą) pomijamy — nie są „tłem do usunięcia”.
      if (data[i + 3] < 200) continue
      r += data[i]
      g += data[i + 1]
      b += data[i + 2]
      n++
    }
  }
  if (n === 0) return null
  return { r: r / n, g: g / n, b: b / n }
}

/** Wykrywa kolor tła na podstawie rogów obrazu; null, gdy tło nie jest jednolite. */
export function detectBackgroundColor(imageData: ImageData): RGB | null {
  const { data, width, height } = imageData
  const w = Math.max(0, width - CORNER_WINDOW)
  const h = Math.max(0, height - CORNER_WINDOW)
  const corners = [
    sampleCorner(data, width, height, 0, 0),
    sampleCorner(data, width, height, w, 0),
    sampleCorner(data, width, height, 0, h),
    sampleCorner(data, width, height, w, h),
  ].filter((c): c is RGB => c !== null)

  if (corners.length < 3) return null

  // Szukamy koloru, z którym zgadzają się co najmniej 3 rogi.
  for (const candidate of corners) {
    const agreeing = corners.filter((c) => colorDistance(c, candidate) <= CORNER_AGREEMENT_THRESHOLD)
    if (agreeing.length >= 3) {
      const n = agreeing.length
      return {
        r: Math.round(agreeing.reduce((s, c) => s + c.r, 0) / n),
        g: Math.round(agreeing.reduce((s, c) => s + c.g, 0) / n),
        b: Math.round(agreeing.reduce((s, c) => s + c.b, 0) / n),
      }
    }
  }
  return null
}

/** Rozmycie 3×3 kanału alfa — delikatne wtopienie krawędzi. */
function featherAlpha(imageData: ImageData): void {
  const { data, width, height } = imageData
  const src = new Uint8ClampedArray(data.length)
  src.set(data)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = (y * width + x) * 4 + 3
      // Pełne piksele w środku logo zostawiamy — wygładzamy tylko okolice krawędzi.
      if (src[i] === 255) {
        let allOpaque = true
        for (let dy = -1; dy <= 1 && allOpaque; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (src[((y + dy) * width + (x + dx)) * 4 + 3] !== 255) {
              allOpaque = false
              break
            }
          }
        }
        if (allOpaque) continue
      }
      let sum = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          sum += src[((y + dy) * width + (x + dx)) * 4 + 3]
        }
      }
      data[i] = Math.round(sum / 9)
    }
  }
}

function drawToCanvas(image: HTMLImageElement | ImageBitmap, maxSize: number): HTMLCanvasElement {
  const srcW = image.width
  const srcH = image.height
  const scale = Math.min(1, maxSize / Math.max(srcW, srcH))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(srcW * scale))
  canvas.height = Math.max(1, Math.round(srcH * scale))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Brak kontekstu 2D')
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas
}

/**
 * Usuwa jednolite tło z obrazu. Zwraca nowy canvas (oryginał nietknięty).
 * `maxSize` ogranicza rozmiar roboczy (dla wydajności na telefonach).
 */
export function removeBackground(
  image: HTMLImageElement | ImageBitmap,
  maxSize = 1600
): BgRemovalResult {
  const canvas = drawToCanvas(image, maxSize)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Brak kontekstu 2D')
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const bg = detectBackgroundColor(imageData)
  if (!bg) {
    return { canvas, removed: false, background: null }
  }

  const { data } = imageData
  const px: RGB = { r: 0, g: 0, b: 0 }
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue
    px.r = data[i]
    px.g = data[i + 1]
    px.b = data[i + 2]
    const d = colorDistance(px, bg)
    if (d <= REMOVE_THRESHOLD) {
      data[i + 3] = 0
    } else if (d <= REMOVE_THRESHOLD + FEATHER_RANGE) {
      const t = (d - REMOVE_THRESHOLD) / FEATHER_RANGE // 0..1
      data[i + 3] = Math.round(data[i + 3] * t)
    }
  }
  featherAlpha(imageData)
  ctx.putImageData(imageData, 0, 0)
  return { canvas, removed: true, background: bg }
}

/** Kopiuje obraz na canvas bez zmian (wariant „tło zostaw”). */
export function imageToCanvas(image: HTMLImageElement | ImageBitmap, maxSize = 1600): HTMLCanvasElement {
  return drawToCanvas(image, maxSize)
}

/** Luminancja (0–255) koloru hex, np. "#FFF8DC". */
export function hexLuminance(hex: string): number {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!m) return 255
  const r = parseInt(m[1], 16)
  const g = parseInt(m[2], 16)
  const b = parseInt(m[3], 16)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Analiza logo pod kątem ostrzeżeń (rozdzielczość, kontrast). */
export function analyzeLogo(canvas: HTMLCanvasElement, originalWidth: number, originalHeight: number): LogoAnalysis {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) {
    return { width: originalWidth, height: originalHeight, averageLuminance: 128, coverage: 1 }
  }
  // Próbkujemy co 4. piksel — wystarczy do oszacowania.
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  let lum = 0
  let weight = 0
  let opaque = 0
  const total = width * height
  const step = 4 * 4
  for (let i = 0; i < data.length; i += step) {
    const a = data[i + 3] / 255
    if (a < 0.1) continue
    opaque++
    lum += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) * a
    weight += a
  }
  const sampled = Math.max(1, Math.floor(total / 4))
  return {
    width: originalWidth,
    height: originalHeight,
    averageLuminance: weight > 0 ? lum / weight : 128,
    coverage: opaque / sampled,
  }
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Nie udało się wczytać obrazu.'))
    }
    img.src = url
  })
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png', quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Nie udało się wygenerować obrazu.'))),
      type,
      quality
    )
  })
}
