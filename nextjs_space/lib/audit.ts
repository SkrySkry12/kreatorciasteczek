// Audit log działań administracyjnych (audyt bezpieczeństwa, pkt 13).
//
// Zapisuje kto (actorEmail z sesji), co (action), na czym (entity/entityId)
// i bezpieczne szczegóły (details) do tabeli AuditLog.
//
// Zasady:
// - błąd zapisu audytu NIGDY nie wywraca właściwej operacji — łapiemy go
//   i logujemy przez logError,
// - details są sanityzowane (sanitizeForLog): bez haseł, tokenów, sekretów
//   i e-maili klientów; nie przekazuj tu całych rekordów z bazy ani body
//   requestu — tylko to, co potrzebne do odtworzenia zmiany
//   (np. listę zmienionych kluczy ustawień, nowe progi cennika),
// - actorEmail to jedyny e-mail zapisywany wprost (to konto admina,
//   potrzebne do rozliczalności); details nie mogą zawierać e-maili klientów.

import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { logError, sanitizeForLog } from '@/lib/logger'

export type AuditEntry = {
  /** E-mail zalogowanego admina z sesji; null/undefined, gdy nieznany. */
  actorEmail?: string | null
  /** Krótka, stabilna nazwa akcji, np. 'settings.update', 'pricing.update'. */
  action: string
  /** Rodzaj obiektu, np. 'Setting', 'PricingTier', 'Order'. */
  entity: string
  /** Identyfikator obiektu (liczba zostanie zamieniona na string). */
  entityId?: string | number | null
  /** Bezpieczne szczegóły zmiany — zostaną zsanityzowane przed zapisem. */
  details?: unknown
}

const MAX_FIELD_LENGTH = 200

function cleanField(value: string): string {
  return value.trim().slice(0, MAX_FIELD_LENGTH)
}

export async function recordAudit(entry: AuditEntry): Promise<void> {
  try {
    const details =
      entry.details === undefined ? undefined : sanitizeForLog(entry.details)

    await prisma.auditLog.create({
      data: {
        actorEmail: entry.actorEmail ? cleanField(entry.actorEmail) : null,
        action: cleanField(entry.action),
        entity: cleanField(entry.entity),
        entityId:
          entry.entityId === null || entry.entityId === undefined
            ? null
            : cleanField(String(entry.entityId)),
        ...(details === undefined
          ? {}
          : { details: details as Prisma.InputJsonValue }),
      },
    })
  } catch (err) {
    // Audyt jest dodatkiem, nie warunkiem powodzenia operacji.
    logError('audit.record', err, {
      action: typeof entry?.action === 'string' ? entry.action : undefined,
      entity: typeof entry?.entity === 'string' ? entry.entity : undefined,
    })
  }
}
