import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { FadeIn } from '@/components/ui/animate'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { HelpCircle } from 'lucide-react'

export const metadata = { title: 'FAQ' }

const FAQ_ITEMS = [
  {
    q: 'Jakie formaty plików akceptujecie?',
    a: 'Akceptujemy formaty: PNG, JPG, PDF, AI, SVG i EPS. Najlepszą jakość druku zapewniają pliki wektorowe (AI, SVG, EPS). W przypadku plików rastrowych (PNG, JPG) zalecamy rozdzielczość minimum 300 DPI.',
  },
  {
    q: 'Jaka jest minimalna ilość zamówienia?',
    a: 'Minimalna ilość zamówienia to 100 sztuk pierników z nadrukiem. Oferujemy pakiety: 100, 150, 200, 250 i 300 sztuk. Im większe zamówienie, tym niższa cena za sztukę.',
  },
  {
    q: 'Jaki jest czas realizacji?',
    a: 'Standardowy czas realizacji to 5–7 dni roboczych od momentu zatwierdzenia projektu graficznego. W przypadku pilnych zamówień prosimy o kontakt — postaramy się przyspieszyć realizację.',
  },
  {
    q: 'Jak wygląda papier cukrowy?',
    a: 'Papier cukrowy (opłatek) to cienki, jadalny arkusz wykonany z skrobi i cukru. Po nałożeniu na piernik staje się praktycznie niewidoczny — widoczny jest jedynie nadruk. Papier jest certyfikowany do kontaktu z żywnością i bezpieczny do spożycia.',
  },
  {
    q: 'Co jeśli moje logo nie jest w dobrej jakości?',
    a: 'Jeśli plik logo nie spełnia wymagań jakościowych, skontaktujemy się z Tobą mailowo w celu ustalenia odpowiedniego formatu lub przesłania poprawionej wersji. Nasz grafik może pomóc w przygotowaniu pliku do druku.',
  },
  {
    q: 'Czy mogę zamówić pierniki z różnymi logotypami?',
    a: 'Tak! Przy zamówieniu od 200 sztuk możesz przesłać kilka różnych logotypów. Skontaktuj się z nami, aby ustalić szczegóły.',
  },
  {
    q: 'Jaki jest koszt dostawy?',
    a: 'Koszt dostawy ustalany jest indywidualnie w zależności od wielkości zamówienia i adresu dostawy. Wysyłamy kurierem na terenie całej Polski.',
  },
  {
    q: 'Czy pierniki są odpowiednie dla alergików?',
    a: 'Pierniki mogą zawierać gluten, mleko, jajka i orzechy. Pełna lista alergenów jest dostępna na życzenie. Prosimy o kontakt w przypadku szczególnych wymagań dietetycznych.',
  },
]

export default function FaqPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-[700px] px-4 py-12">
        <FadeIn>
          <div className="flex items-center gap-3">
            <HelpCircle className="h-8 w-8 text-primary" />
            <h1 className="font-display text-3xl font-bold tracking-tight">Najczęściej zadawane pytania</h1>
          </div>
          <p className="mt-3 text-muted-foreground">
            Odpowiedzi na najważniejsze pytania dotyczące pierników z nadrukiem logo.
          </p>
        </FadeIn>

        <FadeIn delay={0.15}>
          <Accordion type="single" collapsible className="mt-8">
            {FAQ_ITEMS.map((item, i) => (
              <AccordionItem key={i} value={`faq-${i}`}>
                <AccordionTrigger className="text-left font-semibold">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </FadeIn>
      </main>
      <SiteFooter />
    </div>
  )
}
