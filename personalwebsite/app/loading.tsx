// Shown while a page is on its way during client navigation: the page's own shapes, without words.
export default function Loading() {
  return (
    <div className="page-skeleton" role="status" aria-live="polite">
      <span className="visually-hidden">Loading the page</span>
      <div className="page-skeleton-bar skeleton-block" />
      <div className="page-skeleton-hero wrap">
        <div className="page-skeleton-copy">
          <div className="skeleton-block page-skeleton-title" />
          <div className="skeleton-block page-skeleton-title page-skeleton-short" />
          <div className="skeleton-block page-skeleton-line" />
          <div className="skeleton-block page-skeleton-line page-skeleton-short" />
          <div className="skeleton-block page-skeleton-button" />
        </div>
        <div className="skeleton-block page-skeleton-photo" />
      </div>
    </div>
  )
}
