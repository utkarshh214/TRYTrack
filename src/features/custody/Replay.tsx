import { useState, useEffect } from 'react'
import { Play, Pause } from 'lucide-react'
import { sample } from './record'
import { CaseArt } from './CaseArt'
export function Replay() {
  const [step, seek] = useState(0)
  const [running, play] = useState(false)
  const event = sample[step]
  const end = step === sample.length - 1
  useEffect(() => {
    if (!running) return
    if (end) {
      play(false)
      return
    }
    const timer = setTimeout(() => seek(step + 1), 2800)
    return () => clearTimeout(timer)
  }, [step, running, end])
  return (
    <div className="rounded-2xl bg-teal-950 text-white p-4 my-3 grid gap-3">
      <div className="flex justify-between items-center gap-2">
        <button
          className="flex gap-2 items-center min-h-11 font-bold"
          onClick={() => {
            if (end) seek(0)
            play(!running)
          }}
        >
          {running ? <Pause size={16} /> : <Play size={16} />}
          {running ? 'Pause' : 'Replay journey'}
        </button>
        <span>
          {step + 1} / {sample.length}
        </span>
      </div>
      <div className="flex gap-1">
        {sample.map((e, i) => (
          <button
            key={e.time}
            className="flex-1 min-h-11 text-xs"
            aria-current={step === i ? 'step' : undefined}
            onClick={() => {
              seek(i)
              play(false)
            }}
          >
            <span
              className={
                'block rounded-full mb-2 h-1.5 ' +
                (i > step ? 'bg-white/25' : e.confirmed ? 'bg-teal-300' : 'bg-amber-300')
              }
            />
            {e.time}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <strong>{event.title}</strong>
        <div>{event.place}</div>
        <div className={event.confirmed ? 'text-teal-200' : 'text-amber-200'}>
          {event.confirmed
            ? 'Confirmed'
            : end
              ? 'Mark reported · cause unknown'
              : 'No receiving confirmation'}
        </div>
      </div>
    </div>
  )
}
export function Wipe() {
  const [split, set] = useState(48)
  return (
    <div className="mt-3">
      <div className="relative overflow-hidden rounded-xl">
        <CaseArt mark />
        <div
          className="absolute inset-0"
          style={{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }}
        >
          <CaseArt />
        </div>
        <div className="absolute inset-y-0 border-l-2 border-white" style={{ left: split + '%' }} />
      </div>
      <div className="flex justify-between mt-2 text-xs">
        <span>Return · 13:30</span>
        <span>Inspection · 15:10</span>
      </div>
      <input
        type="range"
        className="w-full accent-teal-700"
        aria-label="Compare casing illustrations"
        aria-valuetext={split + ' percent return view'}
        value={split}
        onChange={(e) => set(Number(e.target.value))}
      />
      <small>Slide to compare the lower right panel. Illustrations only.</small>
    </div>
  )
}
