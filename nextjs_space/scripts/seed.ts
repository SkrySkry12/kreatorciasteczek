import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { DEFAULT_PRICING, DEFAULT_SETTINGS } from '../lib/constants'

const prisma = new PrismaClient()

async function main() {
  // Obowiązkowe ukryte konto testowe
  const testPassword = await bcrypt.hash('g*HUe7yo4Q', 12)
  await prisma.user.upsert({
    where: { email: 'abacus-6b700ba6@example.com' },
    update: {},
    create: {
      email: 'abacus-6b700ba6@example.com',
      password: testPassword,
      name: 'Test Admin',
      role: 'admin',
    },
  })

  // Konto administratora właściciela
  const adminPassword = await bcrypt.hash('Nadruk-2025-xK9m', 12)
  await prisma.user.upsert({
    where: { email: 'admin@slodkinadruk.pl' },
    update: {},
    create: {
      email: 'admin@slodkinadruk.pl',
      password: adminPassword,
      name: 'Administrator',
      role: 'admin',
    },
  })

  // Cennik — tworzymy tylko jeśli brak (nie nadpisujemy zmian admina)
  for (let i = 0; i < DEFAULT_PRICING.length; i++) {
    const t = DEFAULT_PRICING[i]
    await prisma.pricingTier.upsert({
      where: { quantity: t.quantity },
      update: {},
      create: { quantity: t.quantity, price: t.price, active: true, sortOrder: i },
    })
  }

  // Ustawienia domyślne — tworzymy tylko jeśli brak
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.setting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    })
  }

  console.log('Seed completed successfully')
}

main()
  .catch((e) => {
    console.error('Seed error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
