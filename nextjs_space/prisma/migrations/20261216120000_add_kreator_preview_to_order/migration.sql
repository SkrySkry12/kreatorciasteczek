-- Kreator 3D: kolor tła naklejki i ścieżka do wygenerowanego podglądu PNG.
-- Bezpieczna migracja: kolumny opcjonalne (NULL dla istniejących zamówień).
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "stickerColor" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "previewCloudPath" TEXT;
