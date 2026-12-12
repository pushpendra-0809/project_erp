import { Link } from 'react-router'
import { ArrowRight, ClipboardCheck } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

const PIE_COLORS = ['var(--abes-maroon)', 'var(--abes-border)']

export default function AttendanceSummaryCard({ attendance }) {
  if (!attendance) return null

  const { headlinePercentage, calculatedSummary, subjects = [] } = attendance

  const pieData = [
    { name: 'Attended', value: Number(headlinePercentage) },
    { name: 'Absent', value: Number((100 - Number(headlinePercentage)).toFixed(2)) },
  ]

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
      <div className="flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-abes-navy">Attendance</h3>
            <p className="mt-1 text-xs text-abes-muted">
              Overall attendance & subject-wise overview
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
            <ClipboardCheck className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-5 flex flex-1 flex-col items-center justify-center gap-5 rounded-xl bg-abes-bg p-5">
          <div className="relative h-52 w-52 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={64}
                  outerRadius={92}
                  startAngle={90}
                  endAngle={-270}
                  strokeWidth={0}
                >
                  {pieData.map((entry, index) => (
                    <Cell key={entry.name} fill={PIE_COLORS[index]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => `${value}%`}
                  contentStyle={{
                    backgroundColor: 'var(--abes-surface)',
                    borderColor: 'var(--abes-border)',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: 'var(--abes-text)', fontWeight: 600 }}
                  labelStyle={{ color: 'var(--abes-navy)' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold tracking-tight text-abes-navy">
                {headlinePercentage}%
              </span>
              <span className="text-xs font-medium text-abes-muted">Overall</span>
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-3 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-abes-surface px-3.5 py-2.5">
              <span className="inline-flex items-center gap-2 text-abes-text">
                <span className="h-2.5 w-2.5 rounded-full bg-abes-maroon" />
                Present
              </span>
              <span className="font-semibold text-abes-navy">
                {calculatedSummary.present} / {calculatedSummary.totalLectures}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-abes-surface px-3.5 py-2.5">
              <span className="inline-flex items-center gap-2 text-abes-text">
                <span className="h-2.5 w-2.5 rounded-full bg-abes-border" />
                Absent
              </span>
              <span className="font-semibold text-abes-muted">
                {calculatedSummary.absent} lectures
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-abes-border pt-3 text-xs">
        <span className="text-abes-muted">{subjects.length} subjects tracked</span>
        <Link
          to="/student/attendance"
          className="inline-flex items-center gap-1 font-medium text-abes-maroon hover:underline"
        >
          View all subjects
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  )
}
