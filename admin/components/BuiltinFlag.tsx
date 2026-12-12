import { setBuiltinFlagAction } from '@/app/(app)/actions'

// A flag that is also a button: flips one switch of a built-in agent (On/Off, or approval). Works without JavaScript.
// On is green. For approval, "needs approval" is the calm default and "writes directly" is amber.
export function BuiltinFlag({ agentKey, field, value, onLabel, offLabel, agentName }: { agentKey: string; field: 'enabled' | 'needsApproval'; value: boolean; onLabel: string; offLabel: string; agentName?: string }) {
  const what = field === 'enabled' ? `${agentName ?? 'Agent'} is ${value ? 'on' : 'off'}` : `${agentName ?? 'Agent'}: ${value ? onLabel : offLabel}`
  return (
    <form action={setBuiltinFlagAction}>
      <input type="hidden" name="key" value={agentKey} />
      <input type="hidden" name="field" value={field} />
      <input type="hidden" name="value" value={String(!value)} />
      <button type="submit" className="state-pill" data-field={field} aria-pressed={value} aria-label={`${what}. Select to switch.`} title="Select to switch">
        {value ? onLabel : offLabel}
      </button>
    </form>
  )
}
