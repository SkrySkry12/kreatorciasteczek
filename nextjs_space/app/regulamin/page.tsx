export const dynamic = 'force-dynamic'

import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { FadeIn } from '@/components/ui/animate'
import { getSettings, getPricingTiers } from '@/lib/settings'
import { BRAND_NAME } from '@/lib/constants'
import { ScrollText, AlertTriangle } from 'lucide-react'

export const metadata = { title: 'Regulamin' }

function isPlaceholder(v?: string) {
  return !v || v.trim() === '' || v.includes('[')
}

export default async function TermsPage() {
  const s = await getSettings()
  const tiers = await getPricingTiers()
  const seller = isPlaceholder(s.legalName) ? `${BRAND_NAME} (dane sprzedawcy w trakcie uzupełniania)` : s.legalName
  const notConfigured = isPlaceholder(s.legalName) || isPlaceholder(s.legalAddress) || isPlaceholder(s.nip)

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-[800px] px-4 py-12">
        <FadeIn>
          <div className="flex items-center gap-2 text-primary">
            <ScrollText className="h-7 w-7" />
            <h1 className="font-display text-3xl font-bold tracking-tight">Regulamin serwisu</h1>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">Warunki składania i realizacji zamówień pierników z nadrukiem.</p>
        </FadeIn>

        {notConfigured && (
          <div className="mt-6 flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <p>
              Dane sprzedawcy nie zostały jeszcze uzupełnione. Uzupełnij je w panelu administratora
              (zakładka <strong>Ustawienia</strong>) po wyborze formy działalności.
            </p>
          </div>
        )}

        <div className="mt-8 space-y-8 text-sm leading-relaxed text-foreground/90">
          <section>
            <h2 className="font-display text-xl font-semibold">§ 1. Postanowienia ogólne</h2>
            <p className="mt-2">Sprzedawcą i usługodawcą prowadzącym serwis jest:</p>
            <div className="mt-3 rounded-lg bg-muted p-4">
              <p><strong>{seller}</strong></p>
              {!isPlaceholder(s.legalForm) && <p>Forma prawna: {s.legalForm}</p>}
              {!isPlaceholder(s.legalAddress) && <p>Adres: {s.legalAddress}</p>}
              {!isPlaceholder(s.nip) && <p>NIP: {s.nip}</p>}
              {s.regon && !isPlaceholder(s.regon) && <p>REGON: {s.regon}</p>}
              <p className="mt-2">Kontakt: <span suppressHydrationWarning>{s.contactEmail}</span>{s.contactPhone && <>, <span suppressHydrationWarning>{s.contactPhone}</span></>}</p>
            </div>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">§ 2. Przedmiot zamówienia</h2>
            <p className="mt-2">
              Przedmiotem sprzedaży są pierniki (ciasteczka) z jadalnym nadrukiem wykonanym na papierze cukrowym,
              przygotowywane na indywidualne zamówienie na podstawie projektu graficznego przesłanego przez Klienta.
              Minimalna ilość zamówienia wynosi 100 sztuk.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">§ 3. Składanie zamówień</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-6">
              <li>Klient wybiera ilość pierników i przesyła plik z projektem nadruku (PNG, JPG, PDF, AI, SVG lub EPS).</li>
              <li>Następnie podaje dane do dostawy i składa zamówienie.</li>
              <li>Po złożeniu zamówienia Klient otrzymuje potwierdzenie na podany adres e-mail.</li>
              <li>Realizacja rozpoczyna się po zatwierdzeniu projektu i (jeśli dotyczy) zaksięgowaniu płatności.</li>
            </ol>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">§ 4. Ceny</h2>
            <p className="mt-2">Aktualne warianty i ceny:</p>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              {tiers.map((t) => (
                <li key={t.quantity}>{t.quantity} szt. — {t.price} zł</li>
              ))}
            </ul>
            <p className="mt-2 text-muted-foreground">Ceny podane w złotych (zł). Koszt dostawy ustalany jest indywidualnie w zależności od wielkości zamówienia.</p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">§ 5. Czas realizacji i dostawa</h2>
            <p className="mt-2">
              Standardowy czas realizacji wynosi {isPlaceholder(s.deliveryTime) ? '5–7 dni roboczych' : s.deliveryTime} od zatwierdzenia projektu.
              Wysyłka realizowana jest na terenie całej Polski za pośrednictwem firm kurierskich lub Poczty Polskiej.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">§ 6. Płatności</h2>
            <p className="mt-2">
              Dostępne formy płatności będą prezentowane podczas składania zamówienia. Obsługa płatności online
              (np. Stripe, Przelewy24) jest w przygotowaniu — do czasu jej uruchomienia szczegóły płatności ustalane są
              indywidualnie po złożeniu zamówienia.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">§ 7. Prawo odstąpienia od umowy</h2>
            <p className="mt-2">
              Zgodnie z art. 38 ustawy o prawach konsumenta, prawo odstąpienia od umowy zawartej na odległość nie przysługuje
              w odniesieniu do towarów nieprefabrykowanych, wyprodukowanych według specyfikacji konsumenta lub służących
              zaspokojeniu jego zindywidualizowanych potrzeb, a także towarów ulegających szybkiemu zepsuciu (produkty
              spożywcze). Pierniki z indywidualnym nadrukiem są produktem personalizowanym i spożywczym, dlatego nie podlegają
              zwrotowi po rozpoczęciu realizacji.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">§ 8. Reklamacje</h2>
            <p className="mt-2">
              Reklamacje dotyczące jakości produktu lub zgodności z zamówieniem prosimy zgłaszać na adres
              <span suppressHydrationWarning> {s.contactEmail}</span> w ciągu 14 dni od otrzymania przesyłki, dołączając zdjęcia
              i opis. Reklamacje rozpatrujemy w terminie do 14 dni.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">§ 9. Ochrona danych osobowych</h2>
            <p className="mt-2">
              Zasady przetwarzania danych osobowych opisane są w <a href="/polityka-prywatnosci" className="text-primary underline">Polityce prywatności</a>.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">§ 10. Postanowienia końcowe</h2>
            <p className="mt-2">
              W sprawach nieuregulowanych niniejszym regulaminem zastosowanie mają przepisy prawa polskiego, w szczególności
              Kodeksu cywilnego oraz ustawy o prawach konsumenta.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
