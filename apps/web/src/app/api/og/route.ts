import { ImageResponse } from 'next/og'
import type { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * GET /api/og?handle={handle}&log={logId}
 *
 * Generates a dynamic Open Graph image for profile and log pages.
 * Returns a 1200×630 PNG via @vercel/og.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const handle = searchParams.get('handle')
  const logId = searchParams.get('log')

  if (!handle) {
    return new Response('Missing handle', { status: 400 })
  }

  const supabase = await createClient()

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, bio, avatar_url')
    .eq('handle', handle)
    .eq('is_public', true)
    .single()

  let logTitle: string | null = null
  if (logId) {
    const { data: log } = await supabase
      .from('comprehension_logs')
      .select('title')
      .eq('id', logId)
      .eq('is_published', true)
      .single()
    logTitle = log?.title ?? null
  }

  const name = profile?.full_name ?? handle
  const bio = profile?.bio

  const element = {
    type: 'div',
    props: {
      style: {
        width: '1200px',
        height: '630px',
        display: 'flex',
        flexDirection: 'column' as const,
        justifyContent: 'flex-end',
        padding: '64px',
        background: '#0f172a',
        fontFamily: '-apple-system, "Segoe UI", system-ui, sans-serif',
      },
      children: [
        // Badge strip
        {
          type: 'div',
          props: {
            style: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px' },
            children: [
              {
                type: 'div',
                props: {
                  style: {
                    background: '#4f46e5',
                    color: '#fff',
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '999px',
                  },
                  children: 'CodexCampus',
                },
              },
              logTitle
                ? {
                    type: 'div',
                    props: {
                      style: {
                        background: '#1e293b',
                        color: '#94a3b8',
                        fontSize: '12px',
                        padding: '4px 10px',
                        borderRadius: '999px',
                      },
                      children: 'Comprehension Log',
                    },
                  }
                : null,
            ].filter(Boolean),
          },
        },
        // Title
        {
          type: 'p',
          props: {
            style: {
              margin: 0,
              fontSize: logTitle ? '32px' : '48px',
              fontWeight: 700,
              color: '#f8fafc',
              lineHeight: 1.2,
              maxWidth: '900px',
            },
            children: logTitle ?? name,
          },
        },
        // Subtitle
        logTitle
          ? {
              type: 'p',
              props: {
                style: { margin: '8px 0 0', fontSize: '22px', fontWeight: 500, color: '#94a3b8' },
                children: `by @${handle}`,
              },
            }
          : bio
            ? {
                type: 'p',
                props: {
                  style: {
                    margin: '12px 0 0',
                    fontSize: '20px',
                    color: '#94a3b8',
                    maxWidth: '800px',
                    lineHeight: 1.5,
                  },
                  children: bio.length > 120 ? `${bio.slice(0, 120)}…` : bio,
                },
              }
            : null,
        // Footer
        {
          type: 'p',
          props: {
            style: { margin: '32px 0 0', fontSize: '14px', color: '#475569' },
            children: `codexcampus.com/@${handle}`,
          },
        },
      ].filter(Boolean),
    },
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return new ImageResponse(element as any, {
    width: 1200,
    height: 630,
  })
}
