import s from '../leads/pipeline.module.css'

// Skeleton in the shape of a list while it loads.
export default function Loading() {
  return (
    <div className={`page ${s.scope} ${s.page}`} aria-busy="true" aria-label="Loading">
      <span className={`${s.skel} ${s.skelTitle}`} />
      <span className={`${s.skel} ${s.skelSub}`} />
      <div>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className={s.skelRow}>
            <span className={s.skel} />
            <span className={s.skel} />
            <span className={s.skel} />
            <span className={s.skel} />
          </div>
        ))}
      </div>
    </div>
  )
}
