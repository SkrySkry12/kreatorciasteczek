'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { UserPlus } from 'lucide-react'
import Link from 'next/link'
import { TurnstileWidget } from '@/components/turnstile'

export function SignupForm() {
  const router = useRouter()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({ ...(prev ?? {}), [field]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if ((form.password?.length ?? 0) < 8) {
      toast.error('Hasło musi mieć minimum 8 znaków.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, captchaToken }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data?.error || 'Nie udało się utworzyć konta.')
        return
      }
      const result = await signIn('credentials', {
        email: form.email,
        password: form.password,
        redirect: false,
      })
      if (result?.error) {
        router.push('/login')
      } else {
        router.replace('/admin')
      }
    } catch (err: any) {
      console.error(err)
      toast.error('Wystąpił błąd. Spróbuj ponownie.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Imię</Label>
        <Input id="name" required value={form.name} onChange={(e: any) => updateField('name', e.target?.value ?? '')} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" required value={form.email} onChange={(e: any) => updateField('email', e.target?.value ?? '')} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Hasło</Label>
        <Input id="password" type="password" required minLength={8} value={form.password} onChange={(e: any) => updateField('password', e.target?.value ?? '')} />
      </div>
      <TurnstileWidget onToken={setCaptchaToken} />
      <Button type="submit" loading={loading} className="w-full">
        <UserPlus className="mr-2 h-4 w-4" />
        Załóż konto
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Masz już konto? <Link href="/login" className="text-primary hover:underline">Zaloguj się</Link>
      </p>
    </form>
  )
}
