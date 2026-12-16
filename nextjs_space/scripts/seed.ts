import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { DEFAULT_PRICING, DEFAULT_SETTINGS } from '../lib/constants'

const prisma = new PrismaClient()

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD

  if (!email || !password) {
    console.warn(
      'Seed: pomijam tworzenie konta administratora (brak ADMIN_EMAIL lub ADMIN_PASSWORD).'
    )
    return
  }
  if (password.length < 12) {
    console.warn(
      'Seed: pomijam tworzenie konta administratora (ADMIN_PASSWORD musi mieć co najmniej 12 znaków).'
    )
    return
  }

  const hashedPassword = await bcrypt.hash(password, 12)
  await prisma.user.upsert({
    where: { email },
    // Istniejącemu kontu nie nadpisujemy hasła — zapewniamy tylko rolę admina.
    update: { role: 'admin' },
    create: {
      email,
      password: hashedPassword,
      name: 'Administrator',
      role: 'admin',
    },
  })
  console.log('Seed: konto administratora gotowe.')
}

async function main() {
  await seedAdmin()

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
