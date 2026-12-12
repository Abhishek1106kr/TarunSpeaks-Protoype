// The editor: a title, then labelled fields and a list.
export default function Loading() {
  return (
    <div className="page skel-page cms-page" aria-busy="true" aria-live="polite">
      <span className="visually-hidden">Loading the editor</span>
      <div aria-hidden="true">
        <span className="skeleton line short" style={{ width: 160 }} />
        <span className="skeleton title" style={{ marginTop: 10 }} />
        <span className="skeleton sub" />
      </div>
      <div className="cms-form" aria-hidden="true">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="cms-skel-field">
            <span className="skeleton line" style={{ width: 120 }} />
            <span className="skeleton row" />
          </div>
        ))}
        <div className="cms-skel-field">
          <span className="skeleton line" style={{ width: 160 }} />
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i} className="skeleton row" />
          ))}
        </div>
      </div>
    </div>
  )
}
