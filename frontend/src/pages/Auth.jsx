import { useState } from 'react'
import { ArrowRight, BrainCircuit, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { login, signup } from '../services/assessmentService'
import { useWellness } from '../state/wellnessContext'
import './auth.css'

export default function Auth() {
  const location = useLocation()
  const navigate = useNavigate()
  const isSignup = location.pathname === '/signup'
  const { refreshSession } = useWellness()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')

    if (isSignup && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      if (isSignup) {
        await signup({ name, email, password })
      } else {
        await login({ email, password })
      }
      await refreshSession()
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <aside className="auth-aside">
        <Link className="auth-brand" to="/login" aria-label="WellNexa home">
          <span><BrainCircuit size={23} /></span>
          <b>WellNexa</b>
        </Link>
        <div className="auth-aside__copy">
          <p className="auth-kicker">A clearer check-in</p>
          <h1>Your wellbeing, in your own words.</h1>
          <p>Keep your reflections and progress together in one private space.</p>
        </div>
        <p className="auth-aside__foot">Wellness insights, not medical advice.</p>
      </aside>

      <section className="auth-main">
        <div className="auth-form-wrap">
          <p className="auth-kicker">{isSignup ? 'CREATE YOUR ACCOUNT' : 'WELCOME BACK'}</p>
          <h2>{isSignup ? 'Create your account' : 'Sign in to WellNexa'}</h2>
          <p className="auth-intro">
            {isSignup ? 'Start a private wellness record that belongs to you.' : 'Continue to your wellness dashboard.'}
          </p>

          <form className="auth-form" onSubmit={submit}>
            {isSignup && (
              <label className="auth-field">
                <span>Name</span>
                <span className="auth-input-wrap">
                  <UserRound size={17} aria-hidden="true" />
                  <input
                    autoComplete="name"
                    maxLength={100}
                    minLength={2}
                    name="name"
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your name"
                    required
                    value={name}
                  />
                </span>
              </label>
            )}

            <label className="auth-field">
              <span>Email</span>
              <span className="auth-input-wrap">
                <Mail size={17} aria-hidden="true" />
                <input
                  autoComplete="email"
                  name="email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                  type="email"
                  value={email}
                />
              </span>
            </label>

            <label className="auth-field">
              <span>Password</span>
              <span className="auth-input-wrap">
                <LockKeyhole size={17} aria-hidden="true" />
                <input
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  maxLength={128}
                  minLength={12}
                  name="password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={isSignup ? 'At least 12 characters' : 'Your password'}
                  required
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                />
                <button
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="auth-password-toggle"
                  onClick={() => setShowPassword((shown) => !shown)}
                  type="button"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>

            {isSignup && (
              <label className="auth-field">
                <span>Confirm password</span>
                <span className="auth-input-wrap">
                  <LockKeyhole size={17} aria-hidden="true" />
                  <input
                    autoComplete="new-password"
                    maxLength={128}
                    minLength={12}
                    name="confirmPassword"
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Enter your password again"
                    required
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                  />
                </span>
              </label>
            )}

            {error && <p className="auth-error" role="alert">{error}</p>}

            <button className="auth-submit" disabled={submitting} type="submit">
              {submitting ? 'Please wait...' : isSignup ? 'Create account' : 'Sign in'}
              {!submitting && <ArrowRight size={17} />}
            </button>
          </form>

          <p className="auth-switch">
            {isSignup ? 'Already have an account?' : 'New to WellNexa?'}{' '}
            <Link to={isSignup ? '/login' : '/signup'}>
              {isSignup ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
          {isSignup && <p className="auth-password-note">Use at least 12 characters. Your password is stored as a secure hash.</p>}
        </div>
      </section>
    </main>
  )
}
