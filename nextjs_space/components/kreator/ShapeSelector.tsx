'use client'

import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { COOKIE_COLOR, COOKIE_SHAPES, SHAPE_VIEWBOX, stickerTransform, type CookieShape } from '@/lib/shapes'
import type { MoldShape } from '@/lib/constants'

interface ShapeSelectorProps {
  value: string
  onChange: (id: CookieShape['id']) => void
  /** Foremki z serwera (dopłaty/dostępność). Brak wpisu = kształt niedostępny. */
  molds: MoldShape[]
}

export function ShapeIcon({
  shape,
  className,
  withSticker = true,
}: {
  shape: CookieShape
  className?: string
  withSticker?: boolean
}) {
  return (
    <svg viewBox={`0 0 ${SHAPE_VIEWBOX} ${SHAPE_VIEWBOX}`} className={className} aria-hidden="true">
      <path d={shape.svgPath} fill={COOKIE_COLOR} stroke="#8F6031" strokeWidth={1.5} strokeLinejoin="round" />
      {withSticker && (
        <path d={shape.svgPath} transform={stickerTransform()} fill="#FFFFFF" opacity={0.92} />
      )}
    </svg>
  )
}

export function ShapeSelector({ value, onChange, molds }: ShapeSelectorProps) {
  return (
    <div
      className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6"
      role="radiogroup"
      aria-label="Kształt piernika"
    >
      {COOKIE_SHAPES.map((shape) => {
        const mold = molds.find((m) => m.id === shape.id)
        const disabled = !mold || mold.enabled === false
        const surcharge = mold?.surcharge ?? shape.surcharge
        const selected = value === shape.id
        return (
          <button
            key={shape.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(shape.id)}
            title={disabled ? 'Kształt chwilowo niedostępny' : shape.hint}
            className={cn(
              'group relative flex flex-col items-center gap-1.5 rounded-lg border-2 bg-card p-2 text-center transition-all duration-fast',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              selected
                ? 'border-primary bg-primary/5 shadow-[var(--shadow-md)]'
                : 'border-border hover:border-primary/50 hover:bg-primary/5',
              disabled && 'cursor-not-allowed opacity-40 hover:border-border hover:bg-card'
            )}
          >
            {selected && (
              <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="h-3 w-3" />
              </span>
            )}
            <ShapeIcon shape={shape} className="h-12 w-12 drop-shadow-sm sm:h-14 sm:w-14" />
            <span className="text-xs font-medium leading-tight">{shape.label}</span>
            <span
              className={cn(
                'text-[11px] leading-tight',
                surcharge > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-green-700 dark:text-green-300'
              )}
            >
              {surcharge > 0 ? `+${surcharge} zł` : 'w cenie'}
            </span>
          </button>
        )
      })}
    </div>
  )
}
