import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { OrderForm } from './_components/order-form'
import { FadeIn } from '@/components/ui/animate'

export const metadata = { title: 'Zamów pierniki z logo' }

export default function OrderPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-[800px] px-4 py-12">
        <FadeIn>
          <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">
            Zamów pierniki z <span className="text-primary">Twoim logo</span>
          </h1>
          <p className="mt-2 text-muted-foreground">
            Wybierz ilość, prześlij logo i złóż zamówienie. To proste!
          </p>
        </FadeIn>
        <div className="mt-8">
          <OrderForm />
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
