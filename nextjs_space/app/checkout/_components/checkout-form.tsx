'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useOrderStore } from '@/store/order-store'
import { toast } from 'sonner'
import { CreditCard, Truck, FileCheck, Package, Shapes } from 'lucide-react'
import { TurnstileWidget } from '@/components/turnstile'
import { moldLabel } from '@/lib/constants'
import { generateIdempotencyKey } from '@/lib/idempotency'

export function CheckoutForm() {
  const router = useRouter()
  const {
    quantity,
    moldShape,
    moldSurcharge,
    totalPrice,
    logoCloudPath,
    logoUploadToken,
    idempotencyKey: storedIdempotencyKey,
    logoFileName,
    logoContentType,
    notes,
    reset,
  } = useOrderStore()
  // Klucz idempotencji pochodzi z formularza /zamow (raz na jego otwarcie);
  // fallback generowany raz na mount checkout, gdyby store go nie miał.
  // Przy retry wysyłki klucz się nie zmienia — serwer deduplikuje zamówienie.
  const [fallbackIdempotencyKey] = useState(generateIdempotencyKey)
  const idempotencyKey = storedIdempotencyKey || fallbackIdempotencyKey
  const [submitting, setSubmitting] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')
  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    companyName: '',
    street: '',
    city: '',
    postalCode: '',
  })

  useEffect(() => {
    if (!logoCloudPath) {
      router.replace('/zamow')
    }
  }, [logoCloudPath, router])

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({ ...(prev ?? {}), [field]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.customerName || !form.customerEmail || !form.customerPhone || !form.street || !form.city || !form.postalCode) {
      toast.error('Proszę wypełnić wszystkie wymagane pola.')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          quantity,
          moldShape,
          captchaToken,
          totalPrice,
          logoCloudPath,
          logoUploadToken,
          idempotencyKey,
          logoFileName,
          logoContentType,
          notes,
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data?.error || 'Nie udało się złożyć zamówienia')
      }

      const data = await res.json()
      reset()
      // Jeśli skonfigurowano płatności online — przekieruj na bramkę Przelewy24.
      if (data?.redirectUrl) {
        window.location.href = data.redirectUrl
        return
      }
      router.push(`/checkout/potwierdzenie?order=${data?.orderNumber ?? ''}`)
    } catch (err: any) {
      console.error('Order error:', err)
      toast.error(err?.message || 'Wystąpił błąd. Spróbuj ponownie.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!logoCloudPath) return null

  return (
    <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-5">
      {/* Shipping form */}
      <div className="lg:col-span-3 space-y-6">
        <Card className="border-0 shadow-[var(--shadow-md)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-display">
              <Truck className="h-5 w-5 text-primary" />
              Dane dostawy
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="customerName">Imię i nazwisko *</Label>
                <Input id="customerName" required value={form.customerName} onChange={(e: any) => updateField('customerName', e.target?.value ?? '')} placeholder="Jan Kowalski" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="companyName">Firma (opcjonalnie)</Label>
                <Input id="companyName" value={form.companyName} onChange={(e: any) => updateField('companyName', e.target?.value ?? '')} placeholder="Nazwa firmy" />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="customerEmail">Email *</Label>
                <Input id="customerEmail" type="email" required value={form.customerEmail} onChange={(e: any) => updateField('customerEmail', e.target?.value ?? '')} placeholder="email@firma.pl" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customerPhone">Telefon *</Label>
                <Input id="customerPhone" type="tel" required value={form.customerPhone} onChange={(e: any) => updateField('customerPhone', e.target?.value ?? '')} placeholder="+48 123 456 789" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="street">Adres (ulica i numer) *</Label>
              <Input id="street" required value={form.street} onChange={(e: any) => updateField('street', e.target?.value ?? '')} placeholder="ul. Przykładowa 1/2" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="postalCode">Kod pocztowy *</Label>
                <Input id="postalCode" required value={form.postalCode} onChange={(e: any) => updateField('postalCode', e.target?.value ?? '')} placeholder="00-000" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="city">Miasto *</Label>
                <Input id="city" required value={form.city} onChange={(e: any) => updateField('city', e.target?.value ?? '')} placeholder="Warszawa" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Order summary */}
      <div className="lg:col-span-2">
        <Card className="sticky top-24 border-0 shadow-[var(--shadow-md)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-display">
              <Package className="h-5 w-5 text-primary" />
              Podsumowanie
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Pierniki z nadrukiem</span>
                <span className="font-medium">{quantity} szt.</span>
              </div>
              <div className="flex justify-between">
                <span className="flex items-center gap-1.5 text-muted-foreground"><Shapes className="h-4 w-4" />Foremka</span>
                <span className="font-medium">
                  {moldLabel(moldShape)}{moldSurcharge > 0 ? ` (+${moldSurcharge} zł)` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <FileCheck className="h-4 w-4 text-green-600" />
                <span className="truncate text-xs">{logoFileName}</span>
              </div>
              {notes && (
                <div className="rounded-md bg-muted p-2 text-xs text-muted-foreground">
                  <strong>Uwagi:</strong> {notes}
                </div>
              )}
            </div>

            <div className="border-t border-border pt-3">
              <div className="flex items-baseline justify-between">
                <span className="font-semibold">Razem</span>
                <span className="font-display text-2xl font-bold text-primary">{totalPrice} zł</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Cena netto. Koszt dostawy ustalany indywidualnie.</p>
            </div>

            <div className="space-y-2 pt-2">
              <TurnstileWidget onToken={setCaptchaToken} />
              <Button
                type="submit"
                loading={submitting}
                size="lg"
                className="w-full gold-gradient border-0 text-white"
              >
                <CreditCard className="mr-2 h-4 w-4" />
                Zamawiam i płacę
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Bezpieczna płatność online przez Przelewy24. Po złożeniu zamówienia
                nastąpi przekierowanie do płatności.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  )
}
