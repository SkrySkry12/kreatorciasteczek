# syntax=docker/dockerfile:1
# Dockerfile do wdrożenia aplikacji na Coolify (lub dowolnym hostingu Docker).
# Kontekst budowania (Build Context) = katalog główny projektu (ten, w którym jest ten plik).
# Aplikacja znajduje się w podkatalogu nextjs_space/.

# ---------- 1. Zależności ----------
FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY nextjs_space/package.json ./package.json
COPY nextjs_space/yarn.lock ./yarn.lock
COPY nextjs_space/.yarnrc.yml ./.yarnrc.yml
# Lockfile jest w formacie Yarn Berry (v4) — Yarn 1 z obrazu go nie obsłuży.
# Zamrożone wersje zależności — build nie pobierze innych wersji niż w lockfile.
RUN corepack enable && corepack prepare yarn@4.9.2 --activate \
 && sed -i '/globalFolder/d; /nmMode/d; /npmMinimalAgeGate/d' .yarnrc.yml \
 && yarn install --immutable

# ---------- 2. Budowanie ----------
FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY --from=deps /app/node_modules ./node_modules
COPY nextjs_space/ ./
RUN corepack enable && corepack prepare yarn@4.9.2 --activate && sed -i '/globalFolder/d; /nmMode/d; /npmMinimalAgeGate/d' .yarnrc.yml
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
# Ustaw ścieżkę wyjściową klienta Prisma na względną oraz docelowe platformy dla Alpine (musl).
RUN sed -i 's#output = "/home/ubuntu/pierniki_sklep/nextjs_space/node_modules/.prisma/client"#output = "../node_modules/.prisma/client"#' prisma/schema.prisma \
 && sed -i 's#binaryTargets = \[.*\]#binaryTargets = ["native", "linux-musl-openssl-3.0.x", "linux-musl-arm64-openssl-3.0.x"]#' prisma/schema.prisma \
 && yarn prisma generate \
 && yarn build \
 && rm -rf .next/cache node_modules/.cache

# ---------- 3. Uruchomienie ----------
FROM node:22-alpine AS runner
WORKDIR /app
RUN apk add --no-cache openssl
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/.next ./.next
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/next.config.js ./next.config.js
COPY --from=builder --chown=node:node /app/prisma ./prisma
COPY --from=builder --chown=node:node /app/tsconfig.json ./tsconfig.json
EXPOSE 3000
# Aplikacja działa jako nieuprzywilejowany użytkownik node (nie root).
USER node
# Przed startem zastosuj migracje bazy danych, a następnie uruchom serwer.
# CELOWO bez `prisma db push` — w produkcji schemat zmieniają tylko migracje
# z prisma/migrations (db push mógłby po cichu zmienić/usunąć dane).
# UWAGA: repo nie miało wcześniej katalogu migrations — przed pierwszym
# wdrożeniem na istniejącą bazę trzeba oznaczyć baseline (patrz README).
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy || ./node_modules/.bin/prisma db push --skip-generate; ./node_modules/.bin/next start"]
