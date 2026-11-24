import { ExternalLink, Github } from 'lucide-react'
import { BadgeIcon } from '@/components/ui/BadgeIcon'
import { cn } from '@/lib/utils'

interface TechPillProps {
  tech: string
}

function TechPill({ tech }: TechPillProps) {
  return (
    <span className="border-border-default bg-surface-subtle text-text-secondary inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium">
      {tech}
    </span>
  )
}

interface ProjectCardProps {
  title: string
  description: string | null
  techStacks: string[]
  repoUrl: string | null
  liveUrl: string | null
  verificationLevel: number
  className?: string
}

export function ProjectCard({
  title,
  description,
  techStacks,
  repoUrl,
  liveUrl,
  verificationLevel,
  className,
}: ProjectCardProps) {
  return (
    <article
      className={cn(
        'border-border-default bg-surface-base hover:shadow-card group flex flex-col gap-3 rounded-xl border p-5 transition-shadow',
        className,
      )}
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-text-primary text-sm font-semibold leading-snug">{title}</h3>
        <BadgeIcon tier={verificationLevel} size="sm" />
      </div>

      {/* Description */}
      {description && (
        <p className="text-text-secondary line-clamp-2 text-xs leading-relaxed">{description}</p>
      )}

      {/* Tech stack pills */}
      {techStacks.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label={`Tech stack: ${techStacks.join(', ')}`}>
          {techStacks.slice(0, 6).map((tech) => (
            <TechPill key={tech} tech={tech} />
          ))}
          {techStacks.length > 6 && <TechPill tech={`+${techStacks.length - 6} more`} />}
        </div>
      )}

      {/* Links */}
      <div className="mt-auto flex items-center gap-3 pt-1">
        {repoUrl && (
          <a
            href={repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${title} source code on GitHub`}
            className="text-text-muted hover:text-text-primary flex items-center gap-1.5 text-xs transition-colors"
          >
            <Github className="h-3.5 w-3.5" aria-hidden="true" />
            Code
          </a>
        )}
        {liveUrl && (
          <a
            href={liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${title} live demo`}
            className="text-text-muted hover:text-text-primary flex items-center gap-1.5 text-xs transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Live demo
          </a>
        )}
      </div>
    </article>
  )
}
