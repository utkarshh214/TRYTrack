export type Entry = {
  time: string
  title: string
  place: string
  condition: 'clear' | 'unknown' | 'marked'
  confirmed: boolean
}

export const sample: Entry[] = [
  {time:'08:10', title:'Issued to Rahul', place:'Faridabad • Station 04', condition:'clear', confirmed:true},
  {time:'13:30', title:'Returned to station', place:'Ballabhgarh • Station 02', condition:'clear', confirmed:true},
  {time:'14:15', title:'Transfer requested', place:'Transport • Route 12', condition:'unknown', confirmed:false},
  {time:'15:10', title:'Casing mark reported', place:'Repair centre • Sector 16', condition:'marked', confirmed:false},
]

// Input is ordered by event time. A visible change cannot identify its cause.
export function reviewWindow(events: Entry[]) {
  const first = events.findIndex(event => event.condition === 'marked')
  if (first < 0) return null
  const before = events.slice(0, first)
  const last = before.findLastIndex(event => event.condition === 'clear' && event.confirmed)
  if (last < 0) return null
  return {
    from: events[last].time,
    to: events[first].time,
    gaps: events.slice(last + 1, first).filter(event => !event.confirmed),
  }
}
