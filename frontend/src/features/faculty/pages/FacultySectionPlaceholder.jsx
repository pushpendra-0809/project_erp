export default function FacultySectionPlaceholder({ title, description }) {
  return (
    <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs sm:p-8">
      <h2 className="text-xl font-semibold text-abes-navy">{title}</h2>
      <p className="mt-1.5 text-sm text-abes-muted">{description}</p>
      <div className="mt-6 flex items-center justify-center rounded-xl border border-dashed border-abes-border bg-abes-bg/60 py-16">
        <span className="text-sm font-medium text-abes-muted">
          Placeholder view — module pending (Phase 2 Stage B+)
        </span>
      </div>
    </section>
  )
}
