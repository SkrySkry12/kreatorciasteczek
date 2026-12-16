'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box, ImageIcon, MessageCircle, Palette, Shapes } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { calculateEstimate, FALLBACK_PRICING, fetchPricing, type PricingData } from '@/lib/pricing'
import {
  DEFAULT_PLACEMENT,
  DEFAULT_SHAPE_ID,
  STICKER_COLORS,
  getShape,
  stickerColorHex,
  stickerColorLabel,
  type LogoPlacement,
  type StickerColorId,
} from '@/lib/shapes'
import { composeSticker, renderPreviewBlob } from '@/lib/stickerCanvas'
import type { MoldShapeId } from '@/lib/constants'
import { ShapeSelector } from './ShapeSelector'
import { CookieViewer2D } from './CookieViewer2D'
import { LogoUploader, activeLogoCanvas, type LogoState } from './LogoUploader'
import { CostEstimate } from './CostEstimate'
import { OrderForm } from './OrderForm'
import type { CaptureFn } from './CookieViewer3D'

// Widok 3D ładowany tylko w przeglądarce (Three.js nie działa po stronie serwera).
const CookieViewer3D = dynamic(() => import('./CookieViewer3D'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center rounded-xl bg-[#f5f0e8]">
      <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        Ładowanie podglądu 3D…
      </div>
    </div>
  ),
})

function detectWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    return Boolean(gl)
  } catch {
    return false
  }
}

async function uploadPreviewBlob(
  blob: Blob
): Promise<{ cloudPath: string; uploadToken: string }> {
  const fileName = `piernik-${Date.now()}.png`
  const res = await fetch('/api/kreator/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'preview', fileName, contentType: 'image/png', size: blob.size }),
  })
  if (!res.ok) throw new Error('Nie udało się przygotować podglądu.')
  const { uploadUrl, cloud_storage_path, uploadToken } = (await res.json()) as {
    uploadUrl: string
    cloud_storage_path: string
    uploadToken: string
  }
  const put = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'image/png' }, body: blob })
  if (!put.ok) throw new Error('Nie udało się przesłać podglądu.')
  return { cloudPath: cloud_storage_path, uploadToken: uploadToken ?? '' }
}

