import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold font-mono transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        destructive: 'border-transparent bg-destructive text-destructive-foreground',
        outline: 'text-foreground',
        // Status-specific semantic variants
        status2xx:
          'border-green-500/30 bg-green-500/10 text-green-400',
        status4xx:
          'border-amber-500/30 bg-amber-500/10 text-amber-400',
        status5xx:
          'border-red-500/30 bg-red-500/10 text-red-400',
        retrying:
          'border-blue-500/30 bg-blue-500/10 text-blue-400 animate-pulse-retrying',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

const Badge = ({ className, variant, ...props }: BadgeProps) => (
  <div className={cn(badgeVariants({ variant }), className)} {...props} />
)

/** Returns the semantic badge variant for an HTTP status code. */
export const getStatusVariant = (
  status: number,
  replayStatus?: string,
): VariantProps<typeof badgeVariants>['variant'] => {
  if (replayStatus === 'retrying') return 'retrying'
  if (status >= 500) return 'status5xx'
  if (status >= 400) return 'status4xx'
  return 'status2xx'
}

export { Badge, badgeVariants }
