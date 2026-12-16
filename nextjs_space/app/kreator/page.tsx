import type { Viewport } from 'next'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { FadeIn } from '@/components/ui/animate'
import { CookieCreator } from '@/components/kreator/CookieCreator'

export const metadata = {
  title: 'Kreator 3D — zaprojektuj piernik z logo',
  description:
    'Wybierz kształt piernika, dodaj logo i zobacz podgląd 3D. Wycena na żywo, 12 kształtów, jadalna naklejka 6×6 cm.',
}

// Blokada przybliżania strony na telefonie tylko w kreatorze:
// pinch ma przybliżać model 3D (touch-action: none na canvasie), a nie zoomować stronę.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#8B6914',
}

export default function KreatorPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-[1200px] px-4 py-8 md:py-12">
        <FadeIn>
          <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">
            Kreator <span className="text-primary">3D</span> — zaprojektuj swój piernik
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Wybierz kształt, prześlij logo i obróć model, żeby zobaczyć efekt z każdej strony.
            Koszt aktualizuje się na bieżąco.
          </p>
        </FadeIn>
        <div className="mt-8">
          <CookieCreator />
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
