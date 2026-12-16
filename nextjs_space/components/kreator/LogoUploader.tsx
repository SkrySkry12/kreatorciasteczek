'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { AlertTriangle, Eraser, FileCheck, Move, RotateCcw, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { MAX_FILE_SIZE } from '@/lib/constants'
import {
  DEFAULT_PLACEMENT,
  LOGO_SCALE_MAX,
  LOGO_SCALE_MIN,
  type CookieShape,
  type LogoPlacement,
} from '@/lib/shapes'
import {
  analyzeLogo,
  hexLuminance,
  imageToCanvas,
  loadImageFromFile,
  removeBackground,
  type LogoAnalysis,
} from '@/lib/bgRemoval'
import { clampPlacement } from '@/lib/stickerCanvas'

export interface LogoState {
  fileName: string
  contentType: string
  /** Oryginał (bez zmian). */
  original: HTMLCanvasElement
  /** Wersja z usuniętym tłem — null, gdy nie wykryto jednolitego tła. */
  processed: HTMLCanvasElement | null
  /** Czy aktualnie używamy wersji bez tła. */
  useProcessed: boolean
  analysis: LogoAnalysis
  /** Ścieżka w S3 po udanym uploadzie oryginału. */
  cloudPath: string
  /** Token uploadu dla cloudPath — wysyłany przy zamówieniu jako logoUploadToken. */
  uploadToken: string
}

const MIN_RECOMMENDED_PX = 600
const MIN_CONTRAST = 60 // różnica luminancji (0–255) logo vs tło naklejki
const ALLOWED_TYPES: Record<string, string[]> = {
  'image/png': ['png'],
  'image/jpeg': ['jpg', 'jpeg'],
}

export function activeLogoCanvas(logo: LogoState | null): HTMLCanvasElement | null {
  if (!logo) return null
  return logo.useProcessed && logo.processed ? logo.processed : logo.original
}

interface LogoUploaderProps {
  shape: CookieShape
  stickerColorHex: string
  /** Złożona naklejka (tło + logo) do podglądu w edytorze pozycji. */
  sticker: HTMLCanvasElement | null
  logo: LogoState | null
  onLogoChange: (logo: LogoState | null) => void
  placement: LogoPlacement
  onPlacementChange: (p: LogoPlacement) => void
  uploading: boolean
  onUploadingChange: (v: boolean) => void
}

async function uploadOriginal(
  file: File
): Promise<{ cloudPath: string; uploadToken: string }> {
  const res = await fetch('/api/kreator/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'logo', fileName: file.name, contentType: file.type, size: file.size }),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data?.error || 'Nie udało się uzyskać adresu do przesłania pliku.')
  }
  const { uploadUrl, cloud_storage_path, uploadToken } = (await res.json()) as {
    uploadUrl: string
    cloud_storage_path: string
    uploadToken: string
  }
  const put = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file })
  if (!put.ok) throw new Error('Nie udało się przesłać pliku z logo.')
  return { cloudPath: cloud_storage_path, uploadToken: uploadToken ?? '' }
}

function validateFile(file: File): string | null {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  const allowedExt = ALLOWED_TYPES[file.type]
  if (!allowedExt || !allowedExt.includes(ext)) {
    return 'Dozwolone są tylko pliki PNG i JPG (rozszerzenie musi zgadzać się z typem pliku).'
  }
  if (file.size > MAX_FILE_SIZE) return 'Plik jest za duży. Maksymalny rozmiar to 10 MB.'
  if (file.size === 0) return 'Plik jest pusty.'
  return null
}

