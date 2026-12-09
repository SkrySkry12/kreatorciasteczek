import { LoginForm } from './_components/login-form'
import { AuthLayout } from '@/components/layouts/auth-layout'

export const metadata = { title: 'Logowanie' }

export default function LoginPage() {
  return (
    <AuthLayout title="Panel administracyjny" description="Zaloguj się, aby zarządzać zamówieniami.">
      <LoginForm />
    </AuthLayout>
  )
}
