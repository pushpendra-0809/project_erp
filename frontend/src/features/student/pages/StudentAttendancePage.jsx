import { ClipboardCheck } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useStudentData } from '../../../hooks/useStudentData'

export default function StudentAttendancePage() {
  const { data, loading, error, refresh } = useStudentData()

  if (loading) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Loading attendance records...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-maroon shadow-xs">
        <p>{error || 'Attendance records are currently unavailable.'}</p>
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

  const { attendance, meta } = data
  const { headlinePercentage, calculatedSummary, subjects } = attendance

  const chartData = subjects.map((s) => ({
    code: s.code,
    percentage: s.percentage,
  }))

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
              <ClipboardCheck className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-abes-navy">Subject-wise Attendance</h2>
              <p className="text-xs text-abes-muted">
                {meta.semester} • {meta.section} (Group {meta.labGroup})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-xl bg-abes-bg px-4 py-2.5">
              <p className="text-[11px] font-medium text-abes-muted">Overall Attendance</p>
              <p className="text-xl font-bold text-abes-navy">{headlinePercentage}%</p>
              <p className="text-[11px] text-abes-muted">
                {calculatedSummary.present} / {calculatedSummary.totalLectures} lectures
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
        <h3 className="text-base font-semibold text-abes-navy">Attendance by Subject (%)</h3>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 24 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
              <XAxis
                dataKey="code"
                tick={{ fontSize: 11, fill: '#64748b' }}
                angle={-25}
                textAnchor="end"
                interval={0}
              />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--abes-surface)',
                  borderColor: 'var(--abes-border)',
                  borderRadius: '0.75rem',
                  fontSize: '12px',
                }}
                itemStyle={{ color: 'var(--abes-text)', fontWeight: 600 }}
                labelStyle={{ color: 'var(--abes-navy)' }}
              />
              <Bar
                dataKey="percentage"
                name="Attendance %"
                fill="var(--abes-maroon)"
                radius={[6, 6, 0, 0]}
                barSize={28}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-abes-border bg-abes-surface shadow-xs">
        <div className="border-b border-abes-border px-6 py-4">
          <h3 className="text-base font-semibold text-abes-navy">Detailed Attendance Register</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-abes-bg text-xs font-semibold text-abes-navy uppercase">
              <tr>
                <th className="px-6 py-3">Code</th>
                <th className="px-6 py-3">Subject</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Present</th>
                <th className="px-4 py-3 text-right">Absent</th>
                <th className="px-6 py-3 text-right">Percentage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-abes-border">
              {subjects.map((subj) => (
                <tr key={subj.code} className="hover:bg-abes-bg/40">
                  <td className="px-6 py-3 font-medium text-abes-maroon">{subj.code}</td>
                  <td className="px-6 py-3 text-abes-text">{subj.name}</td>
                  <td className="px-4 py-3 text-right text-abes-text">{subj.total}</td>
                  <td className="px-4 py-3 text-right text-abes-text">{subj.present}</td>
                  <td className="px-4 py-3 text-right text-abes-muted">{subj.absent}</td>
                  <td className="px-6 py-3 text-right font-semibold text-abes-navy">
                    {subj.percentage}%
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-abes-bg font-semibold text-abes-navy">
              <tr>
                <td className="px-6 py-3" colSpan={2}>
                  Total
                </td>
                <td className="px-4 py-3 text-right">{calculatedSummary.totalLectures}</td>
                <td className="px-4 py-3 text-right">{calculatedSummary.present}</td>
                <td className="px-4 py-3 text-right">{calculatedSummary.absent}</td>
                <td className="px-6 py-3 text-right">{headlinePercentage}%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  )
}
