import { Link } from 'react-router'
import { ArrowRight, Award } from 'lucide-react'

export default function AcademicPerformanceCard({ results }) {
  if (!results?.currentSemester) return null

  const { currentSemester } = results

  return (
    <article className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-abes-navy">
              {currentSemester.semester} — {currentSemester.assessmentLabel} (Max{' '}
              {currentSemester.maxMarksPerSubject})
            </h3>
            <span className="rounded-full bg-abes-bg px-2.5 py-0.5 text-[11px] font-medium text-abes-muted">
              Published {currentSemester.publishedOn}
            </span>
          </div>
          <p className="mt-1 text-xs text-abes-muted">
            Current semester published assessment scores
          </p>
        </div>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
          <Award className="h-5 w-5" />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {currentSemester.subjects?.map((subj) => (
          <div
            key={subj.code}
            className="flex items-center justify-between gap-3 rounded-xl border border-abes-border bg-abes-bg/50 px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-abes-maroon">{subj.code}</p>
              <p className="truncate text-xs text-abes-text">{subj.name}</p>
            </div>
            <div className="shrink-0 text-right">
              <span className="text-sm font-bold text-abes-navy">{subj.obtained}</span>
              <span className="text-xs text-abes-muted"> / {subj.max}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-abes-border pt-3 text-xs">
        <span className="text-abes-muted">
          {currentSemester.pendingAssessments?.length > 0
            ? `Not yet published: ${currentSemester.pendingAssessments.join(', ')}`
            : `${currentSemester.subjects?.length ?? 0} subjects published`}
        </span>
        <Link
          to="/student/results"
          className="inline-flex items-center gap-1 font-medium text-abes-maroon hover:underline"
        >
          View all results
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  )
}
