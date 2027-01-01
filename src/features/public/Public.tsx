import { useState, type MouseEvent } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  ArrowUpRight,
  Bike,
  Building2,
  ChevronDown,
  Eye,
  EyeOff,
  Fingerprint,
  Languages,
  ScanLine,
  ShieldCheck,
  Wrench,
  Waypoints,
  CircleCheck,
  MessageCircleMore,
  LockKeyhole,
  Plus,
  SearchCheck,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react'
import { Brand } from '@/Shell'
import { sample } from '@/features/custody/record'
import './public.css'

const roles = [
  ['driver', 'Driver', 'चालक', Bike, 'Confirm a swap and keep your own receipt.'],
  [
    'station',
    'Station operator',
    'स्टेशन संचालक',
    Building2,
    'Check IDs and catch a mismatched return.',
  ],
  ['repair', 'Repair technician', 'तकनीशियन', Wrench, 'Record inspections and track repairs.'],
  [
    'admin',
    'Administrator',
    'प्रशासक',
    SearchCheck,
    'Trace a disputed pack and review the evidence.',
  ],
] as const
type Props = {
  enter: (role: (typeof roles)[number][0]) => void
  hi: boolean
  toggle: () => void
}

// Reserve the URL fragment for the router when opening the standalone demo.
function navigateSection(event: MouseEvent<HTMLAnchorElement>) {
  if (location.protocol !== 'file:') return
  event.preventDefault()
  const destination = document.getElementById(event.currentTarget.hash.slice(1))
  if (destination) {
    destination.tabIndex = -1
    destination.focus({ preventScroll: true })
    destination.scrollIntoView()
  }
}

function Nav({ hi, toggle, auth = false }: Pick<Props, 'hi' | 'toggle'> & { auth?: boolean }) {
  return (
    <header className="pub-wrap pub-nav">
      <Link to="/" aria-label="TRYTrack home">
        <Brand />
      </Link>
      {!auth && (
        <nav aria-label="Discover TRYTrack">
          <a onClick={navigateSection} href="#process">
            How it works
          </a>
          <a onClick={navigateSection} href="#demo">
            Roles
          </a>
          <a onClick={navigateSection} href="#faq">
            FAQ
          </a>
        </nav>
      )}
      <div>
        <button type="button" onClick={toggle} lang={hi ? 'en' : 'hi'}>
          <Languages size={18} />
          {hi ? 'EN' : 'हिन्दी'}
        </button>
        {!auth && (
          <Link className="pub-outline" to="/login">
            {hi ? 'लॉग इन' : 'Log in'} <ArrowUpRight size={16} />
          </Link>
        )}
      </div>
    </header>
  )
}

function Roles({ enter, hi }: Pick<Props, 'enter' | 'hi'>) {
  return (
    <section className="pub-wrap pub-section" id="demo">
      <p className="pub-kicker">Interactive demo</p>
      <h2>{hi ? 'अपनी भूमिका चुनें' : 'Choose your role'}</h2>
      <div className="pub-roles">
        {roles.map(([role, name, hindi, Icon, text]) => (
          <button key={role} onClick={() => enter(role)}>
            <Icon size={26} />
            <b>{hi ? hindi : name}</b>
            <span>{text}</span>
            <ArrowRight />
          </button>
        ))}
      </div>
    </section>
  )
}

