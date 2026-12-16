import { useState } from 'react'
import AdminModal from './AdminModal'

const STATUS_OPTIONS = [
  { value: 'PRESENT', label: 'PRESENT (P)' },
  { value: 'ABSENT', label: 'ABSENT (A)' },
  { value: 'EXEMPT', label: 'EXEMPT (E)' },
]

export default function AttendanceCorrectionModal({
  record,
  studentLabel,
  classLabel,
  subjectLabel,
  onClose,
  onConfirm,
}) {
  const isAggregate = typeof record.total === 'number' && !record.status
  const [correctedStatus, setCorrectedStatus] = useState(record.status || 'PRESENT')
  const [presentCount, setPresentCount] = useState(String(record.present ?? 0))
  const [absentCount, setAbsentCount] = useState(String(record.absent ?? 0))
  const [exemptCount, setExemptCount] = useState(String(record.exempt ?? 0))
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const nextPresent = Math.max(0, Number.parseInt(presentCount, 10) || 0)
  const nextAbsent = Math.max(0, Number.parseInt(absentCount, 10) || 0)
  const nextExempt = Math.max(0, Number.parseInt(exemptCount, 10) || 0)
  const nextTotal = nextPresent + nextAbsent
  const nextPct = nextTotal > 0 ? ((nextPresent / nextTotal) * 100).toFixed(2) : '0.00'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const trimmed = reason.trim()
    if (!trimmed) {
      setError('A mandatory correction reason is required.')
      return
    }

    if (isAggregate) {
      if (
        Number.isNaN(Number(presentCount)) ||
        Number.isNaN(Number(absentCount)) ||
        Number.isNaN(Number(exemptCount)) ||
        nextPresent < 0 ||
        nextAbsent < 0 ||
        nextExempt < 0
      ) {
        setError('Attendance counts must be valid non-negative integers.')
        return
      }
      if (
        nextPresent === (record.present ?? 0) &&
        nextAbsent === (record.absent ?? 0) &&
        nextExempt === (record.exempt ?? 0)
      ) {
        setError('Please modify at least one attendance count before saving.')
        return
      }
      setSubmitting(true)
      try {
        await onConfirm({
          present: nextPresent,
          absent: nextAbsent,
          exempt: nextExempt,
          reason: trimmed,
        })
        onClose()
      } catch (err) {
        setError(err?.message || 'Unable to apply attendance correction.')
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (correctedStatus === record.status) {
      setError('Please select a different status from the current attendance value.')
      return
    }

    setSubmitting(true)
    try {
      await onConfirm({ correctedStatus, reason: trimmed })
      onClose()
    } catch (err) {
      setError(err?.message || 'Unable to apply attendance correction.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AdminModal
      title="Correct Attendance Record"
      subtitle="All attendance corrections are immutable, require a reason, and generate an audit log entry."
      onClose={onClose}
      maxWidthClass="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-md border border-abes-border bg-abes-bg px-4 py-2 text-xs font-semibold text-abes-navy hover:bg-abes-surface disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="attendance-correction-form"
            disabled={submitting}
            className="rounded-md bg-abes-maroon px-4 py-2 text-xs font-semibold text-white hover:bg-abes-maroon/90 disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Confirm Correction'}
          </button>
        </>
      }
    >
      <form id="attendance-correction-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-md border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-abes-border bg-abes-bg/70 p-3.5 text-xs space-y-1">
          <p className="font-semibold text-abes-navy">{studentLabel}</p>
          <p className="text-abes-muted">
            {classLabel} • {subjectLabel}
          </p>
          <p className="text-abes-muted">
            {isAggregate ? (
              <>
                Current:{' '}
                <span className="font-semibold text-abes-maroon">
                  P:{record.present ?? 0} / A:{record.absent ?? 0} / E:{record.exempt ?? 0} (Total{' '}
                  {record.total ?? 0})
                </span>
              </>
            ) : (
              <>
                Date: <span className="font-medium text-abes-navy">{record.attendanceDate}</span> •
                Current Status:{' '}
                <span className="font-semibold text-abes-maroon">{record.status}</span>
              </>
            )}
          </p>
        </div>

        {isAggregate ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-abes-muted uppercase">
                  Present *
                </label>
                <input
                  type="number"
                  min={0}
                  value={presentCount}
                  onChange={(e) => {
                    setError('')
                    setPresentCount(e.target.value)
                  }}
                  className="w-full rounded-md border border-abes-border bg-abes-bg px-3 py-2 text-xs text-abes-navy focus:border-abes-maroon focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-abes-muted uppercase">
                  Absent *
                </label>
                <input
                  type="number"
                  min={0}
                  value={absentCount}
                  onChange={(e) => {
                    setError('')
                    setAbsentCount(e.target.value)
                  }}
                  className="w-full rounded-md border border-abes-border bg-abes-bg px-3 py-2 text-xs text-abes-navy focus:border-abes-maroon focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-abes-muted uppercase">
                  Exempt (Neutral)
                </label>
                <input
                  type="number"
                  min={0}
                  value={exemptCount}
                  onChange={(e) => {
                    setError('')
                    setExemptCount(e.target.value)
                  }}
                  className="w-full rounded-md border border-abes-border bg-abes-bg px-3 py-2 text-xs text-abes-navy focus:border-abes-maroon focus:outline-none"
                />
              </div>
            </div>
            <p className="text-[11px] text-abes-muted">
              Updated Conducted Total (Present + Absent, Exempt excluded):{' '}
              <span className="font-semibold text-abes-navy">
                {nextTotal} ({nextPct}%)
              </span>
            </p>
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-xs font-semibold text-abes-muted uppercase">
              Corrected Status *
            </label>
            <select
              value={correctedStatus}
              onChange={(e) => {
                setError('')
                setCorrectedStatus(e.target.value)
              }}
              className="w-full rounded-md border border-abes-border bg-abes-bg px-3 py-2 text-xs text-abes-navy focus:border-abes-maroon focus:outline-none"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-abes-muted uppercase">
            Mandatory Correction Reason *
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => {
              setError('')
              setReason(e.target.value)
            }}
            placeholder="e.g. Approved medical exemption certificate #MED-204"
            className="w-full rounded-md border border-abes-border bg-abes-bg px-3 py-2 text-xs text-abes-navy focus:border-abes-maroon focus:outline-none"
          />
        </div>
      </form>
    </AdminModal>
  )
}
