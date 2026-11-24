import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { ProfileSettingsForm } from '@/components/settings/ProfileSettingsForm'

export const metadata: Metadata = { title: 'Profile Settings' }

export default async function ProfileSettingsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('handle, full_name, bio, university, grad_year, country')
    .eq('id', user.id)
    .single()

  if (!profile) redirect('/dashboard')

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-text-primary">Profile Settings</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Update your public portfolio details. Changes are reflected immediately.
        </p>
      </div>

      <ProfileSettingsForm
        initialData={{
          handle: profile.handle,
          fullName: profile.full_name ?? '',
          bio: profile.bio ?? '',
          university: profile.university ?? '',
          gradYear: profile.grad_year ?? null,
          country: profile.country ?? '',
        }}
      />
    </div>
  )
}
