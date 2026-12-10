export const dynamic = 'force-dynamic'

import Image from 'next/image'
import Link from 'next/link'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { FadeIn, SlideIn, Stagger, StaggerItem } from '@/components/ui/animate'
import {
  Upload, Package, Truck, Printer, ShieldCheck, Clock, Star, ChevronRight,
  HelpCircle, Heart, Cake, Building2, PartyPopper, Sparkles,
} from 'lucide-react'
import { IMAGES, BRAND_TAGLINE } from '@/lib/constants'
import { getPricingTiers } from '@/lib/settings'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'

const STEPS = [
  { icon: Upload, title: 'Prześlij projekt', desc: 'Dodaj logo, zdjęcie lub grafikę — PNG, JPG, PDF, AI, SVG lub EPS.' },
  { icon: Printer, title: 'Drukujemy na słodko', desc: 'Twój nadruk trafia na jadalny papier cukrowy w pełnym kolorze.' },
  { icon: Truck, title: 'Odbierasz pierniki', desc: 'Realizacja 5–7 dni roboczych, wysyłka na terenie całej Polski.' },
]

const OCCASIONS = [
  { icon: Heart, img: IMAGES.wedding, title: 'Wesela i śluby', desc: 'Pierniki z monogramem Pary Młodej lub datą — piękne podziękowania dla gości.' },
  { icon: Cake, img: IMAGES.birthday, title: 'Urodziny i imprezy', desc: 'Urodziny, chrzciny, komunie, roczek — słodki akcent z imieniem lub motywem.' },
  { icon: Building2, img: IMAGES.corporate, title: 'Firmy i eventy', desc: 'Logo marki na piernikach — upominki, konferencje i promocje, które zapadają w pamięć.' },
]

const ADVANTAGES = [
  { icon: Printer, title: 'Jadalny papier cukrowy', desc: 'Certyfikowane barwniki spożywcze, bezpieczne i smaczne.' },
  { icon: Star, title: 'Wysoka jakość druku', desc: 'Pełny kolor i ostry detal — Twój projekt wygląda idealnie.' },
  { icon: ShieldCheck, title: 'Już od 100 sztuk', desc: 'Niski próg zamówienia — idealny na małe i duże okazje.' },
  { icon: Clock, title: 'Realizacja 5–7 dni', desc: 'Szybka produkcja i wysyłka w całej Polsce.' },
]

const FAQ_PREVIEW = [
  { q: 'Co można umieścić na pierniku?', a: 'Logo firmy, monogram Pary Młodej, zdjęcie, imię, datę lub dowolną grafikę — wszystko w pełnym kolorze na jadalnym papierze cukrowym.' },
  { q: 'Jaka jest minimalna ilość zamówienia?', a: 'Minimalna ilość to 100 sztuk pierników z nadrukiem.' },
  { q: 'Jaki jest czas realizacji?', a: 'Standardowy czas realizacji to 5–7 dni roboczych od zatwierdzenia projektu.' },
]

