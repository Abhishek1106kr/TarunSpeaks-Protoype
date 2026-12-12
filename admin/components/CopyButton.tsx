'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

export function CopyButton({ value, label = 'Copy', className = 'btn btn-quiet btn-tiny' }: { value: string; label?: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setState('copied')
    } catch {
      setState('failed')
    }
    setTimeout(() => setState('idle'), 2000)
  }
  return (
    <button type="button" className={className} onClick={copy}>
      {state === 'copied' ? <Check className="icon-sm" aria-hidden="true" /> : <Copy className="icon-sm" aria-hidden="true" />}
      <span aria-live="polite">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Select and copy' : label}</span>
    </button>
  )
}

// A code block with its Copy button inside the top-right corner. `label` names the block for screen readers.
export function CodeBlock({ value, label }: { value: string; label: string }) {
  return (
    <div className="code-block">
      <pre className="code" aria-label={label}>
        <code>{value}</code>
      </pre>
      <CopyButton value={value} className="copy-btn" />
    </div>
  )
}
