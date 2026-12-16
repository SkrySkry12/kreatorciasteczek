'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Send, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { TurnstileWidget } from '@/components/turnstile'
import { formatPln, type Estimate } from '@/lib/pricing'
import type { CookieShape, StickerColorId } from '@/lib/shapes'
import { stickerColorLabel } from '@/lib/shapes'
import { generateIdempotencyKey } from '@/lib/idempotency'

export interface KreatorOrderPayload {
  quantity: number
  shape: CookieShape['id']
  stickerColor: StickerColorId
  logoCloudPath: string
  /** Token uploadu dla logoCloudPath (z odpowiedzi /api/kreator/upload). */
  logoUploadToken: string
  logoFileName: string
  logoContentType: string
  logoScale: number
  backgroundRemoved: boolean
}

interface OrderFormProps {
  payload: KreatorOrderPayload
  estimate: Estimate
  shape: CookieShape
  /**
   * Generuje PNG podglądu i przesyła go do S3; zwraca ścieżkę wraz z tokenem
   * uploadu albo puste stringi, gdy się nie uda.
   */
  uploadPreview: () => Promise<{ cloudPath: string; uploadToken: string }>
}

const EMPTY_FORM = {
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  companyName: '',
  street: '',
  city: '',
  postalCode: '',
  notes: '',
}

type FormState = typeof EMPTY_FORM

export function OrderForm({ payload, estimate, shape, uploadPreview }: OrderFormProps) {
  const router = useRouter()
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [captchaToken, setCaptchaToken] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [consent, setConsent] = useState(false)
  // Klucz idempotencji: generowany raz na otwarcie formularza, NIE przy
  // retry wysyłki — serwer deduplikuje po nim zamówienie.
  const [idempotencyKey] = useState(generateIdempotencyKey)

  const update = (field: keyof FormState, value: string) => setForm((prev) => ({ ...prev, [field]: value }))

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!payload.logoCloudPath) {
      toast.error('Poczekaj, aż logo zostanie przesłane, lub dodaj logo ponownie.')
      return
    }
    if (!form.customerName || !form.customerEmail || !form.customerPhone || !form.street || !form.city || !form.postalCode) {
      toast.error('Proszę wypełnić wszystkie wymagane pola.')
      return
    }
    if (!consent) {
      toast.error('Zaakceptuj regulamin, aby złożyć zamówienie.')
      return
    }
    setSubmitting(true)
    try {
      const preview = await uploadPreview()
      const res = await fetch('/api/kreator/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          companyName: form.companyName || null,
          notes: form.notes || null,
          ...payload,
          previewCloudPath: preview.cloudPath,
          previewUploadToken: preview.uploadToken || null,
          captchaToken,
          idempotencyKey,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || 'Nie udało się złożyć zamówienia.')
      toast.success(`Zamówienie ${data?.orderNumber ?? ''} przyjęte!`)
      if (data?.redirectUrl) {
        window.location.href = data.redirectUrl
        return
      }
      router.push(`/checkout/potwierdzenie?order=${encodeURIComponent(data?.orderNumber ?? '')}`)
    } catch (err: any) {
      console.error('Kreator order error:', err)
      toast.error(err?.message || 'Wystąpił błąd. Spróbuj ponownie.')
      setSubmitting(false)
    }
  }

  return (
    <Card className="border-0 shadow-[var(--shadow-md)]" id="zamowienie">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-display">
          <Truck className="h-5 w-5 text-primary" />
          Dane do zamówienia
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="rounded-lg bg-primary/5 p-3 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span className="text-muted-foreground">
                {estimate.quantity} szt. • {shape.label} • naklejka {stickerColorLabel(payload.stickerColor).toLowerCase()}
              </span>
              <span className="font-display text-xl font-bold text-primary">{formatPln(estimate.total)} netto</span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="k-customerName">Imię i nazwisko *</Label>
              <Input id="k-customerName" required autoComplete="name" value={form.customerName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => update('customerName', e.target.value)} placeholder="Jan Kowalski" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="k-companyName">Firma (opcjonalnie)</Label>
              <Input id="k-companyName" autoComplete="organization" value={form.companyName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => update('companyName', e.target.value)} placeholder="Nazwa firmy" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="k-customerEmail">Email *</Label>
              <Input id="k-customerEmail" type="email" required autoComplete="email" value={form.customerEmail} onChange={(e: React.ChangeEvent<HTMLInputElement>) => update('customerEmail', e.target.value)} placeholder="email@firma.pl" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="k-customerPhone">Telefon *</Label>
              <Input id="k-customerPhone" type="tel" required autoComplete="tel" value={form.customerPhone} onChange={(e: React.ChangeEvent<HTMLInputElement>) => update('customerPhone', e.target.value)} placeholder="+48 123 456 789" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="k-street">Adres (ulica i numer) *</Label>
            <Input id="k-street" required autoComplete="street-address" value={form.street} onChange={(e: React.ChangeEvent<HTMLInputElement>) => update('street', e.target.value)} placeholder="ul. Przykładowa 1/2" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="k-postalCode">Kod pocztowy *</Label>
              <Input id="k-postalCode" required autoComplete="postal-code" value={form.postalCode} onChange={(e: React.ChangeEvent<HTMLInputElement>) => update('postalCode', e.target.value)} placeholder="00-000" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="k-city">Miasto *</Label>
              <Input id="k-city" required autoComplete="address-level2" value={form.city} onChange={(e: React.ChangeEvent<HTMLInputElement>) => update('city', e.target.value)} placeholder="Warszawa" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="k-notes">Uwagi do zamówienia (opcjonalnie)</Label>
            <Textarea id="k-notes" rows={3} value={form.notes} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => update('notes', e.target.value)} placeholder="Np. termin, kolory, specjalne życzenia…" />
          </div>

          <label className="flex items-start gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>
              Akceptuję{' '}
              <a href="/regulamin" className="underline hover:text-foreground" target="_blank" rel="noreferrer">
                regulamin
              </a>{' '}
              i{' '}
              <a href="/polityka-prywatnosci" className="underline hover:text-foreground" target="_blank" rel="noreferrer">
                politykę prywatności
              </a>
              . Potwierdzam, że mam prawo do użycia przesłanego logo. *
            </span>
          </label>

          <TurnstileWidget onToken={setCaptchaToken} />

          <Button type="submit" size="lg" loading={submitting} className="w-full gold-gradient border-0 text-white">
            <Send className="h-4 w-4" />
            Złóż zamówienie — {formatPln(estimate.total)} netto
          </Button>
          <p className="text-[11px] text-muted-foreground">
            Po złożeniu zamówienia otrzymasz e-mail z potwierdzeniem. Jeśli płatności online są włączone, przekierujemy Cię do Przelewy24.
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
