'use client'

import { useState } from 'react'
import { Calculator, ChevronDown, ChevronUp, ShoppingBag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { formatPln, type Estimate, type PriceTier } from '@/lib/pricing'
import type { CookieShape } from '@/lib/shapes'

interface CostEstimateProps {
  tiers: PriceTier[]
  quantity: number
  onQuantityChange: (q: number) => void
  shape: CookieShape
  stickerLabel: string
  estimate: Estimate
  logoReady: boolean
  onOrderClick: () => void
}

function Breakdown({ estimate, shape, stickerLabel }: { estimate: Estimate; shape: CookieShape; stickerLabel: string }) {
  return (
    <dl className="space-y-1.5 text-sm">
      <div className="flex justify-between gap-2">
        <dt className="text-muted-foreground">
          {estimate.quantity} szt. × {estimate.pricePerUnit.toFixed(2)} zł
        </dt>
        <dd className="tabular-nums">{formatPln(estimate.basePrice)}</dd>
      </div>
      <div className="flex justify-between gap-2">
        <dt className="text-muted-foreground">
          Kształt: {shape.label}
          {estimate.isThematic ? ' (tematyczny)' : ' (standard)'}
        </dt>
        <dd className={cn('tabular-nums', estimate.surcharge > 0 && 'text-amber-700 dark:text-amber-300')}>
          {estimate.surcharge > 0 ? `+${formatPln(estimate.surcharge)}` : '0 zł'}
        </dd>
      </div>
      <div className="flex justify-between gap-2">
        <dt className="text-muted-foreground">Naklejka jadalna ({stickerLabel})</dt>
        <dd className="tabular-nums">w cenie</dd>
      </div>
    </dl>
  )
}

// Cały kosztorys w przyklejonym footerze na dole ekranu (telefon i desktop):
// zwinięty pokazuje ilość, kształt, cenę za sztukę i sumę; kliknięcie rozwija
// pełne zestawienie z wyborem ilości i przyciskiem zamówienia.
export function CostEstimate({
  tiers,
  quantity,
  onQuantityChange,
  shape,
  stickerLabel,
  estimate,
  logoReady,
  onOrderClick,
}: CostEstimateProps) {
  const [open, setOpen] = useState(false)

  const quantityPicker = (
    <div className="space-y-2">
      <Label>Ilość pierników</Label>
      <div className="grid grid-cols-5 gap-1.5">
        {tiers.map((t) => (
          <button
            key={t.quantity}
            type="button"
            onClick={() => onQuantityChange(t.quantity)}
            className={cn(
              'rounded-md border px-1 py-2 text-center text-xs font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              quantity === t.quantity
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border hover:border-primary/60 hover:bg-primary/5'
            )}
            aria-pressed={quantity === t.quantity}
          >
            {t.quantity}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/95 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur">
      {/* Rozwinięte zestawienie */}
      <div
        id="kreator-cost-breakdown"
        className={cn(
          'mx-auto max-w-[1200px] overflow-hidden px-4 transition-all duration-normal',
          open ? 'max-h-[70vh] overflow-y-auto py-4' : 'max-h-0 py-0'
        )}
      >
        <div className="grid gap-5 pb-1 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)] md:items-start">
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Calculator className="h-5 w-5 text-primary" />
              Szacunkowy koszt
            </h2>
            {quantityPicker}
          </div>
          <div className="space-y-4">
            <Breakdown estimate={estimate} shape={shape} stickerLabel={stickerLabel} />
            <div className="flex items-baseline justify-between border-t pt-3">
              <span className="text-sm font-medium">Razem netto</span>
              <span className="font-display text-3xl font-bold text-primary tabular-nums" aria-live="polite">
                {formatPln(estimate.total)}
              </span>
            </div>
            <Button
              type="button"
              size="lg"
              className="w-full gold-gradient border-0 text-white"
              onClick={onOrderClick}
              disabled={!logoReady}
            >
              <ShoppingBag className="h-4 w-4" />
              {logoReady ? 'Zamów ten projekt' : 'Dodaj logo, aby zamówić'}
            </Button>
            <p className="text-[11px] leading-snug text-muted-foreground">
              Ceny netto. Ostateczna kwota jest potwierdzana przez serwer przy składaniu zamówienia.
            </p>
          </div>
        </div>
      </div>

      {/* Zwinięty pasek: ilość, kształt, cena za sztukę i suma */}
      <div className="mx-auto flex max-w-[1200px] items-center gap-3 px-4 py-2.5">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="kreator-cost-breakdown"
        >
          {open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronUp className="h-4 w-4 shrink-0" />}
          <div className="min-w-0">
            <div className="truncate text-[11px] text-muted-foreground">
              {estimate.quantity} szt. • {shape.label} • {estimate.pricePerUnit.toFixed(2)} zł/szt.
            </div>
            <div className="font-display text-xl font-bold leading-none text-primary tabular-nums" aria-live="polite">
              {formatPln(estimate.total)} <span className="text-xs font-normal text-muted-foreground">netto</span>
            </div>
          </div>
          <span className="hidden shrink-0 text-xs font-medium text-muted-foreground sm:inline">
            {open ? 'Zwiń kosztorys' : 'Rozwiń kosztorys'}
          </span>
        </button>
        <Button
          type="button"
          className="gold-gradient shrink-0 border-0 text-white"
          onClick={onOrderClick}
          disabled={!logoReady}
        >
          <ShoppingBag className="h-4 w-4" />
          Zamów
        </Button>
      </div>
    </div>
  )
}
