import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { FadeIn } from '@/components/ui/animate'
import { Mail, Phone, MapPin } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { ContactForm } from './_components/contact-form'
import { getSettings } from '@/lib/settings'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Kontakt' }

export default async function ContactPage() {
  const settings = await getSettings()
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-[900px] px-4 py-12">
        <FadeIn>
          <h1 className="font-display text-3xl font-bold tracking-tight">Kontakt</h1>
          <p className="mt-2 text-muted-foreground">
            Masz pytania? Napisz do nas — odpowiemy najszybciej jak to możliwe.
          </p>
        </FadeIn>

        <div className="mt-8 grid gap-8 md:grid-cols-5">
          <div className="md:col-span-3">
            <ContactForm />
          </div>
          <div className="md:col-span-2 space-y-4">
            <FadeIn delay={0.1}>
              <Card className="border-0 shadow-[var(--shadow-md)]">
                <CardContent className="flex items-center gap-3 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Mail className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Email</p>
                    <p className="text-sm text-muted-foreground" suppressHydrationWarning>{settings.contactEmail}</p>
                  </div>
                </CardContent>
              </Card>
            </FadeIn>
            <FadeIn delay={0.2}>
              <Card className="border-0 shadow-[var(--shadow-md)]">
                <CardContent className="flex items-center gap-3 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Phone className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Telefon</p>
                    <p className="text-sm text-muted-foreground" suppressHydrationWarning>{settings.contactPhone}</p>
                  </div>
                </CardContent>
              </Card>
            </FadeIn>
            <FadeIn delay={0.3}>
              <Card className="border-0 shadow-[var(--shadow-md)]">
                <CardContent className="flex items-center gap-3 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Adres</p>
                    <p className="text-sm text-muted-foreground">Polska — wysyłka na terenie całego kraju</p>
                  </div>
                </CardContent>
              </Card>
            </FadeIn>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
