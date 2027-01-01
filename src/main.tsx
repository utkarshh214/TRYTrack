import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider, Link, NavLink, Outlet, Navigate, isRouteErrorResponse, useRouteError } from 'react-router'
import { BatteryCharging, FlaskConical, History, IdCard, ArrowRight, TriangleAlert, Check, Clock3 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { reviewWindow, sample } from '@/features/custody/record'
import './styles.css'

function Shell() {
  return <>
    <header className="bg-[#102e32] text-white">
      <div className="wrap flex items-center justify-between py-5">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold"><BatteryCharging size={32} color="#72f5c5"/>TRYTrack</Link>
        <Badge className="bg-white/10 text-[#9df6d6]"><FlaskConical size={14}/> Sample data</Badge>
      </div>
    </header>
    <main className="wrap py-9 sm:py-14">
      <p className="eyebrow">CASE 024  /  01 JAN 2027</p>
      <h1 className="my-3 text-3xl font-bold tracking-tight sm:text-4xl">Battery B-1042</h1>
      <nav aria-label="Battery views" className="mb-6 flex gap-6 border-b border-[#ccdcd8]">
        <NavLink to="/review"><History size={17}/>Case review</NavLink>
        <NavLink to="/passport"><IdCard size={17}/>Passport</NavLink>
      </nav>
      <Outlet/>
    </main>
  </>
}

function Review() {
  const window = reviewWindow(sample)
  return <div className="grid items-start gap-5 md:grid-cols-[1.5fr_1fr]">
    <section>
      <div className="mb-5 flex items-center justify-between"><h2>Custody timeline</h2><small>IST</small></div>
      <ol>{sample.map(event =>
        <li key={event.time} className="flex items-start gap-3 py-4">
          <time className="pt-1 text-sm tabular-nums">{event.time}</time>
          <span className={'grid size-7 shrink-0 place-items-center rounded-full '+(event.confirmed?'bg-emerald-100 text-emerald-800':'bg-amber-100 text-amber-800')}>
            {event.confirmed?<Check size={15}/>:<Clock3 size={15}/>}
          </span>
          <div><strong>{event.title}</strong><p className="text-sm">{event.place}</p>
          <small>{event.confirmed?'Confirmed • No visible mark':'Custody unconfirmed'}</small></div>
        </li>)}</ol>
    </section>
    <section className="bg-[#e6f7f0]">
      <Badge tone="amber"><TriangleAlert size={14}/> Review needed</Badge>
      {window ? <>
        <h2 className="mt-5">Interval to review</h2>
        <div className="my-3 flex items-center gap-3 text-3xl font-bold tabular-nums">{window.from}<ArrowRight size={23}/>{window.to}</div>
        {window.gaps.map(gap=><p key={gap.time}>Check who received the battery after the {gap.time} transfer request. The receiving confirmation is missing.</p>)}
      </> : <p>Insufficient evidence to establish an interval.</p>}
      <p className="mt-4">The report alone cannot establish who caused the damage.</p>
      <Link className="action" to="/passport">View battery passport <ArrowRight size={16}/></Link>
    </section>
  </div>
}

function Passport() {
  const fields = [
    ['Registered owner','Demo EV Network'],['Last confirmed custodian','Ballabhgarh • Station 02'],
    ['Last reported location','Repair centre • Sector 16'],['Condition','Inspection required'],['Responsibility','Undetermined']
  ]
  return <section><h2>Battery passport</h2>
    <dl className="my-4">{fields.map(([key,value])=><div key={key} className="py-3 sm:flex sm:justify-between"><dt>{key}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>
    <Link className="action" to="/review">Review handovers <ArrowRight size={16}/></Link>
  </section>
}

function RouteError() {
  const error = useRouteError()
  return <main className="wrap py-16"><h1 className="text-2xl font-bold">{isRouteErrorResponse(error) && error.status===404?'Page not found':'Could not load this view'}</h1><Link to="/" className="action">Return to case review</Link></main>
}

const router = createBrowserRouter([{
  path:'/', element:<Shell/>, errorElement:<RouteError/>, children:[
    {index:true,element:<Navigate replace to="/review"/>},
    {path:'review',element:<Review/>},
    {path:'passport',element:<Passport/>}
  ]
}])
createRoot(document.getElementById('root')!).render(<RouterProvider router={router}/>)
