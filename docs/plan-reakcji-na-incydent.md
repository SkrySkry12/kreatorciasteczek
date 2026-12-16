# Plan reakcji na incydent bezpieczeństwa — ciachokreator.pl

> Dokument operacyjny na wypadek incydentu (wyciek danych, przejęcie konta,
> ujawnienie sekretów, nieautoryzowany dostęp do panelu/bazy/storage).
> **Nie wpisuj do tego pliku żadnych sekretów, haseł ani kluczy** — tylko
> nazwy zmiennych i miejsca, w których się je zmienia.
>
> Ostatni przegląd: `[RRRR-MM-DD]` · Właściciel dokumentu: `[imię i nazwisko]`

## 1. Kontakty (uzupełnić przed publikacją)

| Rola / podmiot | Kontakt | Uwagi |
|---|---|---|
| Właściciel / administrator danych | `[imię, telefon, e-mail]` | Decyduje o zgłoszeniach i komunikacji |
| Osoba techniczna (backup) | `[imię, telefon, e-mail]` | Gdy właściciel niedostępny |
| Hosting VPS / panel Coolify | `[dostawca, adres panelu, telefon/e-mail wsparcia]` | Np. MatHost; dane logowania tylko w menedżerze haseł |
| Rejestrator domeny / DNS | `[dostawca, kontakt]` | ciachokreator.pl i subdomeny |
| Przelewy24 | `[telefon/e-mail wsparcia, nr merchanta — bez kluczy]` | Incydenty płatnicze |
| Dostawca poczty (SMTP) | `[dostawca, kontakt]` | |
| Storage plików (S3 / odpowiednik) | `[dostawca, kontakt]` | Pliki logo klientów |
| UODO | Zgłoszenie naruszenia: formularz na stronie UODO / biznes.gov.pl | Termin: **72 h** od stwierdzenia naruszenia (art. 33 RODO), jeśli może powodować ryzyko dla osób |
| CERT Polska (opcjonalnie) | cert.pl — zgłoszenie incydentu | Pomoc przy poważnych incydentach |

## 2. Zasady ogólne

1. **Najpierw powstrzymaj, potem wyjaśniaj.** Odcięcie ruchu / rotacja
   sekretów ma pierwszeństwo przed ustalaniem przyczyny.
2. **Nie kasuj dowodów.** Logi, snapshot bazy i kopie plików zachowaj przed
   czyszczeniem; pracuj na kopiach.
3. **Zapisuj przebieg.** Godziny, decyzje, kto co zrobił — przyda się do
   zgłoszenia do UODO i raportu po incydencie (szablon w pkt 9).
4. **Komunikuj fakty, nie przypuszczenia.** Klientom i organom podawaj tylko
   potwierdzony zakres; aktualizuj informacje, gdy zakres się zmieni.
5. **Sekrety zmieniaj z bezpiecznego urządzenia** i zapisuj wyłącznie
   w menedżerze haseł / zmiennych środowiskowych Coolify — nigdy w repo,
   czacie ani tym dokumencie.

## 3. Wykrycie i wstępna ocena (pierwsza godzina)

- [ ] Zapisz: kiedy i jak wykryto incydent, objawy (np. obce logowania,
      zmienione ceny/ustawienia, alert gitleaks, wiadomość od klienta).
- [ ] Sprawdź źródła: logi aplikacji w Coolify (logger z redakcją danych),
      audit log admina w bazie (tabela `AuditLog` — zmiany ustawień/cennika),
      logi hostingu, historia commitów i alerty GitHub (secret scanning,
      Dependabot).
- [ ] Oceń wagę:
  - **Krytyczna** — wyciek bazy/danych klientów, przejęcie admina lub VPS,
    ujawnienie sekretów produkcyjnych.
  - **Wysoka** — nieautoryzowana zmiana treści/cen, dostęp do plików logo,
    podejrzane zamówienia/płatności.
  - **Średnia/niska** — skanowanie, próby logowania bez powodzenia,
    podatność bez oznak wykorzystania.
- [ ] Przy wadze krytycznej/wysokiej przejdź od razu do pkt 4–6.

## 4. Powstrzymanie

- [ ] Odłącz ruch, jeśli atak trwa: zatrzymaj aplikację / włącz tryb
      konserwacji w Coolify albo regułę blokującą w Traefik; w razie potrzeby
      zmień rekord DNS na stronę informacyjną.
- [ ] Zabezpiecz dowody **przed** restartem/czyszczeniem: eksport logów
      Coolify, snapshot/kopia bazy, lista plików w storage, zrzut audit logu.
- [ ] Zablokuj podejrzane konta i sesje (pkt 6), odetnij podejrzane adresy IP
      w firewallu hostingu, jeśli to bezpieczne.
- [ ] Jeśli podejrzewasz przejęcie VPS: nie ufaj tej maszynie — planuj
      odtworzenie na czystym serwerze (pkt 8), a stary zachowaj do analizy.

## 5. Rotacja sekretów

Zmień **wszystkie** sekrety, do których atakujący mógł mieć dostęp; przy
wycieku `.env` lub bazy przyjmij, że miał dostęp do wszystkich. Nowe
wartości ustawiaj tylko w zmiennych środowiskowych Coolify (i menedżerze
haseł), potem zrestartuj aplikację.

- [ ] Sekret sesji NextAuth/Auth (`AUTH_SECRET` / `NEXTAUTH_SECRET`) —
      zmiana unieważnia wszystkie aktywne sesje JWT.
