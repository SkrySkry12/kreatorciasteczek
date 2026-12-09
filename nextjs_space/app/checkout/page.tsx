import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { CheckoutForm } from './_components/checkout-form'
import { FadeIn } from '@/components/ui/animate'

export const metadata = { title: 'Kasa' }

export default function CheckoutPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-[900px] px-4 py-12">
        <FadeIn>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            Finalizacja zamówienia
          </h1>
          <p className="mt-2 text-muted-foreground">
            Uzupełnij dane dostawy i złóż zamówienie.
          </p>
        </FadeIn>
        <div className="mt-8">
          <CheckoutForm />
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
