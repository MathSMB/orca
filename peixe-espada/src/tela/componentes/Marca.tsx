export function Marca({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 16" aria-hidden className={className} fill="currentColor">
      <path d="M0 8.4 12 7c2.4-3 5-4.2 8-4.2L22 0l1.4 3.4c1.5.6 2.8 1.6 3.8 2.8L31.5 2c-.8 2-1.2 4-1.2 6s.4 4 1.2 6l-4.3-4.2c-2 2.4-4.4 3.8-7.4 3.8-3.2 0-5.8-1.4-7.8-4.2z" />
      <circle cx="15.6" cy="7.2" r="1" fill="var(--moldura)" />
    </svg>
  )
}
