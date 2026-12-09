export const dynamic = 'force-dynamic'

import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { FadeIn } from '@/components/ui/animate'
import { getSettings } from '@/lib/settings'
import { BRAND_NAME } from '@/lib/constants'
import { ShieldCheck, AlertTriangle } from 'lucide-react'

export const metadata = { title: 'Polityka prywatności' }

function isPlaceholder(v?: string) {
  return !v || v.trim() === '' || v.includes('[')
}

export default async function PrivacyPolicyPage() {
  const s = await getSettings()
  const admin = isPlaceholder(s.legalName) ? `${BRAND_NAME} (dane administratora w trakcie uzupełniania)` : s.legalName
  const notConfigured = isPlaceholder(s.legalName) || isPlaceholder(s.legalAddress) || isPlaceholder(s.nip)

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-[800px] px-4 py-12">
        <FadeIn>
          <div className="flex items-center gap-2 text-primary">
            <ShieldCheck className="h-7 w-7" />
            <h1 className="font-display text-3xl font-bold tracking-tight">Polityka prywatności</h1>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Zasady przetwarzania danych osobowych zgodnie z RODO (Rozporządzenie UE 2016/679).
          </p>
        </FadeIn>

        {notConfigured && (
          <div className="mt-6 flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <p>
              Dane administratora danych nie zostały jeszcze uzupełnione. Uzupełnij je w panelu administratora
              (zakładka <strong>Ustawienia</strong>) po wyborze formy działalności (spółka / działalność gospodarcza / istniejąca piekarnia).
            </p>
          </div>
        )}

        <div className="prose-legal mt-8 space-y-8 text-sm leading-relaxed text-foreground/90">
          <section>
            <h2 className="font-display text-xl font-semibold">1. Administrator danych osobowych</h2>
            <p className="mt-2">Administratorem Twoich danych osobowych jest:</p>
            <div className="mt-3 rounded-lg bg-muted p-4">
              <p><strong>{admin}</strong></p>
              {!isPlaceholder(s.legalForm) && <p>Forma prawna: {s.legalForm}</p>}
              {!isPlaceholder(s.legalAddress) && <p>Adres: {s.legalAddress}</p>}
              {!isPlaceholder(s.nip) && <p>NIP: {s.nip}</p>}
              {s.regon && !isPlaceholder(s.regon) && <p>REGON: {s.regon}</p>}
              <p className="mt-2">
                Kontakt: <span suppressHydrationWarning>{s.contactEmail}</span>
                {s.contactPhone && <>, <span suppressHydrationWarning>{s.contactPhone}</span></>}
              </p>
            </div>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">2. Jakie dane przetwarzamy</h2>
            <p className="mt-2">W związku z realizacją zamówień i obsługą klienta przetwarzamy:</p>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              <li>imię i nazwisko,</li>
              <li>adres e-mail i numer telefonu,</li>
              <li>adres dostawy,</li>
              <li>opcjonalnie nazwę firmy,</li>
              <li>przesłane pliki graficzne (logo, projekt nadruku),</li>
              <li>treść wiadomości przesłanych przez formularz kontaktowy.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">3. Cele i podstawy prawne przetwarzania</h2>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              <li><strong>Realizacja zamówienia</strong> — art. 6 ust. 1 lit. b RODO (wykonanie umowy).</li>
              <li><strong>Obowiązki księgowe i podatkowe</strong> — art. 6 ust. 1 lit. c RODO (obowiązek prawny).</li>
              <li><strong>Obsługa zapytań kontaktowych</strong> — art. 6 ust. 1 lit. f RODO (prawnie uzasadniony interes).</li>
              <li><strong>Ewentualne dochodzenie roszczeń</strong> — art. 6 ust. 1 lit. f RODO.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">4. Okres przechowywania danych</h2>
            <p className="mt-2">
              Dane związane z zamówieniami przechowujemy przez okres niezbędny do realizacji umowy oraz przez czas wynikający
              z przepisów podatkowych (co do zasady 5 lat od końca roku, w którym wystawiono dokument księgowy). Wiadomości
              z formularza kontaktowego przechowujemy do czasu załatwienia sprawy i przez okres przedawnienia roszczeń.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">5. Odbiorcy danych</h2>
            <p className="mt-2">
              Dane mogą być przekazywane podmiotom wspierającym nas w działalności: firmom kurierskim i pocztowym (dostawa),
              dostawcy hostingu i usług IT, biuru rachunkowemu oraz operatorom płatności — wyłącznie w zakresie niezbędnym
              do wykonania usługi.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">6. Twoje prawa</h2>
            <p className="mt-2">Przysługuje Ci prawo do:</p>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              <li>dostępu do swoich danych i otrzymania ich kopii,</li>
              <li>sprostowania (poprawiania) danych,</li>
              <li>usunięcia danych,</li>
              <li>ograniczenia przetwarzania,</li>
              <li>przenoszenia danych,</li>
              <li>wniesienia sprzeciwu wobec przetwarzania,</li>
              <li>wniesienia skargi do Prezesa Urzędu Ochrony Danych Osobowych (PUODO).</li>
            </ul>
            <p className="mt-2">W sprawach dotyczących danych osobowych skontaktuj się z nami pod adresem <span suppressHydrationWarning>{s.contactEmail}</span>.</p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">7. Pliki cookies</h2>
            <p className="mt-2">
              Serwis może wykorzystywać pliki cookies niezbędne do poprawnego działania strony oraz do celów analitycznych.
              Możesz zarządzać cookies w ustawieniach swojej przeglądarki.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">8. Zmiany polityki prywatności</h2>
            <p className="mt-2">
              Zastrzegamy sobie prawo do aktualizacji niniejszej polityki. Aktualna wersja jest zawsze dostępna na tej stronie.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
