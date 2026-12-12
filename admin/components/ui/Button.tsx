import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'

export type ButtonVariant = 'primary' | 'quiet' | 'ghost' | 'danger'
type Common = { variant?: ButtonVariant; tiny?: boolean; icon?: ReactNode; className?: string; children?: ReactNode }

// Primary: the one action on a screen (brand blue). Quiet: bordered, for secondary actions. Ghost: text only. Tiny: 26px, for inline row actions.
export function buttonClass({ variant = 'quiet', tiny = false, className = '' }: Pick<Common, 'variant' | 'tiny' | 'className'> = {}) {
  return ['btn', `btn-${variant}`, tiny ? 'btn-tiny' : '', className].filter(Boolean).join(' ')
}

export function Button({ variant, tiny, icon, className, children, type = 'button', ...rest }: Common & Omit<ComponentProps<'button'>, 'className' | 'children'>) {
  return (
    <button type={type} className={buttonClass({ variant, tiny, className })} {...rest}>
      {icon}
      {children}
    </button>
  )
}

export function ButtonLink({ variant, tiny, icon, className, children, ...rest }: Common & Omit<ComponentProps<typeof Link>, 'className' | 'children'>) {
  return (
    <Link className={buttonClass({ variant, tiny, className })} {...rest}>
      {icon}
      {children}
    </Link>
  )
}
