# Słodki Nadruk

Sklep z piernikami z jadalnym nadrukiem (logo / grafika na papierze cukrowym).

Kod źródłowy aplikacji webowej gotowy do wdrożenia przez **Docker** (Coolify lub dowolny serwer).

## Szybki start (Coolify)

1. W Coolify: **New Resource → Application**, wskaż to repozytorium.
2. Build Pack: **Dockerfile**. Build Context: katalog główny (ten z plikiem `Dockerfile`).
3. Port aplikacji: **3000**.
4. W **Environment Variables** wklej zmienne z `nextjs_space/.env.example` i uzupełnij wartości.
5. Dodaj domenę, włącz HTTPS, kliknij **Deploy**.

Przy starcie kontener zastosuje migracje bazy (`prisma migrate deploy`) i uruchomi aplikację.

## Co trzeba zapewnić

- Baza **PostgreSQL** (`DATABASE_URL`)
- Koszyk **S3** lub **MinIO** na pliki logo (`AWS_*`)
- Sekrety uwierzytelniania (`NEXTAUTH_SECRET`, `AUTH_SECRET` — `openssl rand -base64 32`)
- `NEXTAUTH_URL` = adres produkcyjny (np. `https://twojadomena.pl`)

Pełny szablon zmiennych: `nextjs_space/.env.example`.

## Ważne

- **Nigdy nie commituj pliku `.env`** — jest w `.gitignore`. Sekrety ustawiaj w panelu Coolify.
- E-maile (powiadomienia + formularz kontaktowy) działają obecnie przez API platformy Abacus. Poza nią wymagają własnego dostawcy (SMTP / Resend / Mailgun).


## Gałęzie i środowiska (produkcja / test)

- **`main` = produkcja** — domena `ciachokreator.pl`. Tylko sprawdzony kod.
- **`develop` = test** — np. `test.ciachokreator.pl`. Tu najpierw trafiają
  zmiany (nowe funkcje, aktualizacje zależności, zmiany CSP/migracji).
- Przepływ: pracuj na `develop` → przetestuj na środowisku testowym →
  merge `develop` → `main` → deploy produkcji.

W Coolify utwórz **dwie aplikacje** z tego samego repozytorium:

1. **Produkcja**: branch `main`, domena `ciachokreator.pl`, własna baza
   PostgreSQL i własne zmienne środowiskowe.
2. **Test**: branch `develop`, domena `test.ciachokreator.pl`, **osobna**
   baza i osobne zmienne (inny `DATABASE_URL`, inne sekrety NextAuth,
   osobny widget Turnstile, `P24_SANDBOX="true"`).

Nigdy nie podłączaj środowiska testowego do produkcyjnej bazy.

## Prywatne repozytorium w Coolify

Repozytorium powinno być **prywatne** (zawiera historię projektu i —
historycznie — plik `.env`, patrz niżej). Coolify pobierze prywatne repo na
dwa sposoby:

1. **GitHub App Coolify (zalecane)**: w Coolify: *Sources → Add → GitHub App*,
   zainstaluj aplikację na koncie GitHub i wybierz tylko to repozytorium.
   Potem przy tworzeniu aplikacji wybierz to źródło i branch (`main`/`develop`).
   Działa też auto-deploy po pushu (webhook).
2. **Deploy key SSH**: w Coolify dodaj źródło przez adres SSH repo
   (`git@github.com:SkrySkry12/kreatorciasteczek.git`), wygeneruj klucz
   w Coolify i dodaj jego część publiczną w GitHubie:
   *repo → Settings → Deploy keys → Add deploy key* (bez prawa zapisu).
   Osobny klucz dla produkcji i testu, jeśli tworzysz dwa źródła.

## Sekrety i rotacja po wycieku .env

Plik `nextjs_space/.env` z prawdziwymi sekretami był commitowany do
publicznego repozytorium. Traktuj te wartości jako **spalone**:

1. Wygeneruj nowe `NEXTAUTH_SECRET` i `AUTH_SECRET` (`openssl rand -base64 32`).
2. Zmień hasło bazy danych i zaktualizuj `DATABASE_URL`.
3. Wygeneruj nowy klucz API Abacusa (`ABACUSAI_API_KEY`), stary unieważnij.
4. Usuń `.env` z historii repo (np. `git filter-repo`) i ustaw repo jako prywatne.
5. Nowe sekrety wpisuj **wyłącznie** w Coolify (Environment Variables),
   osobno dla produkcji i testu. Plik `.env` jest w `.gitignore`
   i `.dockerignore` — nie commituj go i nie kopiuj do obrazu.

## Migracje bazy

Schemat zmieniają wyłącznie migracje z `nextjs_space/prisma/migrations`
(`prisma migrate deploy` przy starcie kontenera; `db push` celowo usunięty).

**Uwaga — baseline:** repo nie miało wcześniej katalogu `migrations`, więc
pierwsza migracja (foremki) zakłada istniejące tabele. Na **istniejącej**
bazie produkcyjnej przed pierwszym deployem oznacz ją jako zastosowaną
albo zastosuj ręcznie, a potem:

```sh
npx prisma migrate resolve --applied 20261215190000_add_mold_to_order
```

Na **nowej, pustej** bazie (np. środowisko testowe) najpierw trzeba utworzyć
tabele bazowe — wygeneruj migrację początkową z aktualnego schematu
(`prisma migrate dev --name init` na pustej bazie), zanim wdrożysz test.

## Captcha (Turnstile)

Formularze zamówienia, kontaktu i rejestracji chroni Cloudflare Turnstile.
Ustaw w Coolify `TURNSTILE_SECRET_KEY` i `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
(osobny widget dla produkcji i testu, z właściwymi domenami). Bez kluczy
formularze działają bez captchy — dopuszczalne tylko lokalnie w dev.
