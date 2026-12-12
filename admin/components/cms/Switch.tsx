'use client'

// An on/off switch: a real button with role="switch", so Space and Enter toggle it and screen readers say "on" or "off".
export function Switch({ checked, onChange, label, labelledBy, onText = 'On', offText = 'Off', hideText = false }: { checked: boolean; onChange: (next: boolean) => void; label?: string; labelledBy?: string; onText?: string; offText?: string; hideText?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} aria-labelledby={labelledBy} className="cms-switch" onClick={() => onChange(!checked)}>
      <span className="cms-switch-track" aria-hidden="true">
        <span className="cms-switch-thumb" />
      </span>
      {hideText ? null : <span className="cms-switch-text">{checked ? onText : offText}</span>}
    </button>
  )
}