export default async function HomePage() {
  const tiers = await getPricingTiers()

  return (
    <div className="min-h-screen">
      <SiteHeader />

      {/* HERO */}
      <section className="hero-gradient relative overflow-hidden">
        <div className="absolute inset-0 opacity-25">
          <Image src={IMAGES.hero} alt="Pierniki z jadalnym nadrukiem" fill className="object-cover" unoptimized priority />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
        <span className="pointer-events-none absolute bottom-3 right-3 z-10 rounded-md bg-black/45 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-sm">Zdjęcia poglądowe</span>
        <div className="relative mx-auto max-w-[1200px] px-4 py-24 md:py-36">
          <FadeIn>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-1.5 text-sm font-medium text-white backdrop-blur-sm">
              <Sparkles className="h-4 w-4 text-amber-300" /> {BRAND_TAGLINE}
            </span>
            <h1 className="mt-5 font-display text-4xl font-bold tracking-tight text-white md:text-6xl">
              Twój nadruk <span className="text-amber-400">na słodko</span><br className="hidden md:block" /> na każdą okazję
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/85 md:text-xl">
              Pierniki z jadalnym nadrukiem na papierze cukrowym — na wesela, urodziny, chrzciny, komunie oraz eventy i prezenty firmowe. Słodko, elegancko i z Twoim motywem.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link href="/zamow">
                <Button size="lg" className="gold-gradient border-0 text-white shadow-lg hover:shadow-xl">
                  Zamów teraz <ChevronRight className="ml-1 h-5 w-5" />
                </Button>
              </Link>
              <Link href="/faq">
                <Button size="lg" variant="glass-dark">Dowiedz się więcej</Button>
              </Link>
            </div>
          </FadeIn>

          <FadeIn delay={0.3}>
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-4 text-sm text-white/70">
              {tiers.map((opt) => (
                <div key={opt.quantity} className="text-center">
                  <div className="text-2xl font-bold text-amber-400">{opt.quantity}</div>
                  <div>szt. od {opt.price} zł</div>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* OCCASIONS */}
      <section className="bg-background py-20">
        <div className="mx-auto max-w-[1200px] px-4">
          <FadeIn>
            <div className="flex items-center justify-center gap-2 text-primary">
              <PartyPopper className="h-6 w-6" />
              <h2 className="font-display text-3xl font-bold tracking-tight md:text-4xl">Na każdą okazję</h2>
            </div>
            <p className="mx-auto mt-3 max-w-xl text-center text-muted-foreground">
              Jeden słodki pomysł, nieograniczone zastosowania — od najważniejszych uroczystości po firmowe eventy.
            </p>
          </FadeIn>

          <Stagger className="mt-12 grid gap-8 md:grid-cols-3" staggerDelay={0.15}>
            {OCCASIONS.map((o) => (
              <StaggerItem key={o.title}>
                <Card className="group overflow-hidden border-0 shadow-[var(--shadow-md)] transition-shadow hover:shadow-[var(--shadow-lg)]">
                  <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                    <Image src={o.img} alt={o.title} fill className="object-cover transition-transform duration-slow group-hover:scale-105" unoptimized />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                    <div className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-primary shadow">
                      <o.icon className="h-5 w-5" />
                    </div>
                    <span className="pointer-events-none absolute bottom-2 right-2 z-10 rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">Zdjęcie poglądowe</span>
                  </div>
                  <CardContent className="p-6">
                    <h3 className="font-display text-xl font-semibold">{o.title}</h3>
                    <p className="mt-2 text-sm text-muted-foreground">{o.desc}</p>
                  </CardContent>
                </Card>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="bg-muted/40 py-20">
        <div className="mx-auto max-w-[1200px] px-4">
          <FadeIn>
            <h2 className="text-center font-display text-3xl font-bold tracking-tight md:text-4xl">Jak to działa?</h2>
            <p className="mx-auto mt-3 max-w-lg text-center text-muted-foreground">Zamówienie pierników z nadrukiem to tylko 3 proste kroki.</p>
          </FadeIn>

          <Stagger className="mt-12 grid gap-8 md:grid-cols-3" staggerDelay={0.15}>
            {STEPS.map((step, i) => (
              <StaggerItem key={step.title}>
                <Card className="relative overflow-hidden border-0 bg-background shadow-[var(--shadow-md)] transition-shadow hover:shadow-[var(--shadow-lg)]">
                  <CardContent className="flex flex-col items-center p-8 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <step.icon className="h-7 w-7" />
                    </div>
                    <span className="mt-1 text-xs font-bold text-primary">Krok {i + 1}</span>
                    <h3 className="mt-3 font-display text-xl font-semibold">{step.title}</h3>
                    <p className="mt-2 text-sm text-muted-foreground">{step.desc}</p>
                  </CardContent>
                </Card>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* PRODUCT SHOWCASE */}
      <section className="bg-background py-20">
        <div className="mx-auto max-w-[1200px] px-4">
          <div className="grid items-center gap-12 md:grid-cols-2">
            <SlideIn from="left">
              <div className="relative aspect-square overflow-hidden rounded-2xl bg-muted shadow-[var(--shadow-lg)]">
                <Image src={IMAGES.product} alt="Piernik z nadrukiem — zbliżenie" fill className="object-cover" unoptimized />
                <span className="pointer-events-none absolute bottom-2 right-2 z-10 rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">Zdjęcie poglądowe</span>
              </div>
            </SlideIn>
            <SlideIn from="right">
              <h2 className="font-display text-3xl font-bold tracking-tight md:text-4xl">Dlaczego nasze pierniki?</h2>
              <p className="mt-3 text-muted-foreground">Łączą smak tradycyjnego piernika z nowoczesnym, pełnokolorowym nadrukiem Twojego projektu.</p>
              <div className="mt-8 grid gap-6 sm:grid-cols-2">
                {ADVANTAGES.map((adv) => (
                  <div key={adv.title} className="flex gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <adv.icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="font-semibold">{adv.title}</h4>
                      <p className="mt-0.5 text-sm text-muted-foreground">{adv.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </SlideIn>
          </div>
        </div>
      </section>

      {/* GALLERY */}
      <section className="bg-muted/40 py-20">
        <div className="mx-auto max-w-[1200px] px-4">
          <FadeIn>
            <h2 className="text-center font-display text-3xl font-bold tracking-tight md:text-4xl">Galeria</h2>
            <p className="mx-auto mt-3 max-w-lg text-center text-muted-foreground">Zobacz, jak wyglądają pierniki z nadrukiem w akcji.</p>
          </FadeIn>

          <Stagger className="mt-12 grid gap-6 md:grid-cols-3" staggerDelay={0.1}>
            {[IMAGES.packaging, IMAGES.gallery1, IMAGES.gallery2].map((src, i) => (
              <StaggerItem key={src}>
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-muted shadow-[var(--shadow-md)] transition-shadow hover:shadow-[var(--shadow-lg)]">
                  <Image src={src} alt={`Galeria pierników z nadrukiem ${i + 1}`} fill className="object-cover transition-transform duration-slow hover:scale-105" unoptimized />
                  <span className="pointer-events-none absolute bottom-2 right-2 z-10 rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">Zdjęcie poglądowe</span>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* FAQ PREVIEW */}
      <section className="bg-background py-20">
        <div className="mx-auto max-w-[700px] px-4">
          <FadeIn>
            <div className="flex items-center justify-center gap-2 text-primary">
              <HelpCircle className="h-6 w-6" />
              <h2 className="font-display text-3xl font-bold tracking-tight">FAQ</h2>
            </div>
          </FadeIn>

          <FadeIn delay={0.15}>
            <Accordion type="single" collapsible className="mt-8">
              {FAQ_PREVIEW.map((item, i) => (
                <AccordionItem key={i} value={`faq-${i}`}>
                  <AccordionTrigger className="text-left font-semibold">{item.q}</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">{item.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </FadeIn>

          <div className="mt-6 text-center">
            <Link href="/faq"><Button variant="outline">Więcej pytań i odpowiedzi</Button></Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="hero-gradient py-20">
        <div className="mx-auto max-w-[1200px] px-4 text-center">
          <FadeIn>
            <h2 className="font-display text-3xl font-bold tracking-tight text-white md:text-4xl">Gotowy na słodki akcent?</h2>
            <p className="mx-auto mt-4 max-w-md text-white/80">Złóż zamówienie już dziś i otrzymaj unikalne pierniki z Twoim nadrukiem — na wesele, urodziny lub firmowy event.</p>
            <Link href="/zamow">
              <Button size="lg" className="gold-gradient mt-8 border-0 text-white shadow-lg hover:shadow-xl">
                Zamów teraz <ChevronRight className="ml-1 h-5 w-5" />
              </Button>
            </Link>
          </FadeIn>
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}
