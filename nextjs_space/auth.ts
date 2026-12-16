import NextAuth from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { PrismaAdapter } from '@auth/prisma-adapter'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { getClientIp, rateLimitCheck, rateLimitHit } from '@/lib/security'

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  trustHost: true,
  session: { strategy: 'jwt' },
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
