'use client'

import { useEffect, useRef } from 'react'
import { Info } from 'lucide-react'
import type { CookieShape } from '@/lib/shapes'
import { renderCookie2D } from '@/lib/stickerCanvas'

interface CookieViewer2DProps {
  shape: CookieShape
  /** Gotowa naklejka (tło + logo) — składana w CookieCreator. */
  sticker: HTMLCanvasElement | null
  /** Powód pokazania wersji 2D (np. brak WebGL). */
  reason?: string
}

// Podgląd 2D (fallback bez WebGL): widok piernika z góry rysowany na <canvas>
// tą samą funkcją, która generuje PNG do zamówienia — klient widzi dokładnie to,
// co trafi do produkcji.
export function CookieViewer2D({ shape, sticker, reason }: CookieViewer2DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !sticker) return
    const size = 800
    canvas.width = size
    canvas.height = size
    renderCookie2D(canvas, shape, sticker)
  }, [shape, sticker])

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="h-full w-full rounded-xl object-contain"
        aria-label={`Podgląd piernika w kształcie: ${shape.label}`}
      />
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-start gap-2 rounded-md bg-background/85 px-3 py-2 text-xs text-muted-foreground backdrop-blur">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>{reason ?? 'Podgląd 2D (Twoja przeglądarka nie obsługuje widoku 3D).'}</span>
      </div>
    </div>
  )
}
