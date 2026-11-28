import { useEffect, useRef } from 'react'
import { animate, useMotionValue, useTransform, motion } from 'framer-motion'

interface AnimatedNumberProps {
  value: number
  /** Formats the interpolated number (e.g. currency formatter). */
  format: (value: number) => string
  className?: string
  duration?: number
}

/**
 * Smoothly counts from the previous value to the next one whenever
 * `value` changes — used on dashboard stats and report summaries.
 */
export function AnimatedNumber({ value, format, className, duration = 0.8 }: AnimatedNumberProps) {
  const motionValue = useMotionValue(value)
  const formatted = useTransform(motionValue, (v) => format(v))
  const previous = useRef(value)

  useEffect(() => {
    const controls = animate(motionValue, value, {
      duration,
      ease: 'easeOut',
    })
    previous.current = value
    return () => controls.stop()
  }, [value, motionValue, duration])

  return <motion.span className={className}>{formatted}</motion.span>
}
