-- Foremka tematyczna na zamówieniu (kształt + dopłata liczona serwerowo).
-- Bezpieczna migracja: nowe kolumny z wartościami domyślnymi, istniejące
-- zamówienia dostają kształt standardowy "kolo" i dopłatę 0.
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "moldShape" TEXT NOT NULL DEFAULT 'kolo';
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "moldSurcharge" DOUBLE PRECISION NOT NULL DEFAULT 0;
