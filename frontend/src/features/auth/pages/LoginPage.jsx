import { useState } from 'react'
import { ArrowRight, LockKeyhole } from 'lucide-react'
import AuthLayout from '../components/AuthLayout.jsx'
import { login } from '../api/authApi.js'

export default function LoginPage({ initialError = '', onAuthenticated }) {
  const [formData, setFormData] = useState({
    organizationSlug: '',
    email: '',
    password: '',
  })
  const [error, setError] = useState(initialError)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      const session = await login(formData)
      onAuthenticated(session)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      description="Sign in to your organization's RMCS workspace."
    >
      <form className="auth-form" onSubmit={submit}>
        <label>
          Organization slug
          <input
            required
            autoComplete="organization"
            placeholder="northstar-labs"
            value={formData.organizationSlug}
            onChange={(event) => setFormData({ ...formData, organizationSlug: event.target.value })}
          />
        </label>
        <label>
          Work email
          <input
            required
            type="email"
            autoComplete="username"
            placeholder="you@company.com"
            value={formData.email}
            onChange={(event) => setFormData({ ...formData, email: event.target.value })}
          />
        </label>
        <label>
          Password
          <input
            required
            type="password"
            autoComplete="current-password"
            value={formData.password}
            onChange={(event) => setFormData({ ...formData, password: event.target.value })}
          />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={isSubmitting}>
          <LockKeyhole size={17} />
          {isSubmitting ? 'Signing in…' : 'Log in'}
          {!isSubmitting && <ArrowRight size={16} />}
        </button>
      </form>
      <div className="auth-invite-note">
        <strong>Invite-only access</strong>
        <span>Ask your organization administrator for an invitation link.</span>
      </div>
    </AuthLayout>
  )
}
