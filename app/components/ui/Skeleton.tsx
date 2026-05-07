'use client'

interface SkeletonProps {
  className?: string
}

/** Single shimmering placeholder block. */
export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      className={`bg-neutral-800/60 rounded-md animate-pulse ${className}`}
      aria-hidden="true"
    />
  )
}

/** Common pattern: list of fake row cards used while data is loading. */
export function SkeletonList({ count = 6, rowClassName = 'h-16' }: { count?: number; rowClassName?: string }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className={`w-full ${rowClassName} rounded-xl`} />
      ))}
    </div>
  )
}
