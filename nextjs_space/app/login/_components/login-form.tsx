'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { LogIn } from 'lucide-react'
import Link from 'next/link'

export function LoginForm() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      })
      if (result?.error) {
        toast.error('Nieprawidłowy email lub hasło.')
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
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" required value={email} onChange={(e: any) => setEmail(e.target?.value ?? '')} placeholder="admin@ciachokreator.pl" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Hasło</Label>
        <Input id="password" type="password" required value={password} onChange={(e: any) => setPassword(e.target?.value ?? '')} />
      </div>
      <Button type="submit" loading={loading} className="w-full">
        <LogIn className="mr-2 h-4 w-4" />
        Zaloguj się
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Nie masz konta? <Link href="/signup" className="text-primary hover:underline">Załóż konto</Link>
      </p>
    </form>
  )
}
