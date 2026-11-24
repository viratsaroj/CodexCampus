import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { PrivacyPageClient } from './PrivacyPageClient'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Privacy Settings' }

export default async function PrivacyPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_public, is_recruiter_visible')
    .eq('id', user.id)
    .single()

  return (
    <PrivacyPageClient
      initial={{
        isPublic: profile?.is_public ?? true,
        isRecruiterVisible: profile?.is_recruiter_visible ?? false,
      }}
    />
  )
}
