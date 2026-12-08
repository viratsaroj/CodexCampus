// ================================================================
// FacultyCard — Glass card for a faculty member
// Used in the Department Faculty Directory (/department)
// ================================================================
import { Clock, ExternalLink } from 'lucide-react';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import type { User } from '@/types';

interface FacultyCardProps {
  faculty: User;
}

export function FacultyCard({ faculty }: FacultyCardProps) {
  const {
    full_name,
    qualifications,
    specialisations,
    faculty_bio,
    office_hours,
    linkedin_url,
    is_verified,
    verification_type,
    departments,
    branch,
  } = faculty;

  const initials = full_name
    ? full_name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  const qualList = qualifications
    ? qualifications.split(',').map((q) => q.trim()).filter(Boolean)
    : [];

  const specList = specialisations
    ? specialisations.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  const deptList = departments && departments.length > 0 ? departments : (branch ? [branch] : []);

  return (
    <article className="bg-[#121929] border border-white/[0.07] rounded-xl p-5 space-y-4 hover:border-white/[0.14] transition">
      {/* Header: avatar + name */}
      <div className="flex items-start gap-3">
        <div
          className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
          aria-hidden="true"
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-white font-semibold text-sm truncate">{full_name ?? 'Unknown'}</span>
            {is_verified && verification_type === 'gold' && (
              <VerifiedBadge type="gold" size={15} />
            )}
          </div>

          {/* Department pills */}
          {deptList.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {deptList.map((d) => (
                <span key={d} className="text-xs bg-slate-700/60 text-slate-300 px-2 py-0.5 rounded-full">
                  {d}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Qualifications */}
      {qualList.length > 0 && (
        <div className="flex flex-wrap gap-1" aria-label="Qualifications">
          {qualList.map((q) => (
            <span key={q} className="text-xs bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full">
              {q}
            </span>
          ))}
        </div>
      )}

      {/* Specialisations */}
      {specList.length > 0 && (
        <div className="flex flex-wrap gap-1" aria-label="Specialisations">
          {specList.map((s) => (
            <span key={s} className="text-xs bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded-full">
              {s}
            </span>
          ))}
        </div>
      )}

      {/* Bio */}
      {faculty_bio && (
        <p className="text-gray-400 text-xs leading-relaxed line-clamp-2">{faculty_bio}</p>
      )}

      {/* Office hours + LinkedIn */}
      <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
        {office_hours && (
          <span className="flex items-center gap-1.5 text-xs text-gray-400">
            <Clock size={12} aria-hidden="true" className="text-gray-500 flex-shrink-0" />
            {office_hours}
          </span>
        )}
        {linkedin_url && (
          <a
            href={linkedin_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 hover:underline transition ml-auto"
            aria-label={`${full_name ?? 'Faculty'} LinkedIn profile`}
          >
            <ExternalLink size={11} aria-hidden="true" />
            LinkedIn
          </a>
        )}
      </div>
    </article>
  );
}
