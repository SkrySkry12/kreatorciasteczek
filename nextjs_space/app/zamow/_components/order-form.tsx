'use client'

import { useState, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { QUANTITY_OPTIONS, MAX_FILE_SIZE, ACCEPTED_FILE_EXTENSIONS, DEFAULT_MOLDS, type MoldShape } from '@/lib/constants'
import { useOrderStore } from '@/store/order-store'
import { generateIdempotencyKey } from '@/lib/idempotency'
import { toast } from 'sonner'
import { Upload, Package, FileCheck, AlertCircle, Shapes } from 'lucide-react'

interface Tier {
  quantity: number
  price: number
  pricePerUnit: number
}

export function OrderForm() {
  const router = useRouter()
  const { setOrderData } = useOrderStore()
  const [tiers, setTiers] = useState<Tier[]>(QUANTITY_OPTIONS as unknown as Tier[])
  const [molds, setMolds] = useState<MoldShape[]>(DEFAULT_MOLDS.filter((m) => m.enabled))
  const [moldShape, setMoldShape] = useState('kolo')
  const [quantity, setQuantity] = useState(100)
  const [notes, setNotes] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadedPath, setUploadedPath] = useState('')
  const [uploadedToken, setUploadedToken] = useState('')
  // Klucz idempotencji: generowany raz na otwarcie formularza, przekazywany
  // przez store do checkout i NIE regenerowany przy retry wysyłki zamówienia.
  const [idempotencyKey] = useState(generateIdempotencyKey)
  const [uploadedName, setUploadedName] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/api/pricing')
      .then((r) => r.json())
      .then((d) => {
        if (!active) return
        if (Array.isArray(d?.tiers) && d.tiers.length > 0) {
          setTiers(d.tiers)
          setQuantity((q) => (d.tiers.find((t: Tier) => t.quantity === q) ? q : d.tiers[0].quantity))
        }
        if (Array.isArray(d?.molds) && d.molds.length > 0) {
          setMolds(d.molds)
          setMoldShape((m) => (d.molds.find((x: MoldShape) => x.id === m) ? m : d.molds[0].id))
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const current = tiers.find((t) => t.quantity === quantity) ?? tiers[0]
  const currentMold = molds.find((m) => m.id === moldShape) ?? molds[0]
  const moldSurcharge = currentMold?.surcharge ?? 0
  const price = (current?.price ?? 0) + moldSurcharge
  const pricePerUnit = current?.pricePerUnit ?? 0

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target?.files?.[0]
    if (!selected) return

    if (selected.size > MAX_FILE_SIZE) {
      toast.error('Plik jest za duży. Maksymalny rozmiar to 10 MB.')
      return
    }

    setFile(selected)
    setUploading(true)

    try {
      const res = await fetch('/api/upload/presigned', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: selected.name,
          contentType: selected.type || 'application/octet-stream',
          size: selected.size,
        }),
      })

      if (!res.ok) throw new Error('Nie udało się uzyskać URL do uploadu')

      const { uploadUrl, cloud_storage_path, uploadToken } = (await res.json()) as {
        uploadUrl: string
        cloud_storage_path: string
        uploadToken: string
      }

      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': selected.type || 'application/octet-stream' },
        body: selected,
      })

      if (!uploadRes.ok) throw new Error('Nie udało się przesłać pliku')

      // Ścieżka i jej token zawsze ustawiane razem (para z jednej odpowiedzi).
      setUploadedPath(cloud_storage_path)
      setUploadedToken(uploadToken ?? '')
      setUploadedName(selected.name)
      toast.success('Logo przesłane pomyślnie!')
    } catch (err: any) {
      console.error('Upload error:', err)
      toast.error(err?.message || 'Błąd podczas przesyłania pliku')
      setFile(null)
    } finally {
      setUploading(false)
    }
  }, [])

  const handleSubmit = useCallback(async () => {
    if (!uploadedPath) {
      toast.error('Proszę przesłać plik z logo.')
      return
    }

    setSubmitting(true)
    setOrderData({
      quantity,
      moldShape,
      moldSurcharge,
      totalPrice: price,
      logoCloudPath: uploadedPath,
      logoUploadToken: uploadedToken,
      idempotencyKey,
      logoFileName: uploadedName,
      logoContentType: file?.type || 'application/octet-stream',
      notes,
    })
    router.push('/checkout')
  }, [uploadedPath, uploadedToken, idempotencyKey, quantity, moldShape, moldSurcharge, price, uploadedName, file, notes, setOrderData, router])

  return (
    <Card className="border-0 shadow-[var(--shadow-md)]">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-display">
          <Package className="h-5 w-5 text-primary" />
          Konfiguracja zamówienia
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Quantity */}
        <div className="space-y-2">
          <Label htmlFor="quantity">Ilość pierników</Label>
          <Select
            value={String(quantity)}
            onValueChange={(v: string) => setQuantity(Number(v))}
          >
            <SelectTrigger id="quantity">
              <SelectValue placeholder="Wybierz ilość" />
            </SelectTrigger>
            <SelectContent>
              {tiers.map((opt) => (
                <SelectItem key={opt.quantity} value={String(opt.quantity)}>
                  {opt.quantity} szt. — {opt.price} zł ({opt.pricePerUnit.toFixed(2)} zł/szt.)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Mold shape */}
        <div className="space-y-2">
          <Label htmlFor="moldShape" className="flex items-center gap-1.5">
            <Shapes className="h-4 w-4 text-primary" />
            Foremka (kształt piernika)
          </Label>
          <Select value={moldShape} onValueChange={setMoldShape}>
            <SelectTrigger id="moldShape">
              <SelectValue placeholder="Wybierz foremkę" />
            </SelectTrigger>
            <SelectContent>
              {molds.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.label}{m.surcharge > 0 ? ` — dopłata ${m.surcharge} zł` : ' — w cenie'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Foremki tematyczne (np. klucz francuski dla mechanika) dopasowują kształt piernika do branży klienta.
          </p>
        </div>

        {/* Price display */}
        <div className="rounded-lg bg-primary/5 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted-foreground">
              {quantity} szt. × {pricePerUnit.toFixed(2)} zł
              {moldSurcharge > 0 ? ` + foremka ${moldSurcharge} zł` : ''}
            </span>
            <span className="font-display text-2xl font-bold text-primary">{price} zł</span>
          </div>
        </div>

        {/* File upload */}
        <div className="space-y-2">
          <Label>Prześlij logo</Label>
          <div className="relative">
            <input
              type="file"
              accept={ACCEPTED_FILE_EXTENSIONS}
              onChange={handleFileChange}
              disabled={uploading}
              className="absolute inset-0 z-10 cursor-pointer opacity-0"
              id="logo-upload"
            />
            <label
              htmlFor="logo-upload"
              className="flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed border-border p-8 text-center transition-colors hover:border-primary hover:bg-primary/5"
            >
              {uploading ? (
                <>
                  <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                  <span className="text-sm text-muted-foreground">Przesyłanie pliku...</span>
                </>
              ) : uploadedPath ? (
                <>
                  <FileCheck className="h-10 w-10 text-green-600" />
                  <span className="text-sm font-medium text-green-700">{uploadedName}</span>
                  <span className="text-xs text-muted-foreground">Kliknij, aby zmienić plik</span>
                </>
              ) : (
                <>
                  <Upload className="h-10 w-10 text-muted-foreground" />
                  <span className="text-sm font-medium">Kliknij lub przeciągnij plik z logo</span>
                  <span className="text-xs text-muted-foreground">PNG, JPG, PDF, AI, EPS • max 10 MB</span>
                </>
              )}
            </label>
          </div>
          <div className="flex items-start gap-2 rounded-md bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Najlepsza jakość druku zapewniają pliki wektorowe (AI, EPS, PDF). Pliki rastrowe (PNG, JPG) powinny mieć min. 300 DPI.</span>
          </div>
        </div>

        {/* Notes */}
        <div className="space-y-2">
          <Label htmlFor="notes">Uwagi do zamówienia (opcjonalnie)</Label>
          <Textarea
            id="notes"
            placeholder="Np. konkretne kolory, układ logo, specjalne życzenia..."
            value={notes}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNotes(e.target?.value ?? '')}
            rows={3}
          />
        </div>

        <Button
          onClick={handleSubmit}
          loading={submitting}
          size="lg"
          className="w-full gold-gradient border-0 text-white"
          disabled={!uploadedPath || uploading}
        >
          Przejdź do kasy — {price} zł
        </Button>
      </CardContent>
    </Card>
  )
}
