import { useState, useEffect, useRef } from 'react'
import { Outlet, Link, NavLink, useNavigate, useLocation, useNavigation } from 'react-router'
import {
  Bell,
  Search,
  ScanQrCode,
  PanelLeft,
  LayoutGrid,
  FileSearch,
  History,
  BatteryFull,
  Languages,
  RotateCcw,
  CircleHelp,
  ChevronRight,
  WifiOff,
  Menu,
  UsersRound,
} from 'lucide-react'
import { motion } from 'motion/react'
import { Context, useDemo, type Role, type Actions, type Receipt } from './demo'
import { initial } from './seed'
import { Modal } from './ui'
import { Handover, Report } from './features/driver/Handover'
import { Landing, Login } from './features/public/Public'
import { Results } from './Lists'

const names = { driver: 'Rahul', station: 'Priya', repair: 'Kabir', admin: 'Aarav' }
const roles = {
  driver: 'Driver',
  station: 'Station operator',
  repair: 'Repair technician',
  admin: 'Administrator',
}
const roleKeys = Object.keys(roles) as Role[]
type Panel =
  | 'profile'
  | 'search'
  | 'alert'
  | 'help'
  | 'reset'
  | { kind?: Receipt['kind']; pack?: string }
  | { report: string }
export function Brand() {
  return (
    <span className="brand">
      <img src="/mark.svg" alt="" />
      <b>TRYTrack</b>
    </span>
  )
}

