import Image from 'next/image'
import { MapPin, GraduationCap, ExternalLink } from 'lucide-react'
import { BadgeSummary } from '@/components/ui/BadgeIcon'

interface ProfileHeaderProps {
  handle: string
  fullName: string | null
  bio: string | null
  avatarUrl: string | null
  university: string | null
  gradYear: number | null
  country: string | null
  earnedBadgeTiers: number[]
}

export function ProfileHeader({
  handle,
  fullName,
  bio,
  avatarUrl,
  university,
  gradYear,
  country,
  earnedBadgeTiers,
}: ProfileHeaderProps) {
  return (
    <header>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
        {/* Avatar */}
        <div className="shrink-0">
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt={`${fullName ?? handle}'s avatar`}
              width={80}
              height={80}
              className="ring-border-default h-20 w-20 rounded-full object-cover ring-2"
              priority
            />
          ) : (
            <div
              className="bg-brand-100 text-brand-700 flex h-20 w-20 items-center justify-center rounded-full text-2xl font-bold"
              aria-label={`${fullName ?? handle}'s avatar`}
            >
              {(fullName ?? handle).charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        {/* Identity */}
        <div className="flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-3">
            <h1 className="text-text-primary text-xl font-bold">{fullName ?? handle}</h1>
            {earnedBadgeTiers.length > 0 && <BadgeSummary tiers={earnedBadgeTiers} size="sm" />}
          </div>

          <p className="text-text-muted mb-2 text-sm">@{handle}</p>

          {bio && (
            <p className="text-text-secondary mb-3 max-w-xl text-sm leading-relaxed">{bio}</p>
          )}

          {/* Meta */}
          <div className="text-text-muted flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            {university && (
              <span className="flex items-center gap-1">
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                {university}
                {gradYear && ` · ${gradYear}`}
              </span>
            )}
            {country && (
              <span className="flex items-center gap-1" aria-label={`Country: ${country}`}>
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {country}
              </span>
            )}
            <a
              href={`/@${handle}`}
              className="hover:text-text-primary flex items-center gap-1"
              aria-label="Public profile URL"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              codexcampus.com/@{handle}
            </a>
          </div>
        </div>
      </div>
    </header>
  )
}
