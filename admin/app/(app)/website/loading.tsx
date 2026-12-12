// Website pages: a title, two site panels and a short list.
export default function Loading() {
  return (
    <div className="page skel-page cms-page" aria-busy="true" aria-live="polite">
      <span className="visually-hidden">Loading</span>
      <div aria-hidden="true">
        <span className="skeleton title" />
        <span className="skeleton sub" />
      </div>
      <div className="cms-sites" aria-hidden="true">
        {[0, 1].map((i) => (
          <div key={i} className="panel cms-skel-panel">
            <span className="skeleton line" style={{ width: '40%' }} />
            <span className="skeleton line short" style={{ width: '25%' }} />
            <span className="skeleton row" />
          </div>
        ))}
      </div>
      <ul className="skel-list" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <li key={i}>
            <span className="skel-lines">
              <span className="skeleton line" style={{ width: `${58 - (i % 3) * 10}%` }} />
              <span className="skeleton line short" style={{ width: `${34 - (i % 2) * 8}%` }} />
            </span>
            <span className="skeleton flagish" />
          </li>
        ))}
      </ul>
    </div>
  )
}
