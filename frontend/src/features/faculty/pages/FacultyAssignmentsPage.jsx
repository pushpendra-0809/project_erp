import { useState } from 'react'
import {
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Lock,
  Plus,
  Send,
  Trash2,
} from 'lucide-react'
import { useFacultyAssignments } from '../../../hooks/useAssignments'
import { exportAssignmentsWorkbook } from '../../../lib/excelExport'
import AssignmentFormModal from '../components/AssignmentFormModal'
import DemoDataBadge from '../components/DemoDataBadge'

const STATUS_BADGE = {
  pending: 'text-abes-muted',
  submitted: 'text-emerald-700 dark:text-emerald-400',
  late: 'text-amber-700 dark:text-amber-400',
  evaluated: 'text-abes-maroon dark:text-rose-300',
}

export default function FacultyAssignmentsPage() {
  const {
    data,
    loading,
    error,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    evaluateSubmission,
    togglePublishEvaluations,
    downloadFile,
  } = useFacultyAssignments()

  const [classFilter, setClassFilter] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [modalState, setModalState] = useState({ open: false, assignment: null })
  const [evalDrafts, setEvalDrafts] = useState({})
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [exporting, setExporting] = useState(false)

  if (loading || !data) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Loading assignment workspace...
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-maroon shadow-xs">
        {error}
      </div>
    )
  }

  const {
    profile,
    facultyAssignments = [],
    rosters = {},
    assignments = [],
    submissions = [],
  } = data

  const uniqueSections = [...new Set(facultyAssignments.map((a) => a.section))]
  const uniqueSubjects = [
    ...new Map(facultyAssignments.map((a) => [a.subjectCode, a.subjectName])).entries(),
  ]

  const filteredAssignments = assignments.filter((a) => {
    if (classFilter && a.section !== classFilter) return false
    if (subjectFilter && a.subjectCode !== subjectFilter) return false
    return true
  })

  const activeAssignment =
    filteredAssignments.find((a) => a.id === selectedAssignmentId) || filteredAssignments[0] || null

  const getAssignmentSubmissionCount = (assignmentId) =>
    submissions.filter((s) => s.assignmentId === assignmentId && s.submittedAt !== null).length

  const buildMergedRows = (assignmentList) => {
    return assignmentList.flatMap((asgn) => {
      const roster = rosters[`${asgn.section}::${asgn.subjectCode}`] ?? []
      const rosterRolls = new Set(roster.map((s) => s.rollNumber))
      const extraSubmitters = submissions
        .filter((s) => s.assignmentId === asgn.id && !rosterRolls.has(s.studentRollNumber))
        .map((s) => ({ rollNumber: s.studentRollNumber, fullName: s.studentName }))

      return [...roster, ...extraSubmitters].map((student) => {
        const sub = submissions.find(
          (s) => s.assignmentId === asgn.id && s.studentRollNumber === student.rollNumber
        )
        const derivedStatus = !sub
          ? 'pending'
          : sub.evaluation?.obtainedMarks !== null && sub.evaluation?.obtainedMarks !== undefined
            ? 'evaluated'
            : sub.isLate
              ? 'late'
              : sub.submittedAt
                ? 'submitted'
                : 'pending'

        return {
          assignmentId: asgn.id,
          assignmentTitle: asgn.title,
          section: asgn.section,
          subjectCode: asgn.subjectCode,
          subjectName: asgn.subjectName,
          maxMarks: asgn.maxMarks,
          rollNumber: student.rollNumber,
          studentName: student.fullName,
          status: derivedStatus,
          submittedAt: sub?.submittedAt || null,
          isLate: Boolean(sub?.isLate),
          file: sub?.file || null,
          obtainedMarks: sub?.evaluation?.obtainedMarks ?? null,
          grade: sub?.evaluation?.grade ?? null,
          feedback: sub?.evaluation?.feedback ?? '',
          evaluationPublished: Boolean(sub?.evaluation?.evaluationPublished),
        }
      })
    })
  }

  const activeRows = activeAssignment
    ? buildMergedRows([activeAssignment]).filter((row) =>
        statusFilter === 'all' ? true : row.status === statusFilter
      )
    : []

  const getDraft = (row) => {
    const key = `${row.assignmentId}::${row.rollNumber}`
    return (
      evalDrafts[key] ?? {
        obtainedMarks: row.obtainedMarks !== null ? String(row.obtainedMarks) : '0',
        feedback: row.feedback || '',
      }
    )
  }

  const updateDraft = (row, field, value) => {
    const key = `${row.assignmentId}::${row.rollNumber}`
    const current = getDraft(row)
    setEvalDrafts((prev) => ({
      ...prev,
      [key]: { ...current, [field]: value },
    }))
    setErrorMessage('')
  }

  const handleSaveEvaluation = async (row, publishNow) => {
    const draft = getDraft(row)
    setErrorMessage('')
    setStatusMessage('')
    try {
      await evaluateSubmission({
        assignmentId: row.assignmentId,
        studentRollNumber: row.rollNumber,
        studentName: row.studentName,
        obtainedMarks: draft.obtainedMarks,
        feedback: draft.feedback,
        publishEvaluation: publishNow ?? row.evaluationPublished,
      })
      setStatusMessage(
        `Saved evaluation for ${row.studentName} (${draft.obtainedMarks}/${row.maxMarks}).`
      )
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to save evaluation.')
    }
  }

  const handleDelete = async (assignment) => {
    setErrorMessage('')
    setStatusMessage('')
    try {
      await deleteAssignment(assignment.id)
      setStatusMessage(`Deleted assignment "${assignment.title}".`)
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to delete assignment.')
    }
  }

  const handleExportExcel = async () => {
    setExporting(true)
    setErrorMessage('')
    try {
      const targetAssignments = activeAssignment ? [activeAssignment] : filteredAssignments
      const rowsToExport = buildMergedRows(targetAssignments).filter((row) =>
        statusFilter === 'all' ? true : row.status === statusFilter
      )
      await exportAssignmentsWorkbook({
        rows: rowsToExport,
        filterLabel: activeAssignment ? activeAssignment.subjectCode : classFilter || 'All',
      })
      setStatusMessage('Exported assignment report as .xlsx workbook.')
    } catch (err) {
      setErrorMessage(err?.message || 'Excel export failed.')
    } finally {
      setExporting(false)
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
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold text-abes-navy">
                  Assignments &amp; Evaluation
                </h2>
                <DemoDataBadge visible={Boolean(data?.isDemoData)} />
              </div>
              <p className="text-xs text-abes-muted">
                Create assignments, review student submissions, publish grades, and export Excel
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={exporting || filteredAssignments.length === 0}
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-md border border-abes-border bg-abes-bg px-3.5 py-2 text-xs font-semibold text-abes-navy transition-colors hover:bg-abes-border/50 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              <span>{exporting ? 'Exporting...' : 'Export .xlsx'}</span>
            </button>
            <button
              type="button"
              onClick={() => setModalState({ open: true, assignment: null })}
              className="inline-flex items-center gap-1.5 rounded-md bg-abes-maroon px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              <span>Create Assignment</span>
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-abes-border pt-4">
          <select
            aria-label="Filter by class section"
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value)
              setSelectedAssignmentId('')
            }}
            className="rounded-md border border-abes-border bg-abes-bg px-3 py-1.5 text-xs font-medium text-abes-navy focus:border-abes-maroon focus:outline-none"
          >
            <option value="">All Classes</option>
            {uniqueSections.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value)
              setSelectedAssignmentId('')
            }}
            className="rounded-md border border-abes-border bg-abes-bg px-3 py-1.5 text-xs font-medium text-abes-navy focus:border-abes-maroon focus:outline-none"
          >
            <option value="">All Subjects</option>
            {uniqueSubjects.map(([code, name]) => (
              <option key={code} value={code}>
                {code} — {name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by submission status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-abes-border bg-abes-bg px-3 py-1.5 text-xs font-medium text-abes-navy focus:border-abes-maroon focus:outline-none"
          >
            <option value="all">All Submission Statuses</option>
            <option value="pending">Pending / Missing</option>
            <option value="submitted">Submitted</option>
            <option value="late">Late</option>
            <option value="evaluated">Evaluated</option>
          </select>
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

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {filteredAssignments.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-abes-border bg-abes-surface p-8 text-center text-sm text-abes-muted shadow-xs">
            No assignments match the selected filters.
          </div>
        ) : (
          filteredAssignments.map((asgn) => {
            const isSelected = activeAssignment?.id === asgn.id
            const rosterSize = (rosters[`${asgn.section}::${asgn.subjectCode}`] ?? []).length
            const subCount = getAssignmentSubmissionCount(asgn.id)

            return (
              <article
                key={asgn.id}
                onClick={() => setSelectedAssignmentId(asgn.id)}
                className={`cursor-pointer rounded-2xl border bg-abes-surface p-4 shadow-xs transition-colors ${
                  isSelected
                    ? 'border-abes-maroon ring-1 ring-abes-maroon/25'
                    : 'border-abes-border hover:border-abes-navy/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-abes-maroon">
                      {asgn.section} • {asgn.subjectCode}
                    </span>
                    <h3 className="mt-0.5 text-sm font-semibold text-abes-navy">{asgn.title}</h3>
                  </div>
                  <span
                    className={`shrink-0 text-[10px] font-semibold uppercase ${
                      asgn.status === 'published'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-abes-muted'
                    }`}
                  >
                    {asgn.status}
                  </span>
                </div>

                <p className="mt-2 line-clamp-2 text-xs text-abes-muted">{asgn.description}</p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-abes-border pt-2.5 text-[11px] text-abes-muted">
                  <span>Due: {new Date(asgn.deadline).toLocaleString()}</span>
                  <span className="font-semibold text-abes-navy">
                    {subCount}/{rosterSize} submitted • {asgn.maxMarks} marks
                  </span>
                </div>

                <div
                  className="mt-3 flex flex-wrap items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setModalState({ open: true, assignment: asgn })}
                      className="inline-flex items-center gap-1 rounded-md border border-abes-border bg-abes-bg px-2.5 py-1 text-[11px] font-semibold text-abes-navy hover:bg-abes-border/50"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(asgn)}
                      className="inline-flex items-center gap-1 rounded-md border border-abes-border bg-abes-bg px-2.5 py-1 text-[11px] font-semibold text-abes-maroon hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete
                    </button>
                  </div>

                  {asgn.attachment && (
                    <button
                      type="button"
                      onClick={() => downloadFile(asgn.attachment)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-abes-maroon hover:underline"
                    >
                      <Download className="h-3 w-3" />
                      Attachment
                    </button>
                  )}
                </div>
              </article>
            )
          })
        )}
      </section>

      {activeAssignment && (
        <section className="overflow-hidden rounded-2xl border border-abes-border bg-abes-surface shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-abes-border bg-abes-bg/50 px-6 py-4">
            <div>
              <h3 className="text-base font-semibold text-abes-navy">
                Submissions &amp; Evaluation — {activeAssignment.title}
              </h3>
              <p className="text-xs text-abes-muted">
                {activeAssignment.section} • {activeAssignment.subjectCode} (
                {activeAssignment.subjectName}) • Max Marks: {activeAssignment.maxMarks}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {activeAssignment.evaluationsLocked ? (
                <div className="inline-flex items-center gap-1.5 rounded-md border border-abes-border bg-abes-surface px-3.5 py-1.5 text-xs font-semibold text-abes-muted">
                  <Lock className="h-3.5 w-3.5 text-abes-maroon" />
                  <span>Evaluations Published (Final)</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    setErrorMessage('')
                    try {
                      await togglePublishEvaluations(activeAssignment.id, true)
                      setStatusMessage(
                        `Published evaluations for "${activeAssignment.title}". Grades are now final and locked.`
                      )
                    } catch (err) {
                      setErrorMessage(err?.message || 'Unable to publish evaluations.')
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-abes-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  <Send className="h-3.5 w-3.5" />
                  Publish Evaluations
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="bg-abes-bg text-xs font-semibold text-abes-navy uppercase">
                <tr>
                  <th className="px-6 py-3">Roll No</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Submitted At</th>
                  <th className="px-4 py-3">File</th>
                  <th className="px-4 py-3">Marks (/{activeAssignment.maxMarks})</th>
                  <th className="px-4 py-3">Feedback</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-abes-border">
                {activeRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-8 text-center text-xs text-abes-muted">
                      No student records match the current status filter.
                    </td>
                  </tr>
                ) : (
                  activeRows.map((row) => {
                    const draft = getDraft(row)
                    const hasSubmission = Boolean(row.submittedAt || row.file)
                    const isLocked = Boolean(activeAssignment.evaluationsLocked)
                    return (
                      <tr
                        key={`${row.assignmentId}-${row.rollNumber}`}
                        className="hover:bg-abes-bg/40"
                      >
                        <td className="px-6 py-3 font-medium text-abes-maroon">{row.rollNumber}</td>
                        <td className="px-4 py-3 font-medium text-abes-text">{row.studentName}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${
                              STATUS_BADGE[row.status] || STATUS_BADGE.pending
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-abes-muted">
                          {row.submittedAt ? new Date(row.submittedAt).toLocaleString() : '—'}
                        </td>
                        <td className="px-4 py-3">
                          {row.file ? (
                            <button
                              type="button"
                              onClick={() => downloadFile(row.file)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-abes-navy hover:text-abes-maroon hover:underline"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span className="max-w-28 truncate">{row.file.fileName}</span>
                            </button>
                          ) : (
                            <span className="text-xs text-abes-muted">No file</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            disabled={!hasSubmission || isLocked}
                            value={draft.obtainedMarks}
                            onChange={(e) =>
                              updateDraft(
                                row,
                                'obtainedMarks',
                                e.target.value.replace(/[^0-9]/g, '')
                              )
                            }
                            placeholder="0"
                            aria-label={`Marks for ${row.studentName}`}
                            className="w-16 rounded-md border border-abes-border bg-abes-bg px-2 py-1 text-center text-xs font-semibold text-abes-navy focus:border-abes-maroon focus:outline-none disabled:cursor-not-allowed disabled:opacity-55"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            disabled={!hasSubmission || isLocked}
                            value={draft.feedback}
                            onChange={(e) => updateDraft(row, 'feedback', e.target.value)}
                            placeholder={hasSubmission ? 'Add feedback...' : 'Awaiting upload'}
                            aria-label={`Feedback for ${row.studentName}`}
                            className="w-44 rounded-md border border-abes-border bg-abes-bg px-2.5 py-1 text-xs text-abes-text focus:border-abes-maroon focus:outline-none disabled:cursor-not-allowed disabled:opacity-55"
                          />
                        </td>
                        <td className="px-6 py-3 text-right">
                          <button
                            type="button"
                            disabled={!hasSubmission || isLocked}
                            onClick={() => handleSaveEvaluation(row, row.evaluationPublished)}
                            className="rounded-md border border-abes-border bg-abes-bg px-3 py-1 text-xs font-semibold text-abes-navy transition-colors hover:bg-abes-border/60 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            Save
                          </button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {modalState.open && (
        <AssignmentFormModal
          initialAssignment={modalState.assignment}
          facultyAssignments={facultyAssignments}
          facultyName={profile?.fullName}
          hasSubmissions={
            modalState.assignment
              ? getAssignmentSubmissionCount(modalState.assignment.id) > 0
              : false
          }
          onClose={() => setModalState({ open: false, assignment: null })}
          onSubmit={async (payload, validatedFile) => {
            if (modalState.assignment) {
              await updateAssignment(modalState.assignment.id, payload, validatedFile)
              setStatusMessage(`Updated assignment "${payload.title}".`)
            } else {
              await createAssignment(payload, validatedFile)
              setStatusMessage(
                payload.status === 'published'
                  ? `Published assignment "${payload.title}".`
                  : `Saved draft "${payload.title}".`
              )
            }
          }}
        />
      )}
    </div>
  )
}
