// Shown while a page's data loads: a quiet skeleton in the shape of a page title, a toolbar and a list.
export default function Loading() {
  return (
    <div className="page skel-page" aria-busy="true" aria-live="polite">
      <span className="visually-hidden">Loading</span>
      <div className="skel-head" aria-hidden="true">
        <span className="skeleton title" />
        <span className="skeleton sub" />
      </div>
      <div className="skel-bar" aria-hidden="true">
        <span className="skeleton chip" />
        <span className="skeleton chip" />
        <span className="skeleton chip" />
      </div>
      <ul className="skel-list" aria-hidden="true">
        {Array.from({ length: 7 }, (_, i) => (
          <li key={i}>
            <span className="skeleton dot" />
            <span className="skel-lines">
              <span className="skeleton line" style={{ width: `${62 - (i % 3) * 12}%` }} />
              <span className="skeleton line short" style={{ width: `${38 - (i % 2) * 10}%` }} />
            </span>
            <span className="skeleton flagish" />
          </li>
        ))}
      </ul>
    </div>
  )
}