export function CookieCreator() {
  const [pricing, setPricing] = useState<PricingData>(FALLBACK_PRICING)
  const [shapeId, setShapeId] = useState<MoldShapeId>(DEFAULT_SHAPE_ID)
  const [quantity, setQuantity] = useState<number>(FALLBACK_PRICING.tiers[0].quantity)
  const [stickerColor, setStickerColor] = useState<StickerColorId>('white')
  const [logo, setLogo] = useState<LogoState | null>(null)
  const [placement, setPlacement] = useState<LogoPlacement>(DEFAULT_PLACEMENT)
  const [uploading, setUploading] = useState(false)
  const [webgl, setWebgl] = useState<boolean | null>(null)
  const [viewerError, setViewerError] = useState<string | null>(null)
  const [showOrder, setShowOrder] = useState(false)
  const captureRef = useRef<CaptureFn | null>(null)

  // Wykrycie WebGL po stronie klienta.
  useEffect(() => {
    setWebgl(detectWebGL())
  }, [])

  // Cennik i foremki z serwera (ustawienia admina).
  useEffect(() => {
    const ac = new AbortController()
    fetchPricing(ac.signal).then((data) => {
      if (ac.signal.aborted) return
      setPricing(data)
      setQuantity((q) => (data.tiers.some((t) => t.quantity === q) ? q : data.tiers[0].quantity))
      setShapeId((s) => (data.molds.some((m) => m.id === s && m.enabled) ? s : DEFAULT_SHAPE_ID))
    })
    return () => ac.abort()
  }, [])

  const shape = getShape(shapeId)
  const bgHex = stickerColorHex(stickerColor)
  const logoCanvas = activeLogoCanvas(logo)

  // Naklejka (tło + logo) — jedno źródło prawdy dla 3D, 2D, edytora i PNG.
  const sticker = useMemo(
    () => (typeof document === 'undefined' ? null : composeSticker(shape, bgHex, logoCanvas, placement)),
    [shape, bgHex, logoCanvas, placement]
  )

  const estimate = useMemo(() => calculateEstimate(pricing, quantity, shapeId), [pricing, quantity, shapeId])
  const logoReady = Boolean(logo?.cloudPath) && !uploading

  const handleViewerError = useCallback((err: unknown) => {
    console.error('[kreator] przełączam na podgląd 2D:', err)
    setViewerError('Widok 3D jest niedostępny w tej przeglądarce — pokazujemy podgląd 2D.')
  }, [])

  const use3D = webgl === true && !viewerError

  // PNG podglądu: zrzut z 3D (jeśli dostępny), inaczej render 2D.
  const uploadPreview = useCallback(
    async (): Promise<{ cloudPath: string; uploadToken: string }> => {
      try {
        let blob: Blob | null = null
        if (use3D && captureRef.current) blob = await captureRef.current()
        if (!blob && sticker) blob = await renderPreviewBlob(shape, sticker)
        if (!blob) return { cloudPath: '', uploadToken: '' }
        return await uploadPreviewBlob(blob)
      } catch (err) {
        // Podgląd jest pomocniczy — brak PNG nie blokuje zamówienia.
        console.error('[kreator] nie udało się zapisać podglądu:', err)
        return { cloudPath: '', uploadToken: '' }
      }
    },
    [use3D, sticker, shape]
  )

  const scrollToOrder = () => {
    setShowOrder(true)
    requestAnimationFrame(() => {
      document.getElementById('zamowienie')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  return (
    <div className="pb-28">
      <div className="min-w-0 space-y-6">
          {/* Podgląd */}
          <Card className="overflow-hidden border-0 shadow-[var(--shadow-md)]">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between gap-2 font-display text-lg">
                <span className="flex items-center gap-2">
                  <Box className="h-5 w-5 text-primary" />
                  Podgląd piernika
                </span>
                <span className="text-xs font-normal text-muted-foreground">
                  7 × 7 cm • naklejka 6 × 6 cm
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 p-3 pt-0 sm:p-4 sm:pt-0 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
              <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#f5f0e8] sm:aspect-[4/3] lg:sticky lg:top-24">
                {webgl === null ? (
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    Przygotowuję podgląd…
                  </div>
                ) : use3D ? (
                  <CookieViewer3D shape={shape} sticker={sticker} captureRef={captureRef} onError={handleViewerError} />
                ) : (
                  <CookieViewer2D shape={shape} sticker={sticker} reason={viewerError ?? undefined} />
                )}
              </div>

              {/* Dopasowanie logo zaraz obok podglądu (telefon: zaraz pod modelem) */}
              <div className="min-w-0 space-y-5">
                <h3 className="flex items-center gap-2 font-display text-base font-semibold">
                  <ImageIcon className="h-5 w-5 text-primary" />
                  Dopasowanie logo
                </h3>
                <LogoUploader
                  shape={shape}
                  stickerColorHex={bgHex}
                  sticker={sticker}
                  logo={logo}
                  onLogoChange={setLogo}
                  placement={placement}
                  onPlacementChange={setPlacement}
                  uploading={uploading}
                  onUploadingChange={setUploading}
                />

                {/* Kolor tła naklejki */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5">
                    <Palette className="h-4 w-4 text-primary" /> Tło naklejki
                  </Label>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kolor tła naklejki">
                    {STICKER_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        role="radio"
                        aria-checked={stickerColor === c.id}
                        onClick={() => setStickerColor(c.id)}
                        className={cn(
                          'flex items-center gap-2 rounded-full border-2 py-1.5 pl-1.5 pr-3 text-xs font-medium transition-colors',
                          stickerColor === c.id ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
                        )}
                      >
                        <span
                          className="h-6 w-6 rounded-full border border-black/10 shadow-inner"
                          style={{ backgroundColor: c.hex }}
                          aria-hidden="true"
                        />
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Kształt */}
          <Card className="border-0 shadow-[var(--shadow-md)]">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 font-display text-lg">
                <Shapes className="h-5 w-5 text-primary" />
                Wybierz kształt
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ShapeSelector value={shapeId} onChange={setShapeId} molds={pricing.molds} />
              <p className="mt-3 text-xs text-muted-foreground">
                Koło jest w cenie. Kształty tematyczne wymagają dedykowanej foremki — dopłata doliczana do całego zamówienia.
              </p>
            </CardContent>
          </Card>

          {/* Formularz zamówienia */}
          {showOrder && logo && (
            <OrderForm
              shape={shape}
              estimate={estimate}
              uploadPreview={uploadPreview}
              payload={{
                quantity: estimate.quantity,
                shape: shapeId,
                stickerColor,
                logoCloudPath: logo.cloudPath,
                logoUploadToken: logo.uploadToken,
                logoFileName: logo.fileName,
                logoContentType: logo.contentType,
                logoScale: placement.scale,
                backgroundRemoved: Boolean(logo.useProcessed && logo.processed),
              }}
            />
          )}

          {/* Nie ma Twojego kształtu? */}
          <Card className="border-0 bg-primary/5 shadow-none">
            <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold">Nie ma Twojego kształtu?</h3>
                <p className="text-sm text-muted-foreground">
                  Przygotujemy foremkę na indywidualne zamówienie — napisz do nas, a wycenimy Twój projekt.
                </p>
              </div>
              <Button asChild variant="outline" className="shrink-0">
                <Link href="/kontakt">
                  <MessageCircle className="h-4 w-4" />
                  Kontaktuj się z nami
                </Link>
              </Button>
            </CardContent>
          </Card>
      </div>

      {/* Kosztorys: przyklejony footer na dole ekranu, rozwijany kliknięciem */}
      <CostEstimate
        tiers={pricing.tiers}
        quantity={quantity}
        onQuantityChange={setQuantity}
        shape={shape}
        stickerLabel={stickerColorLabel(stickerColor).toLowerCase()}
        estimate={estimate}
        logoReady={logoReady}
        onOrderClick={scrollToOrder}
      />
    </div>
  )
}
