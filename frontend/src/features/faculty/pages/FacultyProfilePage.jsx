import { useState } from 'react'
import { User } from 'lucide-react'
import { useFacultyData } from '../../../hooks/useFacultyData'
import DemoDataBadge from '../components/DemoDataBadge'

const TABS = [
  { id: 'official', label: 'Official Details' },
  { id: 'contact', label: 'Contact & Qualifications' },
  { id: 'assignments', label: 'Assigned Subjects' },
]

function InfoField({ label, value }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl bg-abes-bg/70 px-3.5 py-2.5">
      <span className="text-[11px] font-medium text-abes-muted">{label}</span>
      <span className="text-xs font-semibold text-abes-text">{value || '—'}</span>
    </div>
  )
}

export default function FacultyProfilePage() {
  const { data, loading, error, refresh } = useFacultyData()
  const [activeTab, setActiveTab] = useState('official')

  if (loading) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Loading faculty profile...
      </div>
    )
  }

  if (error || !data?.profile) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-maroon shadow-xs">
        <span>{error || 'Unable to load faculty profile.'}</span>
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

  const { profile, assignments = [], isDemoData } = data

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-abes-maroon text-lg font-bold text-white shadow-xs">
              {profile.initials || <User className="h-7 w-7" />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold text-abes-navy">{profile.fullName}</h2>
                <DemoDataBadge visible={isDemoData} />
              </div>
              <p className="mt-1 text-xs text-abes-muted">
                {[profile.designation, profile.department].filter(Boolean).join(' • ')}
              </p>
              <p className="mt-0.5 text-xs text-abes-muted">
                Employee ID:{' '}
                <span className="font-medium text-abes-text">{profile.employeeCode}</span> • Email:{' '}
                <span className="font-medium text-abes-text">{profile.email}</span>
              </p>
            </div>
          </div>

          <div className="inline-flex flex-wrap rounded-md border border-abes-border bg-abes-bg p-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-abes-maroon text-white shadow-xs'
                    : 'text-abes-muted hover:text-abes-navy'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {activeTab === 'official' && (
        <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
          <h3 className="text-sm font-semibold text-abes-navy">Official Faculty Details</h3>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <InfoField label="Full Name" value={profile.fullName} />
            <InfoField label="Employee Code" value={profile.employeeCode} />
            <InfoField label="Designation" value={profile.designation} />
            <InfoField label="Department" value={profile.department} />
            <InfoField label="Institutional Email" value={profile.email} />
            <InfoField label="Date of Joining" value={profile.joiningDate} />
          </div>
        </section>
      )}

      {activeTab === 'contact' && (
        <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
          <h3 className="text-sm font-semibold text-abes-navy">
            Contact, Qualifications & Experience
          </h3>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InfoField label="Office / Cabin" value={profile.officeRoom} />
            <InfoField label="Contact Number" value={profile.phone} />
            <InfoField label="Academic Qualification" value={profile.qualification} />
            <InfoField label="Teaching Experience" value={profile.experience} />
          </div>
        </section>
      )}

      {activeTab === 'assignments' && (
        <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
          <h3 className="text-sm font-semibold text-abes-navy">Assigned Subjects & Sections</h3>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {assignments.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-abes-bg/70 px-4 py-3"
              >
                <div>
                  <p className="text-xs font-semibold text-abes-maroon">
                    {item.subjectCode} • {item.section}
                    {item.group && item.group !== 'All' ? ` (${item.group})` : ''}
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-abes-navy">{item.subjectName}</p>
                </div>
                {item.type && (
                  <span className="rounded-md bg-abes-surface px-2.5 py-0.5 text-xs font-semibold text-abes-navy">
                    {item.type}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
