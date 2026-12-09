import { auth } from '@/auth'
import { redirect } from 'next/navigation'
import { SiteHeader } from '@/components/site-header'
import { AdminDashboard } from './_components/admin-dashboard'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Panel admina' }

export default async function AdminPage() {
  const session = await auth()
  if (!session?.user) {
    redirect('/login')
  }
  if ((session.user as any)?.role !== 'admin') {
    redirect('/')
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <SiteHeader />
      <main className="mx-auto max-w-[1200px] px-4 py-8">
        <AdminDashboard />
      </main>
    </div>
  )
}
