import { useState, useRef, type FormEvent } from 'react'
import type { AuthError, SupabaseClient } from '@supabase/supabase-js'
import { Eye, EyeOff, ShieldCheck } from 'lucide-react'

const headings = {
  signin: 'Pilot sign-in',
  signup: 'Create a pilot account',
  recover: 'Reset your password',
  update: 'Set a new password',
}
type Mode = keyof typeof headings
const actions = {
  signin: 'Sign in',
  signup: 'Send verification email',
  recover: 'Send reset link',
  update: 'Update password',
}
function feedback(err: AuthError) {
  if (err.status === 429) return 'Too many attempts. Wait a few minutes before trying again.'
  if (err.code === 'email_not_confirmed')
    return 'Verify your email using the latest link, then sign in.'
  if (err.code === 'weak_password' || err.code === 'same_password')
    return 'Choose a stronger password that you have not used here before.'
  if (err.code === 'invalid_credentials')
    return 'Email or password is incorrect. Check both fields or reset your password.'
  if (err.code === 'otp_expired' || err.status === 401)
    return 'Session expired. Request a new link and try again.'
  if (!err.status || err.status >= 500)
    return 'Unable to reach the sign-in service. Check your connection and retry.'
  return 'This request could not be completed. Check the details and try again.'
}

export function AuthForm({
  client,
  updating,
  notice,
  clear,
}: {
  client: SupabaseClient
  updating: boolean
  notice: string
  clear: () => void
}) {
  const [mode, change] = useState<Mode>(updating ? 'update' : 'signin')
  const [message, say] = useState(''),
    [error, warn] = useState(''),
    [visible, toggle] = useState(false),
    [busy, setBusy] = useState(false)
  const [length, count] = useState(0)
  const locked = useRef(false)
  const signup = mode === 'signup',
    setup = signup || updating
  function select(next: Mode) {
    change(next)
    clear()
    say('')
    warn('')
    count(0)
    toggle(false)
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (locked.current) return
    const form = e.currentTarget
    const data = new FormData(form)
    const email = String(data.get('email') ?? '').trim()
    const password = String(data.get('password') ?? '')
    const name = String(data.get('full_name') ?? '').trim()
    clear()
    say('')
    warn('')
    if (signup && name.length < 2) return warn('Enter your full name.')
    if (setup && password.trim().length < 12)
      return warn('Use at least 12 characters, excluding spaces at the ends.')
    if (setup && password !== data.get('confirm')) return warn('Passwords do not match.')
    if (!navigator.onLine) return warn('You are offline. Reconnect to continue.')
    if ((signup || mode === 'recover') && location.protocol === 'file:')
      return warn(
        'Open /pilot on localhost or the HTTPS website to receive email links. This downloaded file cannot receive them.',
      )
    locked.current = true
    setBusy(true)
    const redirectTo = location.origin + '/pilot'
    try {
      if (mode === 'signin') {
        const { error } = await client.auth.signInWithPassword({ email, password })
        if (error) warn(feedback(error))
      } else if (signup) {
        const { error } = await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirectTo, data: { full_name: name } },
        })
        if (error && error.code !== 'user_already_exists' && error.code !== 'email_exists')
          return warn(feedback(error))
        form.reset()
        select('signin')
        say(
          'If eligible, you’ll receive a verification email. Open the latest link in this browser. Already registered? Sign in or reset your password.',
        )
      } else if (mode === 'recover') {
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo })
        if (error && error.code !== 'user_not_found') return warn(feedback(error))
        form.reset()
        select('signin')
        say(
          'If the account is eligible, a reset link will arrive by email. Open it on this device in the same browser.',
        )
      } else {
        const { error } = await client.auth.updateUser({ password })
        if (error) return warn(feedback(error))
        form.reset()
        count(0)
        toggle(false)
        say('Password updated. Sign out and sign in again with your new password.')
      }
    } catch {
      warn('Could not reach Supabase. Retry when online.')
    } finally {
      locked.current = false
      setBusy(false)
    }
  }
  return (
    <section className="max-w-md mx-auto card grid gap-4 mt-8">
      <div className="eyebrow flex items-center gap-2">
        <ShieldCheck />
        Live pilot · Supabase
      </div>
      <h1>{headings[mode]}</h1>
      <p className="muted">
        {signup
          ? 'A verified email lets you request access. An administrator assigns your workspace.'
          : mode === 'recover'
            ? 'Request a one-time email link. Open it here in the same browser.'
            : updating
              ? 'Use a new password unique to this account.'
              : 'Use your assigned email. Only enrolled accounts can access custody records.'}
      </p>
      <form className="grid gap-4 min-w-0" key={mode} onSubmit={submit} aria-busy={busy}>
        {signup && (
          <label>
            Full name
            <input autoComplete="name" name="full_name" required minLength={2} maxLength={80} />
          </label>
        )}
        {!updating && (
          <label>
            Email
            <input type="email" name="email" autoComplete="email" required maxLength={254} />
          </label>
        )}
        {mode !== 'recover' && (
          <>
            <div>
              <label htmlFor="pilot-pass">{setup ? 'New password' : 'Password'}</label>
              <div className="flex items-center gap-2">
                <input
                  id="pilot-pass"
                  type={visible ? 'text' : 'password'}
                  className="min-w-0"
                  name="password"
                  required
                  minLength={setup ? 12 : 1}
                  autoComplete={setup ? 'new-password' : 'current-password'}
                  onChange={(e) => count(e.currentTarget.value.trim().length)}
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={visible ? 'Hide entry' : 'Show entry'}
                  aria-pressed={visible}
                  onClick={() => toggle(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </div>
              {setup && (
                <small className="muted">
                  {length >= 12 ? 'Length met.' : '12 characters minimum.'} Try several unrelated
                  words.
                </small>
              )}
            </div>
            {setup && (
              <label>
                Confirm password
                <input
                  type={visible ? 'text' : 'password'}
                  name="confirm"
                  required
                  autoComplete="new-password"
                />
              </label>
            )}
          </>
        )}
        {signup && (
          <label className="flex gap-2 items-start">
            <input type="checkbox" className="mt-1" required />
            <span>
              I understand my name and email will be used to manage pilot access. I’ll use sample
              records only.
            </span>
          </label>
        )}
        {error && (
          <p role="alert" className="text-red-800 text-sm">
            {error}
          </p>
        )}
        {(message || notice) && (
          <p role="status" className="text-sm text-teal-900">
            {message || notice}
          </p>
        )}
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Please wait…' : actions[mode]}
        </button>
        {updating ? (
          <button
            className="btn secondary"
            type="button"
            disabled={busy}
            onClick={async () => {
              const { error } = await client.auth.signOut({ scope: 'local' })
              if (error) warn(feedback(error))
            }}
          >
            Sign out
          </button>
        ) : (
          <>
            {mode === 'signin' && (
              <button
                className="text-sm font-semibold text-teal-800 min-h-11"
                type="button"
                disabled={busy}
                onClick={() => select('recover')}
              >
                Forgot password?
              </button>
            )}
            <button
              className="btn secondary"
              type="button"
              disabled={busy}
              onClick={() => select(mode === 'signin' ? 'signup' : 'signin')}
            >
              {mode === 'signin' ? 'Create pilot account' : 'Back to sign in'}
            </button>
          </>
        )}
      </form>
    </section>
  )
}
