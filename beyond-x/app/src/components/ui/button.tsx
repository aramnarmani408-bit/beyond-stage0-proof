import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/cn'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition-colors disabled:pointer-events-none disabled:opacity-50',
  {
    defaultVariants: { size: 'md', variant: 'primary' },
    variants: {
      size: {
        icon: 'h-9 w-9 shrink-0',
        md: 'h-10 px-4 text-[15px]',
        sm: 'h-8 px-3 text-[13px]',
      },
      variant: {
        ghost: 'bg-transparent text-ink hover:bg-surface dark:text-dark-ink dark:hover:bg-dark-surface',
        icon: 'bg-transparent text-muted hover:bg-surface hover:text-ink dark:text-dark-muted dark:hover:bg-dark-surface',
        outline: 'border border-line bg-white text-ink hover:bg-surface dark:border-dark-surface dark:bg-dark-bg dark:text-dark-ink',
        primary: 'bg-accent text-white hover:bg-accent-deep',
      },
    },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
})

export default Button
