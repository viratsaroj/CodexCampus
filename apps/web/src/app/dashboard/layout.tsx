import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { DashboardLayout } from '@/components/layouts/DashboardLayout'

/**
 * Layout for all /dashboard/** routes.
 * Guards authentication — middleware handles the redirect, but we
 * double-check here as a defence-in-depth measure.
 */
export default async function DashboardRootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  // Fetch the current user's profile for the sidebar avatar/name
  const { data: profile } = await supabase
    .from('profiles')
    .select('handle, full_name, avatar_url')
    .eq('id', user.id)
    .single()

  return (
    <DashboardLayout
      userHandle={profile?.handle ?? ''}
      userName={profile?.full_name ?? profile?.handle ?? 'You'}
      userAvatar={profile?.avatar_url ?? null}
    >
      {children}
    </DashboardLayout>
  )
}
