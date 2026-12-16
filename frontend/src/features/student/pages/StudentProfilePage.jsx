import { useState } from 'react'
import { User } from 'lucide-react'
import { useStudentData } from '../../../hooks/useStudentData'

const TABS = [
  { id: 'official', label: 'Official Details' },
  { id: 'personal', label: 'Personal & Family' },
  { id: 'qualification', label: 'Qualification & Other' },
]

function InfoField({ label, value }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl bg-abes-bg/60 px-3.5 py-2.5">
      <span className="text-[11px] font-medium text-abes-muted">{label}</span>
      <span className="text-xs font-semibold text-abes-text">{value || '—'}</span>
    </div>
  )
}

function AddressBlock({ title, address }) {
  return (
    <div className="rounded-xl border border-abes-border bg-abes-bg/40 p-4">
      <h4 className="text-xs font-semibold text-abes-navy uppercase">{title}</h4>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <InfoField label="Address" value={address?.address} />
        <InfoField label="City" value={address?.city} />
        <InfoField label="District" value={address?.district} />
        <InfoField label="State" value={address?.state} />
        <InfoField label="Country" value={address?.country} />
        <InfoField label="Pin Code" value={address?.pinCode} />
      </div>
    </div>
  )
}

export default function StudentProfilePage() {
  const { data, loading, error, refresh } = useStudentData()
  const [activeTab, setActiveTab] = useState('official')

  if (loading) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Loading student profile...
      </div>
    )
  }

  if (error || !data?.profile) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-maroon shadow-xs">
        <p>{error || 'Student profile is currently unavailable.'}</p>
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

  const { profile, meta } = data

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
                <h2 className="text-xl font-semibold text-abes-navy">{profile.name}</h2>
                <span className="rounded-md bg-abes-bg px-2.5 py-0.5 text-xs font-semibold text-abes-maroon">
                  {profile.admissionStatus}
                </span>
              </div>
              <p className="mt-1 text-xs text-abes-muted">
                {profile.course
                  ? `${profile.course}${profile.branch ? ` (${profile.branch})` : ''} • `
                  : ''}
                {profile.currentSem} • {meta.section} (Group {meta.labGroup})
              </p>
              <p className="mt-0.5 text-xs text-abes-muted">
                Admission No:{' '}
                <span className="font-medium text-abes-text">{profile.admissionNo}</span> • Reg No:{' '}
                <span className="font-medium text-abes-text">{profile.studentRegNo}</span>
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
          <h3 className="text-sm font-semibold text-abes-navy">Official Details</h3>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <InfoField label="Institute Name" value={profile.instituteName} />
            <InfoField label="Course" value={profile.course} />
            <InfoField label="Branch" value={profile.branch} />
            <InfoField label="Current Semester" value={profile.currentSem} />
            <InfoField label="Admission Batch" value={profile.admissionBatch} />
            <InfoField label="Admission Status" value={profile.admissionStatus} />
            <InfoField label="Admission Sub-Status" value={profile.admissionSubStatus} />
            <InfoField label="Admission Date" value={profile.admissionDate} />
            <InfoField label="Reporting Date" value={profile.reportingDate} />
            <InfoField label="Roll No" value={profile.rollNo} />
            <InfoField label="Registration Form No" value={profile.registrationFormNo} />
            <InfoField label="Enrollment No" value={profile.enrollmentNo} />
            <InfoField label="Email ID" value={profile.email} />
            <InfoField label="Hostel Required" value={profile.hostelReq} />
            <InfoField label="Transport Required" value={profile.transportReq} />
          </div>
        </section>
      )}

      {activeTab === 'personal' && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
            <h3 className="text-sm font-semibold text-abes-navy">Personal Information</h3>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <InfoField label="Date of Birth" value={profile.dateOfBirth} />
              <InfoField label="Gender" value={profile.personal?.gender} />
              <InfoField label="Nationality" value={profile.personal?.nationality} />
              <InfoField label="Category" value={profile.personal?.category} />
              <InfoField label="Mobile No" value={profile.personal?.mobileNo} />
              <InfoField label="Blood Group" value={profile.personal?.bloodGroup} />
              <InfoField label="Religion" value={profile.personal?.religion} />
              <InfoField label="Bank Account No" value={profile.personal?.bankAccountNo} />
            </div>
          </section>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
              <h3 className="text-sm font-semibold text-abes-navy">Father Information</h3>
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <InfoField label="Name" value={profile.father?.name} />
                <InfoField label="Profession Code" value={profile.father?.profession} />
                <InfoField label="Annual Income" value={profile.father?.annualIncome} />
                <InfoField label="Mobile No" value={profile.father?.mobileNo} />
                <InfoField label="Email" value={profile.father?.email} />
              </div>
            </section>

            <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
              <h3 className="text-sm font-semibold text-abes-navy">Mother Information</h3>
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <InfoField label="Name" value={profile.mother?.name} />
                <InfoField label="Profession Code" value={profile.mother?.profession} />
                <InfoField label="Annual Income" value={profile.mother?.annualIncome} />
                <InfoField label="Mobile No" value={profile.mother?.mobileNo} />
                <InfoField label="Email" value={profile.mother?.email} />
              </div>
            </section>
          </div>

          <section className="grid grid-cols-1 gap-4 rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs lg:grid-cols-2">
            <AddressBlock title="Permanent Address" address={profile.permanentAddress} />
            <AddressBlock title="Correspondence Address" address={profile.correspondenceAddress} />
          </section>
        </div>
      )}

      {activeTab === 'qualification' && (
        <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
          <h3 className="text-sm font-semibold text-abes-navy">Qualification & Other Details</h3>
          <div className="mt-4 flex items-center justify-center rounded-xl border border-dashed border-abes-border bg-abes-bg/60 py-12">
            <span className="text-xs font-medium text-abes-muted">
              No qualification or entrance exam records added yet.
            </span>
          </div>
        </section>
      )}
    </div>
  )
}
