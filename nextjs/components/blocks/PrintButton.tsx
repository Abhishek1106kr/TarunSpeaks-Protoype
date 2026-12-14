'use client'

// Prints the policy document (or saves it as a PDF from the browser's print dialog).
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="legal-print inline-flex min-h-10 items-center gap-2 rounded-[0.4rem] border border-[#d6dae2] px-3 font-medium text-ink hover:border-ink">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v8H6z" /></svg>
      Print or save as PDF
    </button>
  )
}
