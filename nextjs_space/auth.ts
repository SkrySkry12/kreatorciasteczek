import NextAuth from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { PrismaAdapter } from '@auth/prisma-adapter'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { getClientIp, rateLimitCheck, rateLimitHit } from '@/lib/security'

const isProduction = process.env.NODE_ENV === 'production'

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  trustHost: true,
  session: {
    strategy: 'jwt',
    maxAge: 12 * 60 * 60, // 12 h
    updateAge: 60 * 60, // odświeżaj token najwcześniej co 1 h
  },
  cookies: {
    sessionToken: {
      // Nazwa zgodna z domyślną konwencją Auth.js (__Secure- tylko w produkcji).
      name: `${isProduction ? '__Secure-' : ''}authjs.session-token`,
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: isProduction,
      },
    },
  },
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Hasło', type: 'password' },
      },
      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) return null
        const email = String(credentials.email).trim().toLowerCase()
        // Limit nieudanych prób logowania: 10 na 15 minut per konto i per IP
        // (ochrona przed zgadywaniem hasła admina). Licznik w pamięci procesu —
        // przy jednej instancji Coolify wystarcza.
        const ip = request ? getClientIp(request) : 'unknown'
        const keys = [`login:email:${email}`, `login:ip:${ip}`]
        for (const key of keys) {
          if (!rateLimitCheck(key, 10).ok) return null
        }
        const fail = () => {
          for (const key of keys) rateLimitHit(key, 15 * 60 * 1000)
          return null
        }
        const user = await prisma.user.findUnique({
          where: { email },
        })
        if (!user || !user?.password) return fail()
        const isValid = await bcrypt.compare(
          credentials.password as string,
          user.password
        )
        if (!isValid) return fail()
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = (user as any)?.id
        token.role = (user as any)?.role
        ;(token as any).roleCheckedAt = Date.now()
        return token
      }
      // Rola w tokenie JWT mogłaby przetrwać jej odebranie w bazie aż do
      // wygaśnięcia sesji — odświeżamy ją z bazy co najwyżej co 15 minut.
      const roleCheckedAt = (token as any).roleCheckedAt as number | undefined
      if (
        token.id &&
        (!roleCheckedAt || Date.now() - roleCheckedAt > 15 * 60 * 1000)
      ) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id as string },
            select: { role: true },
          })
          // Brak użytkownika w bazie = brak roli (np. konto usunięte).
          token.role = dbUser?.role
          ;(token as any).roleCheckedAt = Date.now()
        } catch (err) {
          // Przy błędzie bazy zostawiamy dotychczasową rolę i nie aktualizujemy
          // roleCheckedAt, żeby ponowić próbę przy kolejnym żądaniu.
          console.error('[auth] Nie udało się odświeżyć roli z bazy:', err)
        }
      }
      return token
    },
    async session({ session, token }) {
      if (session?.user) {
        (session.user as any).id = token?.id as string
        ;(session.user as any).role = token?.role as string
      }
      return session
    },
  },
  pages: {
    signIn: '/login',
  },
})
