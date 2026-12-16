'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import { Send } from 'lucide-react'
import { TurnstileWidget } from '@/components/turnstile'

export function ContactForm() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [submitting, setSubmitting] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({ ...(prev ?? {}), [field]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name || !form.email || !form.subject || !form.message) {
      toast.error('Proszę wypełnić wszystkie pola.')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, captchaToken }),
      })
      if (!res.ok) throw new Error('Błąd wysyłania')
      toast.success('Wiadomość wysłana! Odpowiemy najszybciej jak to możliwe.')
      setForm({ name: '', email: '', subject: '', message: '' })
    } catch (err: any) {
      console.error(err)
      toast.error('Nie udało się wysłać wiadomości. Spróbuj ponownie.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="border-0 shadow-[var(--shadow-md)]">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-display">
          <Send className="h-5 w-5 text-primary" />
          Formularz kontaktowy
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Imię i nazwisko *</Label>
              <Input id="name" required value={form.name} onChange={(e: any) => updateField('name', e.target?.value ?? '')} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input id="email" type="email" required value={form.email} onChange={(e: any) => updateField('email', e.target?.value ?? '')} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="subject">Temat *</Label>
            <Input id="subject" required value={form.subject} onChange={(e: any) => updateField('subject', e.target?.value ?? '')} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="message">Wiadomość *</Label>
            <Textarea id="message" rows={5} required value={form.message} onChange={(e: any) => updateField('message', e.target?.value ?? '')} />
          </div>
          <TurnstileWidget onToken={setCaptchaToken} />
          <Button type="submit" loading={submitting} className="w-full">
            <Send className="mr-2 h-4 w-4" />
            Wyślij wiadomość
          </Button>
          <p className="text-xs text-muted-foreground">Twoje dane będą wykorzystane wyłącznie w celu odpowiedzi na Twoje zapytanie.</p>
        </form>
      </CardContent>
    </Card>
  )
}
