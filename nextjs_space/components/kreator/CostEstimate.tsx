'use client'

import { useState } from 'react'
import { Calculator, ChevronDown, ChevronUp, ShoppingBag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
  const [mobileOpen, setMobileOpen] = useState(false)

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
    <>
      {/* Desktop / tablet: karta przyklejona po prawej */}
      <Card className="hidden border-0 shadow-[var(--shadow-md)] lg:sticky lg:top-24 lg:block">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 font-display text-lg">
            <Calculator className="h-5 w-5 text-primary" />
            Szacunkowy koszt
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {quantityPicker}
          <Breakdown estimate={estimate} shape={shape} stickerLabel={stickerLabel} />
          <div className="flex items-baseline justify-between border-t pt-4">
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
        </CardContent>
      </Card>

      {/* Telefon: pasek przyklejony do dołu (nie zasłania modelu — strona ma dolny margines) */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/95 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur lg:hidden">
        <div
          className={cn(
            'mx-auto max-w-[1200px] overflow-hidden px-4 transition-all duration-normal',
            mobileOpen ? 'max-h-[60vh] py-3' : 'max-h-0 py-0'
          )}
        >
          <div className="space-y-4 pb-2">
            {quantityPicker}
            <Breakdown estimate={estimate} shape={shape} stickerLabel={stickerLabel} />
          </div>
        </div>
        <div className="mx-auto flex max-w-[1200px] items-center gap-3 px-4 py-2.5">
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-controls="kreator-mobile-breakdown"
          >
            {mobileOpen ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronUp className="h-4 w-4 shrink-0" />}
            <div className="min-w-0">
              <div className="truncate text-[11px] text-muted-foreground">
                {estimate.quantity} szt. • {shape.label}
              </div>
              <div className="font-display text-xl font-bold leading-none text-primary tabular-nums" aria-live="polite">
                {formatPln(estimate.total)} <span className="text-xs font-normal text-muted-foreground">netto</span>
              </div>
            </div>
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
    </>
  )
}
