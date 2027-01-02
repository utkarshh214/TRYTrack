import { useRef, useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'
export function Countdown({ expires }: { expires?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!expires) return
    function tick() {
      if (ref.current && expires)
        ref.current.textContent =
          ' · ' + Math.max(0, Math.ceil((expires - Date.now()) / 1000)) + 's left'
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [expires])
  return <span ref={ref} />
}
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog aria-label={title} ref={ref} onCancel={onClose} className="tt-dialog">
      <div className="flex gap-3 items-center justify-between mb-4">
        <h2>{title}</h2>
        <button className="icon-btn" aria-label="Close" onClick={onClose}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
