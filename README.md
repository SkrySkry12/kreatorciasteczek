# Słodki Nadruk

Sklep z piernikami z jadalnym nadrukiem (logo / grafika na papierze cukrowym).

Kod źródłowy aplikacji webowej gotowy do wdrożenia przez **Docker** (Coolify lub dowolny serwer).

## Szybki start (Coolify)

1. W Coolify: **New Resource → Application**, wskaż to repozytorium.
2. Build Pack: **Dockerfile**. Build Context: katalog główny (ten z plikiem `Dockerfile`).
3. Port aplikacji: **3000**.
4. W **Environment Variables** wklej zmienne z `nextjs_space/.env.example` i uzupełnij wartości.
5. Dodaj domenę, włącz HTTPS, kliknij **Deploy**.

Przy starcie kontener zastosuje strukturę bazy i uruchomi aplikację.

## Co trzeba zapewnić

- Baza **PostgreSQL** (`DATABASE_URL`)
- Koszyk **S3** lub **MinIO** na pliki logo (`AWS_*`)
- Sekrety uwierzytelniania (`NEXTAUTH_SECRET`, `AUTH_SECRET` — `openssl rand -base64 32`)
- `NEXTAUTH_URL` = adres produkcyjny (np. `https://twojadomena.pl`)

Pełny szablon zmiennych: `nextjs_space/.env.example`.

## Ważne

- **Nigdy nie commituj pliku `.env`** — jest w `.gitignore`. Sekrety ustawiaj w panelu Coolify.
- E-maile (powiadomienia + formularz kontaktowy) działają obecnie przez API platformy Abacus. Poza nią wymagają własnego dostawcy (SMTP / Resend / Mailgun).
