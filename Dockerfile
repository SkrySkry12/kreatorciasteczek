# syntax=docker/dockerfile:1
# Dockerfile do wdrożenia aplikacji na Coolify (lub dowolnym hostingu Docker).
# Kontekst budowania (Build Context) = katalog główny projektu (ten, w którym jest ten plik).
# Aplikacja znajduje się w podkatalogu nextjs_space/.

# ---------- 1. Zależności ----------
FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY nextjs_space/package.json ./package.json
RUN yarn install

# ---------- 2. Budowanie ----------
FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY --from=deps /app/node_modules ./node_modules
COPY nextjs_space/ ./
ENV NEXT_TELEMETRY_DISABLED=1
# Ustaw ścieżkę wyjściową klienta Prisma na względną oraz docelowe platformy dla Alpine (musl).
RUN sed -i 's#output = "/home/ubuntu/pierniki_sklep/nextjs_space/node_modules/.prisma/client"#output = "../node_modules/.prisma/client"#' prisma/schema.prisma \
 && sed -i 's#binaryTargets = \[.*\]#binaryTargets = ["native", "linux-musl-x64-openssl-3.0.x", "linux-musl-arm64-openssl-3.0.x"]#' prisma/schema.prisma \
 && yarn prisma generate \
 && yarn build

# ---------- 3. Uruchomienie ----------
FROM node:22-alpine AS runner
WORKDIR /app
RUN apk add --no-cache openssl
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.js ./next.config.js
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/tsconfig.json ./tsconfig.json
EXPOSE 3000
# Przed startem zastosuj migracje bazy danych, a następnie uruchom serwer.
CMD ["sh", "-c", "yarn prisma migrate deploy 2>/dev/null || yarn prisma db push --skip-generate; yarn start"]
