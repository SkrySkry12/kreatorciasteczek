import { SignupForm } from './_components/signup-form'
import { AuthLayout } from '@/components/layouts/auth-layout'

export const metadata = { title: 'Rejestracja' }

export default function SignupPage() {
  return (
    <AuthLayout title="Załóż konto" description="Utwórz konto, aby zarządzać zamówieniami.">
      <SignupForm />
    </AuthLayout>
  )
}
