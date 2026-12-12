import s from './pipeline.module.css'

// Skeleton in the shape of the lead table while the list loads.
export default function Loading() {
  return (
    <div className={`page ${s.scope} ${s.page}`} aria-busy="true" aria-label="Loading leads">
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
