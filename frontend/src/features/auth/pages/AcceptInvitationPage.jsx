import { useState } from 'react'
import { ArrowRight, UserRoundPlus } from 'lucide-react'
import AuthLayout from '../components/AuthLayout.jsx'
import { acceptInvitation } from '../api/authApi.js'

export default function AcceptInvitationPage({ onAuthenticated, onBackToLogin }) {
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const token = new URLSearchParams(window.location.search).get('token') ?? ''

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!token) {
      setError('This invitation link is missing its token. Ask your administrator for a new one.')
      return
    }
    if (password !== confirmation) {
      setError('The passwords do not match.')
      return
    }
    if (password.length < 12 || new TextEncoder().encode(password).length > 72) {
      setError('Use at least 12 characters and no more than 72 UTF-8 bytes.')
      return
    }

    setIsSubmitting(true)
    try {
      const session = await acceptInvitation({ token, displayName, password })
      onAuthenticated(session)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="INVITED TO RMCS"
      title="Create your account"
      description="Set your name and password to accept your organization invitation."
    >
      <form className="auth-form" onSubmit={submit}>
        {!token && <p className="auth-error" role="alert">This invitation link is missing its token. Ask your administrator for a new one.</p>}
        <label>
          Full name
          <input
            required
            autoComplete="name"
            minLength="2"
            maxLength="160"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </label>
        <label>
          Password
          <input
            required
            type="password"
            autoComplete="new-password"
            minLength="12"
            maxLength="72"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <label>
          Confirm password
          <input
            required
            type="password"
            autoComplete="new-password"
            minLength="12"
            maxLength="72"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={isSubmitting || !token}>
          <UserRoundPlus size={17} />
          {isSubmitting ? 'Creating account…' : 'Accept invitation'}
          {!isSubmitting && <ArrowRight size={16} />}
        </button>
      </form>
      <button className="auth-back-button" type="button" onClick={onBackToLogin}>Back to log in</button>
    </AuthLayout>
  )
}
