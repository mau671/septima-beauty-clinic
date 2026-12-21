// Degradados y no `blur()`, que se recalcula en cada scroll.
export function SoftBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="soft-glows pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    />
  )
}
