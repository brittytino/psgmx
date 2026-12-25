// Kept out of kit.tsx so that server components can use them too.

export const BUTTON_STYLES = {
  primary: 'bg-brand text-on-brand hover:bg-brand-strong',
  secondary: 'border border-border-light bg-white text-text-main hover:bg-black/[.03]',
  danger: 'border border-red-200 bg-white text-red-700 hover:bg-red-50',
}

export const buttonClass = (variant: keyof typeof BUTTON_STYLES = 'primary') =>
  `inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_STYLES[variant]}`

export const inputClass = 'w-full rounded-xl border border-border-light bg-white px-3.5 py-2.5 text-sm text-text-main outline-none transition placeholder:text-text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:bg-black/[.03] disabled:text-text-muted'
