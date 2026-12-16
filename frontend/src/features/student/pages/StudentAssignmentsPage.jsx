import { useMemo, useState } from 'react'
import { CheckCircle2, Clock, Download, FileText, FileUp } from 'lucide-react'
import { useStudentAssignments } from '../../../hooks/useAssignments'
import { useStudentData } from '../../../hooks/useStudentData'
import { validateAssignmentFile } from '../../../lib/fileValidation'

const STATUS_STYLES = {
  pending: 'text-abes-muted',
  submitted: 'text-emerald-700 dark:text-emerald-400',
  late: 'text-amber-700 dark:text-amber-400',
  evaluated: 'text-abes-maroon dark:text-rose-300',
}

export default function StudentAssignmentsPage() {
  const {
    data: studentData,
    loading: studentLoading,
    error: studentError,
    refresh: refreshStudent,
  } = useStudentData()

  const studentIdentity = useMemo(() => {
    if (!studentData) return null
    const codes = new Set()
    studentData.attendance?.subjects?.forEach((s) => s.code && codes.add(s.code))
    studentData.results?.currentSemester?.subjects?.forEach((s) => s.code && codes.add(s.code))
    Object.values(studentData.timetable?.scheduleByDay ?? {}).forEach((slots) => {
      slots.forEach((slot) => slot.code && codes.add(slot.code))
    })
    return {
      studentRollNumber:
        studentData.profile?.rollNo || studentData.profile?.admissionNo || 'STUDENT',
      studentName: studentData.profile?.name || 'Student',
      section: studentData.meta?.section || '',
      subjectCodes: [...codes],
    }
  }, [studentData])

  const { assignments, loading, error, submitAssignment, downloadFile } =
    useStudentAssignments(studentIdentity)

  const [subjectFilter, setSubjectFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [submittingId, setSubmittingId] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [nowMs] = useState(() => Date.now())

  if (studentLoading || loading) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Loading your assignments...
      </div>
    )
  }

  if (studentError || error) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-maroon shadow-xs">
        <p>{studentError || error}</p>
        {studentError && (
          <button
            type="button"
            onClick={refreshStudent}
            className="rounded-md bg-abes-maroon px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            Retry
          </button>
        )}
      </div>
    )
  }

  const subjects = [...new Map(assignments.map((a) => [a.subjectCode, a.subjectName])).entries()]

  const getStatus = (asgn) => {
    const sub = asgn.mySubmission
    if (!sub) return 'pending'
    if (sub.evaluation?.evaluationPublished) return 'evaluated'
    if (sub.isLate) return 'late'
    if (sub.submittedAt) return 'submitted'
    return 'pending'
  }

  const filteredAssignments = assignments.filter((asgn) => {
    if (subjectFilter && asgn.subjectCode !== subjectFilter) return false
    const st = getStatus(asgn)
    if (statusFilter !== 'all' && st !== statusFilter) return false
    return true
  })

  const handleFileUpload = async (asgn, event) => {
    const file = event.target.files?.[0]
    setErrorMessage('')
    setStatusMessage('')
    if (!file) return

    const validated = await validateAssignmentFile(file)
    if (!validated.valid) {
      setErrorMessage(`${asgn.title}: ${validated.error}`)
      event.target.value = ''
      return
    }

    setSubmittingId(asgn.id)
    try {
      await submitAssignment({
        assignmentId: asgn.id,
        studentRollNumber: studentIdentity.studentRollNumber,
        studentName: studentIdentity.studentName,
        section: studentIdentity.section,
        validatedFile: validated,
      })
      setStatusMessage(`Submitted "${validated.sanitizedName}" for "${asgn.title}".`)
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to submit assignment.')
    } finally {
      setSubmittingId('')
      event.target.value = ''
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-abes-navy">Assignments</h2>
              <p className="text-xs text-abes-muted">
                {studentIdentity?.studentName} ({studentIdentity?.section}) • View instructions,
                upload PDF/DOCX, and track published grades
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-md border border-abes-border bg-abes-bg px-3 py-2 text-xs font-medium text-abes-navy focus:border-abes-maroon focus:outline-none"
            >
              <option value="">All Subjects</option>
              {subjects.map(([code, name]) => (
                <option key={code} value={code}>
                  {code} — {name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-abes-border bg-abes-bg px-3 py-2 text-xs font-medium text-abes-navy focus:border-abes-maroon focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="submitted">Submitted</option>
              <option value="late">Late</option>
              <option value="evaluated">Evaluated</option>
            </select>
          </div>
        </div>

        {statusMessage && (
          <div className="mt-4 flex items-center gap-2 rounded-md border border-abes-gold/50 bg-abes-bg px-4 py-2.5 text-xs font-medium text-abes-navy">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-abes-maroon" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
          >
            {errorMessage}
          </div>
        )}
      </section>

      {filteredAssignments.length === 0 ? (
        <section className="rounded-2xl border border-abes-border bg-abes-surface p-10 text-center text-sm text-abes-muted shadow-xs">
          No assignments found for the selected filters.
        </section>
      ) : (
        <section className="space-y-4">
          {filteredAssignments.map((asgn) => {
            const sub = asgn.mySubmission
            const status = getStatus(asgn)
            const isPastDeadline = nowMs > new Date(asgn.deadline).getTime()
            const canUpload =
              (!sub?.submittedAt && (!isPastDeadline || asgn.allowLateSubmission)) ||
              (sub?.submittedAt &&
                asgn.allowResubmission &&
                !sub?.evaluation?.evaluationPublished &&
                (!isPastDeadline || asgn.allowLateSubmission))

            return (
              <article
                key={asgn.id}
                className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-abes-maroon">
                        {asgn.subjectCode} • {asgn.subjectName}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          STATUS_STYLES[status]
                        }`}
                      >
                        {status}
                      </span>
                      {sub?.isLate && (
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                          Late Submission
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-abes-navy">{asgn.title}</h3>
                    <p className="mt-1 text-xs text-abes-muted">
                      Faculty:{' '}
                      <span className="font-medium text-abes-text">{asgn.facultyName}</span> • Max
                      Marks: <span className="font-medium text-abes-text">{asgn.maxMarks}</span>
                    </p>
                  </div>

                  <div className="flex flex-col items-start gap-1 text-xs text-abes-muted sm:items-end">
                    <span className="inline-flex items-center gap-1 font-medium text-abes-navy">
                      <Clock className="h-3.5 w-3.5 text-abes-maroon" />
                      Due: {new Date(asgn.deadline).toLocaleString()}
                    </span>
                    {asgn.attachment && (
                      <button
                        type="button"
                        onClick={() => downloadFile(asgn.attachment)}
                        className="inline-flex items-center gap-1 font-semibold text-abes-maroon hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download Attachment ({asgn.attachment.fileName})
                      </button>
                    )}
                  </div>
                </div>

                {(asgn.description || asgn.instructions) && (
                  <div className="mt-3 rounded-xl bg-abes-bg/70 p-3.5 text-xs text-abes-text">
                    {asgn.description && <p className="font-medium">{asgn.description}</p>}
                    {asgn.instructions && (
                      <p className="mt-1 text-abes-muted">
                        <strong className="text-abes-navy">Instructions:</strong>{' '}
                        {asgn.instructions}
                      </p>
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-col gap-3 border-t border-abes-border pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-abes-muted">
                    {sub?.submittedAt ? (
                      <div className="space-y-0.5">
                        <p className="font-medium text-abes-navy">
                          Submitted on {new Date(sub.submittedAt).toLocaleString()} (Attempt #
                          {sub.attemptCount})
                        </p>
                        {sub.file && (
                          <button
                            type="button"
                            onClick={() => downloadFile(sub.file)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-abes-maroon hover:underline"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {sub.file.fileName}
                          </button>
                        )}
                      </div>
                    ) : (
                      <span>No submission uploaded yet.</span>
                    )}
                  </div>

                  {canUpload && (
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-abes-maroon px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90">
                      <FileUp className="h-3.5 w-3.5" />
                      <span>
                        {submittingId === asgn.id
                          ? 'Uploading...'
                          : sub?.submittedAt
                            ? 'Resubmit PDF / DOCX'
                            : 'Upload PDF / DOCX'}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        disabled={submittingId === asgn.id}
                        onChange={(e) => handleFileUpload(asgn, e)}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {sub?.evaluation?.evaluationPublished ? (
                  <div className="mt-3 rounded-xl border border-abes-maroon/20 bg-abes-bg/60 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-abes-navy">
                        Published Score:{' '}
                        <span className="text-abes-maroon">
                          {sub.evaluation.obtainedMarks} / {sub.evaluation.maxMarks}
                        </span>
                        {sub.evaluation.grade ? ` (Grade: ${sub.evaluation.grade})` : ''}
                      </span>
                      {sub.evaluation.evaluatedAt && (
                        <span className="text-abes-muted">
                          Evaluated {new Date(sub.evaluation.evaluatedAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    {sub.evaluation.feedback && (
                      <p className="mt-1.5 text-abes-text">
                        <strong className="text-abes-navy">Teacher Feedback:</strong>{' '}
                        {sub.evaluation.feedback}
                      </p>
                    )}
                  </div>
                ) : (
                  sub?.submittedAt && (
                    <p className="mt-2 text-[11px] text-abes-muted">
                      Marks and feedback will appear once the teacher publishes evaluation results.
                    </p>
                  )
                )}
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}