- [ ] Hasło bazy danych (`DATABASE_URL`) — zmiana po stronie bazy i w Coolify.
- [ ] Klucze storage S3 / odpowiednika — unieważnij stare, wydaj nowe
      z minimalnymi uprawnieniami.
- [ ] Przelewy24: klucz CRC i klucz API — rotacja w panelu P24; powiadom P24,
      jeśli incydent dotyczy płatności.
- [ ] Hasło SMTP / klucz dostawcy poczty.
- [ ] Sekret Cloudflare Turnstile (captcha).
- [ ] Klucz API platformy zewnętrznej, jeśli używany (np. `ABACUSAI_API_KEY`).
- [ ] Hasła: panel Coolify, root/SSH VPS, panel hostingu, konto GitHub
      (w tym tokeny i klucze SSH/deploy keys), rejestrator domeny.
- [ ] Sprawdź, czy stare sekrety nie zostały w historii gita; jeśli tak —
      repo prywatne, purge historii albo nowe repo, a sekrety i tak rotuj
      (usunięcie z historii nie cofa ujawnienia).

## 6. Konta i dostępy

- [ ] Reset hasła administratora (silne, unikalne; włącz 2FA, gdzie dostępne).
- [ ] Przegląd użytkowników w bazie: role, konta testowe/obce — usuń lub
      zablokuj; sprawdź audit log pod kątem zmian wykonanych przez te konta.
- [ ] Przegląd dostępów: współpracownicy GitHub, Coolify, hosting, DNS,
      P24, storage — odbierz zbędne uprawnienia.
- [ ] Wymuś reset haseł użytkowników, jeśli hashe haseł mogły wyciec;
      poinformuj ich o tym w komunikacji z pkt 7.

## 7. Zakres wycieku i powiadomienia

- [ ] Ustal zakres: które zamówienia, dane osobowe (imię, e-mail, adres,
      telefon, pliki logo), konta i okres czasu mogły być objęte; opieraj się
      na logach pobrań/zapytań i audit logu, nie na domysłach.
- [ ] **UODO:** jeśli naruszenie może powodować ryzyko dla praw i wolności
      osób — zgłoszenie w ciągu **72 h** od stwierdzenia (art. 33 RODO).
      Jeśli po 72 h, dołącz wyjaśnienie opóźnienia. Zgłoszenie zawiera m.in.
      charakter naruszenia, kategorie i przybliżoną liczbę osób/rekordów,
      możliwe konsekwencje i podjęte środki.
- [ ] **Osoby, których dane wyciekły:** jeśli ryzyko jest wysokie —
      powiadom je bez zbędnej zwłoki, prostym językiem (art. 34 RODO):
      co się stało, jakie dane, co robimy, co mogą zrobić sami
      (np. zmiana hasła, ostrożność wobec phishingu), kontakt.
- [ ] **Przelewy24:** powiadom, jeśli incydent dotyczy transakcji, kluczy
      lub danych płatniczych.
- [ ] **Hosting/dostawcy:** zgłoś, jeśli incydent dotyczy ich infrastruktury
      albo potrzebujesz logów spoza aplikacji.
- [ ] Zachowaj kopie wszystkich powiadomień wraz z datami wysyłki.

## 8. Odtworzenie usługi

- [ ] Deploy wyłącznie z przejrzanej gałęzi kodu (po usunięciu podatności /
      sekretów z repo); zweryfikuj zmienne środowiskowe w Coolify.
- [ ] Bazę przywróć z backupu **sprzed** incydentu, jeśli integralność
      bieżącej jest wątpliwa; zweryfikuj zamówienia z okresu po backupie
      (np. z potwierdzeniami P24 i e-mailami) i uzupełnij ręcznie.
- [ ] Sprawdź pliki w storage pod kątem obcych/zmienionych obiektów.
- [ ] Przed ponownym otwarciem: test logowania admina, składania zamówienia,
      płatności testowej, wysyłki e-maila, captchy; przegląd logów pod kątem
      błędów.
- [ ] Włącz/wzmocnij monitoring: alerty na serie nieudanych logowań, błędy
      płatności i webhooki P24 z niezgodną kwotą; retencja logów min. 30 dni.

## 9. Po incydencie (do 7 dni)

- [ ] Raport: oś czasu, przyczyna źródłowa, zakres, skutki, podjęte środki,
      status powiadomień (UODO/klienci/P24).
- [ ] Lista poprawek z terminami (np. 2FA admina, krótsza sesja, backup poza
      VPS, alerty) i przypisanymi osobami.
- [ ] Test backupu i odtworzenia na czystym środowisku — zapisz wynik i datę.
- [ ] Aktualizacja tego planu i kontaktów; przegląd co najmniej raz na pół
      roku oraz po każdej większej zmianie infrastruktury.

## 10. Szablon notatki incydentowej

```text
Data/godzina wykrycia:
Wykrył(a) / źródło zgłoszenia:
Objawy:
Waga (krytyczna/wysoka/średnia/niska):
Powstrzymanie (co i kiedy):
Zrotowane sekrety (tylko nazwy):
Konta zablokowane/zresetowane:
Zakres danych (kategorie, liczba osób, okres):
Powiadomienia (UODO / klienci / P24 / hosting — daty):
Odtworzenie (źródło backupu, data):
Przyczyna źródłowa:
Poprawki i terminy:
```
