import { CodeField } from '@/components/coupons/CodeField'
import { RecipientPicker, type PickedPerson } from '@/components/coupons/RecipientPicker'
import { COURSES } from '@/lib/coupons'
import { formatRupees } from '@/lib/intake'

// The fields of "New code". Rendered inside an ActionForm on the Coupons page.
export function CouponFields({ initial }: { initial: PickedPerson[] }) {
  return (
    <>
      <fieldset className="cp-group">
        <legend>The code</legend>
        <label className="field wide">
          <span>Course</span>
          <select className="input" name="course" defaultValue="rmdm" required>
            {COURSES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({formatRupees(c.fee)})
              </option>
            ))}
          </select>
          <span className="small muted">The code works on this course only. The email links straight to its page with the code applied.</span>
        </label>
        <CodeField />
        <div className="cp-row">
          <label className="field">
            <span>Discount</span>
            <span className="cp-discount">
              <select className="input" name="kind" defaultValue="fixed" aria-label="Discount type">
                <option value="fixed">₹ off</option>
                <option value="percent">% off</option>
              </select>
              <input className="input" name="value" type="number" inputMode="decimal" min={1} step="any" required placeholder="7000" aria-label="Discount amount" />
            </span>
            <span className="small muted">A discount never goes below ₹1 or above the chosen course&apos;s fee.</span>
          </label>
          <label className="field">
            <span>Expires (optional)</span>
            <input className="input" name="expires" type="date" />
            <span className="small muted">Works until the end of that day, India time.</span>
          </label>
          <label className="field">
            <span>Uses allowed</span>
            <input className="input" name="maxUses" type="number" min={1} max={10000} defaultValue={1} required />
          </label>
        </div>
        <label className="field wide">
          <span>Internal note (optional)</span>
          <input className="input" name="note" maxLength={500} placeholder="Why this person gets it. Only the team sees this." />
        </label>
      </fieldset>

      <fieldset className="cp-group">
        <legend>Who gets it</legend>
        <RecipientPicker initial={initial} />
        <label className="field wide">
          <span>Or type emails</span>
          <textarea className="input" name="emails" rows={2} placeholder="one@example.com, two@example.com" />
        </label>
        <label className="check">
          <input type="checkbox" name="open" />
          <span>Anyone with the code can use it (not only these people)</span>
        </label>
      </fieldset>

      <fieldset className="cp-group">
        <legend>Email</legend>
        <label className="check">
          <input type="checkbox" name="sendNow" defaultChecked />
          <span>Email the code to these people now</span>
        </label>
        <label className="field wide">
          <span>Personal message (optional)</span>
          <textarea className="input" name="message" rows={3} maxLength={2000} placeholder="Added to the standard email, above the enrol button." />
        </label>
      </fieldset>
    </>
  )
}