const steps = [
  [
    ShieldCheck,
    'Verify the handover',
    'A scan identifies the pack. Both people confirm the details and get a matching receipt.',
  ],
  [
    Waypoints,
    'Find the missing step',
    'Compare condition records across transfers. See when a mark first appeared and which handovers lack confirmation.',
  ],
  [
    MessageCircleMore,
    'Hear both sides',
    'Invite a response before a reviewer decides. The person last recorded with a battery may have done nothing wrong.',
  ],
] as const
const questions = [
  [
    'Is TRYTrack connected to a live network?',
    'No. This independent HackSmart 2.0 prototype uses fictional people, locations and events. No live GPS or battery sensors are connected.',
  ],
  [
    'How does the technology work?',
    'React displays a shared simulation of handovers. Rules compare recorded observations and highlight evidence gaps. Reviewers make the final decision.',
  ],
  [
    'How is evidence protected?',
    'Use sample information only. Demo roles are simulated. A future Supabase integration will require authenticated access, database permissions and private file storage.',
  ],
  [
    'What if a battery goes missing?',
    'A driver can report it. A reviewer can then check the latest confirmed handover and request more information before resolving the case.',
  ],
]
export function Landing({ enter, hi, toggle }: Props) {
  const [step, setStep] = useState(1)
  const event = sample[step]
  return (
    <div className="public-page">
      <div className="pub-wash">
        <Nav hi={hi} toggle={toggle} />
        <main className="pub-wrap pub-hero">
          <div className="pub-copy">
            <div className="pub-eyeline">
              <span /> {hi ? 'ईवी बैटरी ट्रैकिंग' : 'EV battery custody'}
            </div>
            <h1 lang={hi ? 'hi' : 'en'}>
              {hi ? (
                <>
                  हर बैटरी का
                  <br />
                  <em>पूरा रिकॉर्ड।</em>
                </>
              ) : (
                <>
                  Every battery.
                  <br />
                  Every handover.
                  <br />
                  <em>One clear trail.</em>
                </>
              )}
            </h1>
            <p>
              {hi
                ? 'बैटरी की अदला-बदली की पुष्टि करें, हर रसीद देखें और सबूत के आधार पर विवाद सुलझाएँ।'
                : 'Verify battery swaps, trace every transfer and resolve disputes with evidence everyone can check.'}
            </p>
            <div className="pub-actions">
              <Link to="/pilot" className="pub-outline">
                Supabase pilot <ArrowUpRight size={18} />
              </Link>
              <button className="pub-primary" onClick={() => enter('admin')}>
                {hi ? 'डेमो शुरू करें' : 'Launch operations demo'} <ArrowRight size={19} />
              </button>
              <a className="pub-primary" onClick={navigateSection} href="#demo">
                {hi ? 'डेमो देखें' : 'Explore demo'} <ArrowRight size={19} />
              </a>
              <Link to="/review">
                {hi ? 'केस देखें' : 'View sample case'}
                <ArrowUpRight size={18} />
              </Link>
            </div>
          </div>
          <div className="pub-product">
            <div className="pub-grid" />
            <img
              alt="Illustrated swappable battery with a QR label for B-1042"
              width="540"
              height="510"
              src="/hero-battery.svg"
            />
            <Link className="pub-tag" to="/passport">
              <ScanLine />
              <span>
                Battery passport<strong>B-1042</strong>
              </span>
              <ArrowUpRight size={15} />
            </Link>
            <div className="pub-track">
              <div aria-live="polite">
                {event.confirmed ? <CircleCheck /> : <SearchCheck />}
                <div>
                  <strong>{event.title}</strong>
                  <span>
                    {event.time} IST · {event.place}
                  </span>
                </div>
              </div>
              <div>
                <button
                  aria-label="Previous event"
                  onClick={() => setStep((step + sample.length - 1) % sample.length)}
                >
                  <ChevronLeft size={17} />
                </button>
                <div className="pub-dots">
                  {sample.map((e, i) => (
                    <span key={e.time} data-active={i === step} />
                  ))}
                </div>
                <button aria-label="Next event" onClick={() => setStep((step + 1) % sample.length)}>
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
      <section className="pub-wrap pub-section" id="process">
        <p className="pub-kicker">How it works</p>
        <h2>Who had the battery when it changed hands?</h2>
        <div className="pub-steps">
          {steps.map(([Icon, title, detail], i) => (
            <article key={title}>
              <div>
                <Icon />0{i + 1}
              </div>
              <h3>{title}</h3>
              <p>{detail}</p>
            </article>
          ))}
        </div>
      </section>
      <Roles enter={enter} hi={hi} />
      <section className="pub-wrap pub-section pub-questions" id="faq">
        <h2>Common questions</h2>
        <div>
          {questions.map(([title, detail]) => (
            <details key={title}>
              <summary>
                {title}
                <Plus size={20} />
              </summary>
              <p>{detail}</p>
            </details>
          ))}
        </div>
      </section>
      <footer className="pub-wrap">
        <Brand />
        <span>Independent HackSmart 2.0 prototype · Sample data</span>
        <a onClick={navigateSection} href="#demo">
          Explore demo <ArrowUpRight size={16} />
        </a>
      </footer>
    </div>
  )
}
type Mode = 'Login' | 'Register' | 'Recover'
export function Login({ enter, hi, toggle }: Props) {
  const [mode, setMode] = useState<Mode>('Login')
  const [show, setShow] = useState(false)
  const [status, setStatus] = useState('')
  const [role, setRole] = useState<(typeof roles)[number][0]>('driver')
  function change(next: Mode) {
    setMode(next)
    setStatus('')
    setShow(false)
  }
  const title =
    mode === 'Recover' ? 'Reset password' : mode === 'Register' ? 'Create account' : 'Welcome back'
  return (
    <div className="public-page pub-wash">
      <Nav hi={hi} toggle={toggle} auth />
      <div className="pub-login pub-wrap">
        <div>
          <div className="pub-eyeline">
            <Fingerprint size={16} />
            Demo access
          </div>
          <h1>{hi ? 'अपनी भूमिका चुनें' : 'Pick a workspace'}</h1>
          <p>Explore with sample records. No real accounts or passwords are needed.</p>
          <Link className="btn secondary my-3" to="/pilot">
            Sign in to Supabase pilot
          </Link>
          <div className="pub-shortcuts">
            {roles.map(([value, label, hindi, Icon]) => (
              <button key={value} onClick={() => enter(value)}>
                <Icon />
                {hi ? hindi : label}
                <ArrowUpRight size={15} />
              </button>
            ))}
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (mode === 'Login') enter(role)
            else
              setStatus(
                mode === 'Register'
                  ? 'Registration preview complete. No account created.'
                  : 'Recovery preview complete. No email sent.',
              )
          }}
        >
          <h2>{title}</h2>
          <p>
            <LockKeyhole size={16} /> Simulation only. Fixed example credentials.
          </p>
          {mode === 'Register' && (
            <label>
              Sample profile
              <select required defaultValue="" onChange={() => setStatus('')}>
                <option value="" disabled>
                  Choose an example profile
                </option>
                <option>Demo user 01</option>
                <option>Demo user 02</option>
              </select>
            </label>
          )}
          <label>
            Email
            <input type="email" readOnly value={role + '@example.test'} />
          </label>
          {mode !== 'Recover' && (
            <>
              <div className="pub-password">
                <label htmlFor="demo-password">Demo password</label>
                <span>
                  <input
                    id="demo-password"
                    type={show ? 'text' : 'password'}
                    autoComplete="off"
                    value="Sample only"
                    readOnly
                  />
                  <button
                    type="button"
                    aria-label={show ? 'Hide password' : 'Show password'}
                    onClick={() => setShow(!show)}
                  >
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </div>
              <label>
                Workspace
                <span>
                  <select
                    required
                    value={role}
                    onChange={(e) => setRole(e.target.value as typeof role)}
                  >
                    {roles.map(([id, label, hindi]) => (
                      <option key={id} value={id}>
                        {hi ? hindi : label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={18} />
                </span>
              </label>
            </>
          )}
          <button type="submit" className="pub-primary">
            {mode === 'Login'
              ? 'Log in to demo'
              : mode === 'Register'
                ? 'Preview registration'
                : 'Preview recovery'}{' '}
            <ArrowRight size={17} />
          </button>
          {status && <p role="status">{status}</p>}
          <div>
            {mode === 'Login' ? (
              <>
                <button type="button" onClick={() => change('Register')}>
                  Register
                </button>
                <button type="button" onClick={() => change('Recover')}>
                  Forgot password?
                </button>
              </>
            ) : (
              <button type="button" onClick={() => change('Login')}>
                Back to login
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