export function LogoUploader({
  shape,
  stickerColorHex,
  sticker,
  logo,
  onLogoChange,
  placement,
  onPlacementChange,
  uploading,
  onUploadingChange,
}: LogoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const editorRef = useRef<HTMLCanvasElement>(null)
  const dragRef = useRef<{ x: number; y: number; start: LogoPlacement } | null>(null)
  const [dragging, setDragging] = useState(false)
  const [processing, setProcessing] = useState(false)

  // Rysuj złożoną naklejkę w edytorze pozycji.
  useEffect(() => {
    const canvas = editorRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.width = 512
    canvas.height = 512
    ctx.clearRect(0, 0, 512, 512)
    if (sticker) ctx.drawImage(sticker, 0, 0, 512, 512)
  }, [sticker])

  const handleFile = useCallback(
    async (file: File) => {
      const error = validateFile(file)
      if (error) {
        toast.error(error)
        return
      }
      setProcessing(true)
      onUploadingChange(true)
      try {
        const img = await loadImageFromFile(file)
        const original = imageToCanvas(img)
        const bg = removeBackground(img)
        const processed = bg.removed ? bg.canvas : null
        const analysis = analyzeLogo(processed ?? original, img.naturalWidth, img.naturalHeight)
        // Pokaż od razu lokalny podgląd, upload w tle.
        const draft: LogoState = {
          fileName: file.name,
          contentType: file.type,
          original,
          processed,
          useProcessed: Boolean(processed),
          analysis,
          cloudPath: '',
          uploadToken: '',
        }
        onLogoChange(draft)
        onPlacementChange(DEFAULT_PLACEMENT)
        setProcessing(false)
        const { cloudPath, uploadToken } = await uploadOriginal(file)
        onLogoChange({ ...draft, cloudPath, uploadToken })
        toast.success(
          processed ? 'Logo przesłane. Tło zostało usunięte automatycznie.' : 'Logo przesłane pomyślnie.'
        )
      } catch (err: any) {
        console.error('Logo upload error:', err)
        toast.error(err?.message || 'Nie udało się przetworzyć pliku z logo.')
        onLogoChange(null)
      } finally {
        setProcessing(false)
        onUploadingChange(false)
      }
    },
    [onLogoChange, onPlacementChange, onUploadingChange]
  )

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) void handleFile(f)
    e.target.value = ''
  }

  const onDrop = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault()
    const f = e.dataTransfer.files?.[0]
    if (f) void handleFile(f)
  }

  // --- Przeciąganie logo w obrębie naklejki ---
  const logoAspect = (() => {
    const c = activeLogoCanvas(logo)
    return c ? c.width / Math.max(1, c.height) : 1
  })()

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!logo) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { x: e.clientX, y: e.clientY, start: placement }
    setDragging(true)
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current
    if (!d || !logo) return
    const rect = e.currentTarget.getBoundingClientRect()
    const dx = (e.clientX - d.x) / rect.width
    const dy = (e.clientY - d.y) / rect.height
    onPlacementChange(
      clampPlacement({ ...d.start, offsetX: d.start.offsetX + dx, offsetY: d.start.offsetY + dy }, logoAspect)
    )
  }
  const endDrag = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        /* wskaźnik mógł już zniknąć */
      }
    }
    dragRef.current = null
    setDragging(false)
  }

  const setScale = (v: number) => {
    onPlacementChange(clampPlacement({ ...placement, scale: v }, logoAspect))
  }

  // --- Ostrzeżenia ---
  const warnings: string[] = []
  if (logo) {
    const minSide = Math.min(logo.analysis.width, logo.analysis.height)
    if (minSide < MIN_RECOMMENDED_PX) {
      warnings.push(
        `Niska rozdzielczość logo (${logo.analysis.width}×${logo.analysis.height} px). Zalecamy min. ${MIN_RECOMMENDED_PX} px, aby nadruk był ostry.`
      )
    }
    const contrast = Math.abs(logo.analysis.averageLuminance - hexLuminance(stickerColorHex))
    if (contrast < MIN_CONTRAST) {
      warnings.push('Słaby kontrast między logo a tłem naklejki — rozważ inny kolor tła naklejki.')
    }
    if (!logo.useProcessed && logo.processed) {
      // informacyjnie: tło można usunąć
    }
  }

  return (
    <div className="space-y-4">
      {/* Strefa uploadu */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        className={cn(
          'relative rounded-lg border-2 border-dashed p-5 text-center transition-colors',
          logo ? 'border-green-500/60 bg-green-50/40 dark:bg-green-950/20' : 'border-border hover:border-primary hover:bg-primary/5'
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".png,.jpg,.jpeg,image/png,image/jpeg"
          className="sr-only"
          id="kreator-logo-input"
          onChange={onInputChange}
          disabled={processing}
        />
        <label htmlFor="kreator-logo-input" className="flex cursor-pointer flex-col items-center gap-2">
          {processing ? (
            <>
              <div className="h-9 w-9 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              <span className="text-sm text-muted-foreground">Przetwarzanie logo…</span>
            </>
          ) : logo ? (
            <>
              <FileCheck className="h-9 w-9 text-green-600" />
              <span className="text-sm font-medium text-green-700 dark:text-green-300">{logo.fileName}</span>
              <span className="text-xs text-muted-foreground">
                {uploading ? 'Przesyłanie na serwer…' : logo.cloudPath ? 'Przesłano • kliknij, aby zmienić' : 'Kliknij, aby zmienić'}
              </span>
            </>
          ) : (
            <>
              <Upload className="h-9 w-9 text-muted-foreground" />
              <span className="text-sm font-medium">Kliknij lub przeciągnij plik z logo</span>
              <span className="text-xs text-muted-foreground">PNG lub JPG • max 10 MB • zalecane min. 600 px</span>
            </>
          )}
        </label>
        {logo && !processing && (
          <button
            type="button"
            onClick={() => onLogoChange(null)}
            className="absolute right-2 top-2 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Usuń logo"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {logo && (
        <>
          {/* Edytor pozycji logo na naklejce */}
          <div className="grid gap-4 sm:grid-cols-[minmax(0,220px)_1fr]">
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Move className="h-3.5 w-3.5" /> Przeciągnij logo w obrębie naklejki
              </Label>
              <div
                className="relative mx-auto aspect-square w-full max-w-[220px] overflow-hidden rounded-lg border bg-[linear-gradient(45deg,#eee_25%,transparent_25%),linear-gradient(-45deg,#eee_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#eee_75%),linear-gradient(-45deg,transparent_75%,#eee_75%)] bg-[length:14px_14px] bg-[position:0_0,0_7px,7px_-7px,-7px_0] dark:bg-none dark:bg-muted"
              >
                <canvas
                  ref={editorRef}
                  className={cn('h-full w-full touch-none select-none', dragging ? 'cursor-grabbing' : 'cursor-grab')}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  aria-label={`Pozycja logo na naklejce w kształcie: ${shape.label}`}
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="logo-scale">Wielkość logo</Label>
                  <span className="text-xs tabular-nums text-muted-foreground">{Math.round(placement.scale * 100)}%</span>
                </div>
                <Slider
                  id="logo-scale"
                  min={LOGO_SCALE_MIN * 100}
                  max={LOGO_SCALE_MAX * 100}
                  step={1}
                  value={[Math.round(placement.scale * 100)]}
                  onValueChange={(v: number[]) => setScale((v[0] ?? placement.scale * 100) / 100)}
                  aria-label="Wielkość logo w procentach"
                />
                <p className="text-[11px] text-muted-foreground">50–110% automatycznego dopasowania do naklejki.</p>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-md border p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="bg-removal" className="flex items-center gap-1.5">
                    <Eraser className="h-4 w-4 text-primary" /> Usuń tło logo
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    {logo.processed
                      ? 'Wykryliśmy jednolite tło — zostało zamienione na przezroczystość.'
                      : 'Nie wykryto jednolitego tła (plik ma już przezroczystość lub złożone tło).'}
                  </p>
                </div>
                <Switch
                  id="bg-removal"
                  checked={logo.useProcessed}
                  disabled={!logo.processed}
                  onCheckedChange={(v: boolean) => onLogoChange({ ...logo, useProcessed: v })}
                />
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onPlacementChange(DEFAULT_PLACEMENT)}
                className="w-full sm:w-auto"
              >
                <RotateCcw className="h-4 w-4" /> Resetuj położenie i wielkość
              </Button>
            </div>
          </div>

          {warnings.length > 0 && (
            <ul className="space-y-1.5">
              {warnings.map((w) => (
                <li
                  key={w}
                  className="flex items-start gap-2 rounded-md bg-amber-50 p-2.5 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
