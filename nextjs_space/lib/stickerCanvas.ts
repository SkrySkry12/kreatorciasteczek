// Składanie naklejki (tło + logo) na <canvas> oraz render podglądu 2D piernika.
// Współdzielone przez: teksturę 3D, podgląd 2D (fallback) i generowanie PNG do zamówienia.

import {
  COOKIE_COLOR,
  LOGO_FIT_RATIO,
  LOGO_SCALE_MAX,
  LOGO_SCALE_MIN,
  SHAPE_VIEWBOX,
  SNAP_RADIUS,
  STICKER_SCALE,
  type CookieShape,
  type LogoPlacement,
} from '@/lib/shapes'

export type LogoSource = HTMLCanvasElement | HTMLImageElement | ImageBitmap

/** Rozmiar logo (w jednostkach naklejki, 1 = bok naklejki) dla danej skali i proporcji. */
export function logoExtent(scale: number, logoAspect: number): { w: number; h: number } {
  const fit = LOGO_FIT_RATIO * scale
  if (logoAspect >= 1) return { w: fit, h: fit / logoAspect }
  return { w: fit * logoAspect, h: fit }
}

/**
 * Ogranicza położenie logo tak, by mieściło się w obrysie (bounding box)
 * naklejki, oraz przyciąga do środka, gdy jest blisko.
 */
export function clampPlacement(p: LogoPlacement, logoAspect: number): LogoPlacement {
  const scale = Math.min(LOGO_SCALE_MAX, Math.max(LOGO_SCALE_MIN, p.scale))
  const { w, h } = logoExtent(scale, logoAspect)
  const maxX = Math.max(0, 0.5 - w / 2)
  const maxY = Math.max(0, 0.5 - h / 2)
  let offsetX = Math.min(maxX, Math.max(-maxX, p.offsetX))
  let offsetY = Math.min(maxY, Math.max(-maxY, p.offsetY))
  if (Math.hypot(offsetX, offsetY) < SNAP_RADIUS) {
    offsetX = 0
    offsetY = 0
  }
  return { scale, offsetX, offsetY }
}

function shapePath2D(shape: CookieShape): Path2D {
  return new Path2D(shape.svgPath)
}

/**
 * Rysuje naklejkę o boku `size` px: tło w kolorze `bgColor` przycięte do kształtu
 * oraz logo zgodnie z `placement`. Zwraca canvas (kwadrat size×size).
 */
export function composeSticker(
  shape: CookieShape,
  bgColor: string,
  logo: LogoSource | null,
  placement: LogoPlacement,
  size = 1024
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  const k = size / SHAPE_VIEWBOX
  ctx.save()
  ctx.scale(k, k)
  ctx.clip(shapePath2D(shape))
  ctx.fillStyle = bgColor
  ctx.fillRect(0, 0, SHAPE_VIEWBOX, SHAPE_VIEWBOX)
  ctx.restore()

  if (logo) {
    const aspect = logo.width / Math.max(1, logo.height)
    const p = clampPlacement(placement, aspect)
    const { w, h } = logoExtent(p.scale, aspect)
    const pw = w * size
    const ph = h * size
    const cx = size / 2 + p.offsetX * size
    const cy = size / 2 + p.offsetY * size
    ctx.save()
    ctx.scale(k, k)
    ctx.clip(shapePath2D(shape))
    ctx.scale(1 / k, 1 / k)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(logo, cx - pw / 2, cy - ph / 2, pw, ph)
    ctx.restore()
  }
  return canvas
}

/**
 * Render podglądu 2D całego piernika (widok z góry, lekki cień) na podanym canvasie.
 * Używany jako fallback bez WebGL oraz do PNG zapisywanego z zamówieniem.
 */
export function renderCookie2D(
  target: HTMLCanvasElement,
  shape: CookieShape,
  sticker: HTMLCanvasElement,
  background = '#F5F0E8'
): void {
  const ctx = target.getContext('2d')
  if (!ctx) return
  const W = target.width
  const H = target.height
  const side = Math.min(W, H) * 0.78
  const k = side / SHAPE_VIEWBOX
  const ox = (W - side) / 2
  const oy = (H - side) / 2
  const path = shapePath2D(shape)

  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = background
  ctx.fillRect(0, 0, W, H)

  // Cień pod piernikiem
  ctx.save()
  ctx.translate(ox, oy + side * 0.04)
  ctx.scale(k, k)
  ctx.shadowColor = 'rgba(60, 35, 10, 0.35)'
  ctx.shadowBlur = 18
  ctx.shadowOffsetY = 6
  ctx.fillStyle = 'rgba(0,0,0,0.001)'
  ctx.fill(path)
  ctx.restore()

  // Bok (gruby „krawędź” — ciemniejszy odcień przesunięty w dół)
  ctx.save()
  ctx.translate(ox, oy + side * 0.035)
  ctx.scale(k, k)
  ctx.fillStyle = '#9A6A36'
  ctx.fill(path)
  ctx.restore()

  // Górna powierzchnia z delikatnym gradientem
  ctx.save()
  ctx.translate(ox, oy)
  ctx.scale(k, k)
  const grad = ctx.createLinearGradient(0, 0, SHAPE_VIEWBOX, SHAPE_VIEWBOX)
  grad.addColorStop(0, '#D39A5C')
  grad.addColorStop(0.5, COOKIE_COLOR)
  grad.addColorStop(1, '#B47A3F')
  ctx.fillStyle = grad
  ctx.fill(path)
  // Delikatne „przypieczenie” przy krawędzi
  ctx.clip(path)
  ctx.lineWidth = 6
  ctx.strokeStyle = 'rgba(120, 75, 30, 0.35)'
  ctx.stroke(path)
  ctx.restore()

  // Naklejka (6/7 rozmiaru, wyśrodkowana)
  const sSide = side * STICKER_SCALE
  const sx = ox + (side - sSide) / 2
  const sy = oy + (side - sSide) / 2
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.12)'
  ctx.shadowBlur = 4
  ctx.drawImage(sticker, sx, sy, sSide, sSide)
  ctx.restore()
}

/** Generuje PNG podglądu 2D (Blob) — używane, gdy nie ma zrzutu z 3D. */
export function renderPreviewBlob(
  shape: CookieShape,
  sticker: HTMLCanvasElement,
  size = 900
): Promise<Blob> {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  renderCookie2D(c, shape, sticker)
  return new Promise((resolve, reject) => {
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('Nie udało się wygenerować podglądu.'))), 'image/png')
  })
}
