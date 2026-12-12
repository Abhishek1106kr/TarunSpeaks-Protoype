import type { FlagTone } from '@/components/ui'
import type { CouponStatus } from '@/lib/coupons'

export const statusFlag: Record<CouponStatus, { tone: FlagTone; label: string }> = {
  active: { tone: 'green', label: 'Active' },
  expired: { tone: 'amber', label: 'Expired' },
  used_up: { tone: 'blue', label: 'Used up' },
  disabled: { tone: 'off', label: 'Disabled' },
}
