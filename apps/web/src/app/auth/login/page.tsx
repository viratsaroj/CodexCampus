import type { Metadata } from 'next'
import Link from 'next/link'
import { LoginForm } from '@/components/auth/LoginForm'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to CodexCampus to manage your verified developer portfolio.',
  robots: { index: false, follow: false },
}

interface LoginPageProps {
  searchParams: Promise<{ error?: string; redirectTo?: string }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams
  const error = params.error
  const redirectTo = params.redirectTo ?? '/dashboard'

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm">
        {/* Logo / wordmark */}
        <div className="mb-8 text-center">
          <Link href="/" className="text-text-primary text-2xl font-bold">
            CodexCampus
          </Link>
          <p className="text-text-secondary mt-2 text-sm">Sign in to your account</p>
        </div>

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error === 'oauth_failed' && 'OAuth sign-in failed. Please try again.'}
            {error === 'no_code' && 'Invalid auth link. Please request a new one.'}
            {error === 'exchange_failed' && 'Session could not be established. Please try again.'}
            {!['oauth_failed', 'no_code', 'exchange_failed'].includes(error) &&
              'An unexpected error occurred. Please try again.'}
          </div>
        )}

        <LoginForm redirectTo={redirectTo} />

        <p className="text-text-muted mt-8 text-center text-xs">
          By signing in you agree to our{' '}
          <Link
            href="/legal/terms"
            className="hover:text-text-secondary underline underline-offset-2"
          >
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link
            href="/legal/privacy"
            className="hover:text-text-secondary underline underline-offset-2"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </main>
  )
}
