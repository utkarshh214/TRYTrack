import { useId } from 'react'

/** Illustration only. The etched identifier is read from the fixture. */
export function CaseArt({ mark = false, id = 'B-1042' }: { mark?: boolean; id?: string }) {
  const prefix = useId()
  const paint = (n: string) => 'url(#' + prefix + n + ')'
  return (
    <svg
      viewBox="0 0 240 150"
      width="100%"
      role="img"
      aria-label={id + (mark ? ' illustration with casing mark' : ' illustration with no visible marks')}
    >
      <defs>
        <linearGradient id={prefix + 'body'} x2=".7" y2="1">
          <stop stopColor="#345565" />
          <stop offset="1" stopColor="#10242f" />
        </linearGradient>
        <linearGradient id={prefix + 'side'} x2="1" y2=".4">
          <stop stopColor="#162d36" />
          <stop offset="1" stopColor="#08131f" />
        </linearGradient>
        <linearGradient id={prefix + 'lid'} x2="1" y2=".6">
          <stop stopColor="#749099" />
          <stop offset="1" stopColor="#455e6d" />
        </linearGradient>
        <linearGradient id={prefix + 'bg'} x2=".6" y2="1">
          <stop stopColor="#e8eff4" />
          <stop offset="1" stopColor="#c9dadd" />
        </linearGradient>
        <radialGradient id={prefix + 'shade'}>
          <stop stopColor="#0e2735" stopOpacity=".42" />
          <stop offset="1" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path fill={paint('bg')} d="M0 0h240v150H0z" />
      <ellipse cx="122" cy="122" rx="100" ry="22" fill={paint('shade')} />
      <g transform="translate(54 47) skewY(3)">
        <path d="M1 1L34-17H136L106 1Z" fill={paint('lid')} />
        <path d="M105 0L136-17V57L106 76Z" fill={paint('side')} />
        <rect width="107" height="76" rx="5" fill={paint('body')} />
        <path stroke="#132e39" strokeWidth="6" fill="none" d="M43 -8L43-18Q43-23 49-23H88Q94-23 94-18V-8" />
        <rect width="107" height="11" rx="3" fill="#466675" />
        <path d="M1 12H106L136-5" stroke="#132631" strokeWidth="3" fill="none" />
        <path d="M2 13H105L135-4" stroke="#4ee3be" strokeWidth="2" fill="none" />
        <path d="M3 68H104L135 51" strokeWidth="3" stroke="#0b1a25" fill="none" />
        {[0, 1, 2, 3, 4].map((n) => (
          <path key={n} d={'M113 ' + (20 + 5 * n) + 'l18 -11'} stroke="#344753" strokeWidth="2" />
        ))}
        {[8, 99].map((x) => (
          <circle key={x} cx={x} cy="6" r="1.7" fill="#173545" />
        ))}
        <rect x="11" y="23" width="44" height="17" rx="2" fill="#e2eff4" />
        <text x="33" y="34.5" fill="#1d3742" textAnchor="middle" fontSize="9" fontWeight="700">
          {id}
        </text>
        <path d="M16 48l-5 6h4l-1 5 6-7h-4z" fill="#72f8d6" />
        {mark && (
          <>
            <path d="M76 52l8-8-3 6 12-9m-9 11 7-5" fill="none" stroke="#c0bbb5" strokeWidth="1.5" />
            <circle cx="84" cy="47" r="15" fill="#ffd77918" stroke="#ffbb49" strokeWidth="2.4" />
          </>
        )}
      </g>
    </svg>
  )
}
