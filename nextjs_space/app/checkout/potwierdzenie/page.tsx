import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { Card, CardContent } from '@/components/ui/card'
import { FadeIn } from '@/components/ui/animate'
import { CheckCircle, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Zamówienie przyjęte' }

export default async function ConfirmationPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>
}) {
  const { order } = await searchParams

  let paid = false
  if (order) {
    try {
      const rec = await prisma.order.findUnique({
        where: { orderNumber: order },
        select: { paymentStatus: true },
      })
      paid = rec?.paymentStatus === 'PAID'
    } catch {}
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-[600px] px-4 py-20">
        <FadeIn>
          <Card className="border-0 shadow-[var(--shadow-lg)] text-center">
            <CardContent className="flex flex-col items-center p-10">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-600 dark:bg-green-900/30">
                <CheckCircle className="h-8 w-8" />
              </div>
              <h1 className="mt-6 font-display text-2xl font-bold tracking-tight">
                {paid ? 'Płatność potwierdzona!' : 'Zamówienie przyjęte!'}
              </h1>
              <p className="mt-3 text-muted-foreground">
                {paid
                  ? 'Dziękujemy! Płatność została zaksięgowana, a potwierdzenie wysłaliśmy na Twój adres email.'
                  : 'Dziękujemy za złożenie zamówienia. Potwierdzenie zostało wysłane na podany adres email.'}
              </p>
              {order && (
                <div className="mt-4 rounded-lg bg-primary/5 px-4 py-2">
                  <span className="text-sm text-muted-foreground">Numer zamówienia:</span>
                  <div className="font-mono text-lg font-bold text-primary">{order}</div>
                </div>
              )}
              <p className="mt-4 text-sm text-muted-foreground">
                {paid
                  ? 'Skontaktujemy się z Tobą w celu potwierdzenia szczegółów realizacji i dostawy.'
                  : 'Skontaktujemy się z Tobą w celu potwierdzenia szczegółów. Jeśli płatność nie została jeszcze zaksięgowana, może to potrwać chwilę.'}
              </p>
              <Link href="/" className="mt-6">
                <Button variant="outline">
                  Wróć na stronę główną
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </FadeIn>
      </main>
      <SiteFooter />
    </div>
  )
}