export function App() {
  const loc = useLocation(),
    navigate = useNavigate()
  const [state, set] = useState(initial),
    [panel, show] = useState<Panel | null>(null),
    [toast, say] = useState('')
  const timer = useRef<number>(0)
  const path = loc.pathname.split('/')[1] as Role
  const role = roleKeys.includes(path) ? path : state.role
  const d = { ...state, role }
  useEffect(() => {
    show(null)
    window.scrollTo(0, 0)
    if (roleKeys.includes(path)) set((s) => ({ ...s, role: path }))
  }, [loc.pathname, path])
  const update: Actions['update'] = (patch, msg) => {
    set((s) => ({ ...s, ...patch, alerts: msg ? [msg, ...s.alerts] : (patch.alerts ?? s.alerts) }))
    if (msg) {
      say(msg)
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => say(''), 2700)
    }
  }
  useEffect(() => {
    const end = state.pending?.expires
    if (!end) return
    const timer = window.setTimeout(
      () => {
        set((s) =>
          s.pending?.expires === end
            ? {
                ...s,
                pending: undefined,
                alerts: ['Confirmation expired · custody unchanged', ...s.alerts],
              }
            : s,
        )
        show(null)
        say('Confirmation expired · custody unchanged')
        window.setTimeout(() => say(''), 2700)
      },
      Math.max(0, end - Date.now()),
    )
    return () => window.clearTimeout(timer)
  }, [state.pending?.expires])
  function enter(next: Role) {
    show(null)
    update({ role: next })
    navigate('/' + next)
  }
  const close = () => show(null)
  return (
    <Context.Provider
      value={{
        d,
        update,
        scan: (kind, pack) => show({ kind, pack }),
        report: (pack) => show({ report: pack ?? 'B-1042' }),
        enter,
      }}
    >
      <Outlet context={show} />
      {toast && (
        <div role="status" className="tt-toast">
          {toast}
        </div>
      )}
      {panel &&
        typeof panel === 'object' &&
        ('report' in panel ? (
          <Report pack={panel.report} close={close} />
        ) : (
          <Handover {...panel} close={close} />
        ))}
      {panel && typeof panel === 'string' && (
        <Modal
          onClose={close}
          title={
            {
              profile: 'Demo profiles',
              help: 'How to use TRYTrack',
              search: 'Search demo records',
              alert: 'Notifications',
              reset: 'Reset sample data?',
            }[panel]
          }
        >
          {panel === 'profile' && (
            <div className="grid gap-2">
              <p className="muted text-sm">Switch roles in this tab. No real account is active.</p>
              {roleKeys.map((r) => (
                <button
                  key={r}
                  className={'btn ' + (role === r ? '' : 'secondary')}
                  onClick={() => enter(r)}
                >
                  {names[r]} · {roles[r]}
                </button>
              ))}
              <button
                className="subtle"
                onClick={() => {
                  update({ hi: !d.hi })
                  close()
                }}
              >
                <Languages />
                {d.hi ? 'English' : 'हिन्दी • key controls'}
              </button>
              <button
                className="subtle"
                onClick={() => {
                  document.documentElement.classList.toggle('night')
                  close()
                }}
              >
                Switch workspace theme
              </button>
              <button className="subtle" onClick={() => show('help')}>
                <CircleHelp />
                Help
              </button>
              <button className="subtle" onClick={() => show('reset')}>
                <RotateCcw />
                Reset demo
              </button>
              <Link className="subtle" to="/">
                Exit to homepage
              </Link>
            </div>
          )}
          {panel === 'search' && <Results close={close} />}
          {panel === 'reset' && (
            <div className="grid gap-5">
              <p>Clear this tab’s sample edits and attachments and restore the original cases.</p>
              <button
                className="btn"
                onClick={() => {
                  for (const url of [
                    ...d.cases.map((c) => c.photo),
                    ...d.packs.flatMap((p) => [p.before, p.after]),
                  ])
                    if (url?.startsWith('blob:')) URL.revokeObjectURL(url)
                  set({ ...initial(), role, hi: d.hi })
                  close()
                  say('')
                  navigate('/' + role)
                }}
              >
                Reset demo
              </button>
            </div>
          )}
          {panel === 'alert' && (
            <div className="grid gap-3">
              {d.alerts.map((a, i) => (
                <p key={i} className="card">
                  {a}
                </p>
              ))}
              {!d.alerts.length ? (
                'No notifications'
              ) : (
                <button className="btn secondary" onClick={() => update({ alerts: [] })}>
                  Dismiss all
                </button>
              )}
            </div>
          )}
          {panel === 'help' && (
            <div className="grid gap-4">
              <p>
                Scan a sample ID as the driver or station, confirm the condition, then switch
                profiles for the second approval. Changes stay in this tab until reload.
              </p>
              <p>
                Open case 024 to review Rahul’s receipt. Use the administrator profile to record a
                decision. Use the driver profile to reply or appeal.
              </p>
              <Link to="/review/024" onClick={close} className="btn">
                View case 024
              </Link>
            </div>
          )}
        </Modal>
      )}
    </Context.Provider>
  )
}
export function PublicView({ login = false }: { login?: boolean }) {
  const { d, update, enter } = useDemo()
  const View = login ? Login : Landing
  return <View hi={d.hi} toggle={() => update({ hi: !d.hi })} enter={enter} />
}
import { useOutletContext } from 'react-router'
export function Shell() {
  const show = useOutletContext<(p: Panel) => void>()
  const [mini, set] = useState(false),
    [offline, off] = useState(!navigator.onLine)
  const { d, scan } = useDemo(),
    { role, hi } = d,
    loc = useLocation(),
    navigation = useNavigation()
  useEffect(() => {
    const sync = () => off(!navigator.onLine)
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
    }
  }, [])
  const links = [
    { path: role, label: hi ? 'होम' : 'Home', Icon: LayoutGrid },
    role === 'driver'
      ? { path: 'history', label: hi ? 'रसीदें' : 'Receipts', Icon: History }
      : { path: 'inventory', label: hi ? 'बैटरी' : 'Batteries', Icon: BatteryFull },
    { path: 'cases', label: hi ? 'मामले' : 'Cases', Icon: FileSearch },
  ]
  const nav = links.map(({ path, label, Icon }) => (
    <NavLink key={path} title={label} aria-label={label} className="nav-item" to={'/' + path}>
      <Icon />
      <span>{label}</span>
    </NavLink>
  ))
  return (
    <div className={'workspace ' + (mini ? 'mini' : '')}>
      <aside className="side">
        <Link to="/" aria-label="TRYTrack home">
          <Brand />
        </Link>
        {nav}
        <button className="subtle" title="Switch role" onClick={() => show('profile')}>
          <UsersRound />
          <span>Switch role</span>
        </button>
        <div className="flex-1" />
        <button className="subtle" title="Help" onClick={() => show('help')}>
          <CircleHelp />
          <span>Help</span>
        </button>
        <button className="subtle" title="Reset demo" onClick={() => show('reset')}>
          <RotateCcw />
          <span>Reset demo</span>
        </button>
        <button className="subtle toggle" title="Toggle sidebar" onClick={() => set(!mini)}>
          <PanelLeft />
          <span>Collapse</span>
        </button>
      </aside>
      <div className="min-w-0">
        <header className="topbar">
          <Link aria-label="Home" to="/">
            <Brand />
          </Link>
          <div className="crumb flex gap-2 items-center text-sm">
            <Link to={'/' + role}>{roles[role]}</Link>
            <ChevronRight />
            <span className="muted capitalize">
              {loc.pathname.split('/')[1] === role ? 'Overview' : loc.pathname.split('/')[1]}
            </span>
          </div>
          <div className="flex-1" />
          {offline && <WifiOff aria-label="Offline" />}
          <button className="icon-btn" aria-label="Search" onClick={() => show('search')}>
            <Search />
          </button>
          <button
            className="icon-btn relative"
            aria-label="Notifications"
            onClick={() => show('alert')}
          >
            <Bell />
            {d.alerts.length > 0 && (
              <span className="absolute right-2 top-2 size-2 bg-orange-500 rounded-full" />
            )}
          </button>
          <button
            className="flex items-center gap-2"
            aria-label="Demo profiles"
            onClick={() => show('profile')}
          >
            <span className="av">{names[role][0]}</span>
            <span className="text-left hidden lg:block text-sm">
              <b>{names[role]}</b>
              <small className="block muted">{roles[role]}</small>
            </span>
          </button>
        </header>
        <motion.main
          className="content"
          key={loc.pathname}
          initial={{ opacity: 0.55, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div className="flex items-center gap-2 mb-3">
            <span className="eyebrow">Demo · {roles[role]}</span>
            <span className="muted text-xs">/ Sample data</span>
          </div>
          {navigation.state === 'loading' ? (
            <div className="skeleton" role="status">
              Loading…
            </div>
          ) : (
            <Outlet />
          )}
        </motion.main>
      </div>
      <div className="dock">
        <nav>{nav}</nav>
        {['station', 'driver'].includes(role) ? (
          <button className="fab" aria-label="Scan QR" onClick={() => scan()}>
            <ScanQrCode />
          </button>
        ) : (
          <button className="fab" aria-label="Menu" onClick={() => show('profile')}>
            <Menu />
          </button>
        )}
      </div>
    </div>
  )
}
