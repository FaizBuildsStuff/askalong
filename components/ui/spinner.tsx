'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { Loader2 } from 'lucide-react'

import { cn } from '@/lib/utils'

const SIZE_STYLE = {
  width: 'var(--check-size, 16px)',
  height: 'var(--check-size, 16px)',
} as const

export function StatusBadge({
  state,
  className,
}: {
  state: 'loading' | 'done'
  className?: string
}) {
  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={SIZE_STYLE}
      aria-hidden
    >
      <AnimatePresence initial={false} mode="wait">
        {state === 'loading' ? (
          <motion.span
            key="loading"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.15 }}
            className="flex items-center justify-center text-muted-foreground"
          >
            <Loader2 className="size-full animate-spin" />
          </motion.span>
        ) : (
          <motion.svg
            key="done"
            viewBox="0 0 16 16"
            fill="none"
            className="size-full text-success"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ type: 'spring', duration: 0.25, bounce: 0 }}
          >
            <circle cx="8" cy="8" r="7" fill="currentColor" fillOpacity="0.16" />
            <motion.path
              d="M4.75 8.25L7 10.5L11.25 5.75"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.22, delay: 0.05, ease: [0.23, 1, 0.32, 1] }}
            />
          </motion.svg>
        )}
      </AnimatePresence>
    </span>
  )
}
