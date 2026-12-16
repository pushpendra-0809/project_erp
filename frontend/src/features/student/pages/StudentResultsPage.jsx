import { useState } from 'react'
import { Award } from 'lucide-react'
import { useStudentData } from '../../../hooks/useStudentData'

export default function StudentResultsPage() {
  const { data, loading, error, refresh } = useStudentData()
  const [selectedSemester, setSelectedSemester] = useState('')

  if (loading) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Loading academic results...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-maroon shadow-xs">
        <p>{error || 'Academic results are currently unavailable.'}</p>
        <button
          type="button"
          onClick={refresh}
          className="rounded-md bg-abes-maroon px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
        >
          Retry
        </button>
      </div>
    )
  }

  const { results, meta } = data
  const { completedSemesters = [], currentSemester } = results

  const semesterOptions = [
    ...(currentSemester ? [currentSemester.semester] : []),
    ...[...completedSemesters].reverse().map((sem) => sem.semester),
  ]

  const activeSemester = selectedSemester || currentSemester?.semester || semesterOptions[0] || ''

  const showCurrentSemester =
    Boolean(currentSemester) && activeSemester === currentSemester.semester

  const visibleCompletedSemesters = [...completedSemesters]
    .reverse()
    .filter((sem) => activeSemester === sem.semester)

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
              <Award className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-abes-navy">Examination Results</h2>
              <p className="text-xs text-abes-muted">
                {meta.semester} • {meta.section} • Semester-wise examination results
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="semester-filter" className="sr-only">
              Select Semester
            </label>
            <select
              id="semester-filter"
              value={activeSemester}
              onChange={(event) => setSelectedSemester(event.target.value)}
              className="rounded-xl border border-abes-border bg-abes-bg px-3.5 py-2.5 text-sm font-medium text-abes-navy focus:border-abes-maroon focus:outline-none"
            >
              {semesterOptions.map((sem) => (
                <option key={sem} value={sem}>
                  {sem}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {showCurrentSemester && (
        <section className="overflow-hidden rounded-2xl border border-abes-border bg-abes-surface shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-abes-border px-6 py-4">
            <div>
              <h3 className="text-base font-semibold text-abes-navy">
                {currentSemester.semester} — {currentSemester.assessmentLabel}
              </h3>
              <p className="text-xs text-abes-muted">
                Academic Year {currentSemester.academicYear} • Published{' '}
                {currentSemester.publishedOn}
              </p>
            </div>
            <span className="rounded-md bg-abes-bg px-2.5 py-1 text-xs font-medium text-abes-navy">
              Max {currentSemester.maxMarksPerSubject} Marks
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-abes-bg text-xs font-semibold text-abes-navy uppercase">
                <tr>
                  <th className="px-6 py-3">Subject Code</th>
                  <th className="px-6 py-3">Subject Name</th>
                  <th className="px-6 py-3 text-right">Obtained</th>
                  <th className="px-6 py-3 text-right">Max Marks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-abes-border">
                {currentSemester.subjects?.map((subj) => (
                  <tr key={subj.code} className="hover:bg-abes-bg/40">
                    <td className="px-6 py-3 font-medium text-abes-maroon">{subj.code}</td>
                    <td className="px-6 py-3 text-abes-text">{subj.name}</td>
                    <td className="px-6 py-3 text-right font-semibold text-abes-navy">
                      {subj.obtained}
                    </td>
                    <td className="px-6 py-3 text-right text-abes-muted">{subj.max}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {currentSemester.pendingAssessments?.length > 0 && (
            <div className="border-t border-abes-border bg-abes-bg/40 px-6 py-3 text-xs text-abes-muted">
              Not yet published for {currentSemester.semester}:{' '}
              {currentSemester.pendingAssessments.join(', ')}.
            </div>
          )}
        </section>
      )}

      {visibleCompletedSemesters.map((sem) => (
        <section
          key={sem.semester}
          className="overflow-hidden rounded-2xl border border-abes-border bg-abes-surface shadow-xs"
        >
          <div className="border-b border-abes-border px-6 py-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-abes-navy">{sem.semester}</h3>
                <p className="text-xs text-abes-muted">
                  Academic Year {sem.academicYear} • Published {sem.publishedOn}
                </p>
              </div>
              <span className="rounded-md bg-abes-bg px-2.5 py-1 text-xs font-semibold text-abes-maroon">
                SGPA {sem.sgpa} / 10
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-abes-maroon/20 bg-abes-bg/70 px-4 py-3">
                <p className="text-[11px] font-medium text-abes-muted">SGPA</p>
                <p className="mt-0.5 text-2xl font-bold text-abes-maroon">{sem.sgpa}</p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-abes-border">
                  <div
                    className="h-full rounded-full bg-abes-maroon"
                    style={{ width: `${Math.min(100, (sem.sgpa / 10) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-abes-border bg-abes-bg/50 px-4 py-3">
                <p className="text-[11px] font-medium text-abes-muted">Total Marks</p>
                <p className="mt-0.5 text-2xl font-bold text-abes-navy">
                  {sem.totalMarks}
                  <span className="text-sm font-medium text-abes-muted"> / {sem.maxMarks}</span>
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-abes-border">
                  <div
                    className="h-full rounded-full bg-abes-navy"
                    style={{ width: `${Math.min(100, (sem.totalMarks / sem.maxMarks) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-abes-border bg-abes-bg/50 px-4 py-3">
                <p className="text-[11px] font-medium text-abes-muted">Credits Earned</p>
                <p className="mt-0.5 text-2xl font-bold text-abes-navy">
                  {sem.creditsEarned}
                  <span className="text-sm font-medium text-abes-muted"> / {sem.totalCredits}</span>
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-abes-border">
                  <div
                    className="h-full rounded-full bg-abes-gold"
                    style={{
                      width: `${Math.min(100, (sem.creditsEarned / sem.totalCredits) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead className="bg-abes-bg text-xs font-semibold text-abes-navy uppercase">
                <tr>
                  <th className="px-6 py-3">Subject Code</th>
                  <th className="px-6 py-3">Subject Name</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Max</th>
                  <th className="px-6 py-3 text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-abes-border">
                {sem.subjects?.map((subj) => (
                  <tr key={subj.code} className="hover:bg-abes-bg/40">
                    <td className="px-6 py-3 font-medium text-abes-maroon">{subj.code}</td>
                    <td className="px-6 py-3 text-abes-text">{subj.name}</td>
                    <td className="px-4 py-3 text-right font-semibold text-abes-navy">
                      {subj.total}
                    </td>
                    <td className="px-4 py-3 text-right text-abes-muted">{subj.max}</td>
                    <td className="px-6 py-3 text-right font-semibold text-abes-navy">
                      {subj.grade}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  )
}
